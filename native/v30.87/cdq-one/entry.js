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
  const onSelector=!main && location.pathname.endsWith('/Selector.html');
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
    const changed=()=>window.dispatchEvent(new CustomEvent('cdq-one:authority',{detail:window}));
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
        // Un dépôt peut être interdit à un membre encore autorisé en lecture.
        // Laisser la file vérifier ce droit par GET avant de bloquer l'envoi
        // ou de verrouiller la session. Le dépôt refusé reste en attente.
        if(response.status===403 && body!==undefined && (route==='team'||route.startsWith('team?file=')))
          throw denied(403);
        if(response.status===401||response.status===403){suspended=true;reset();changed();throw denied(response.status)}
        if(!response.ok){
          const failure={status:response.status,ok:false};
          const directory=body===undefined&&/^team(?:\?since=\d+)?$/.test(route)&&response.status===409;
          if((directory||route==='team'&&body!==undefined&&response.status===422)&&!response.redirected&&
             /^application\/json\b/i.test(response.headers?.get('content-type')||'')){
            // Seuls les motifs connus passent le pont. Aucun texte fourni par le serveur.
            const data=await response.json().catch(()=>null);
            if(current()===null||s!==last||controller.signal.aborted)throw denied();
            if(data?.ok===false&&(directory?data.code==='ONE_COMPANY_CHANGED':
                ['ONE_CALIBRATION_RECHECK','ONE_TEAM_UPGRADE_REQUIRED'].includes(data.code)))failure.code=data.code;
          }
          return failure;
        }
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
    // Only an already authenticated selector may request a role. The device
    // stays physical. A preference is never proof of entitlement.
    const isMode=m=>m==='bureau'||m==='terrain';
    const storageKey=s=>'cdqActiveMode:v1:'+platform+':'+s.email;
    function preference(s){
      try{const v=localStorage.getItem(storageKey(s));return isMode(v)?v:''}catch{return ''}
    }
    async function authorizeMode(s,preferred,strict){
      const headers={Authorization:'Bearer '+s.token};
      let r=await send(s,'mode',JSON.stringify({device:platform,preferred,strict}),null,headers);
      const legacy=r.status===404&&!strict;
      if(legacy)r=await send(s,'session',JSON.stringify({platform}),null,headers);
      if(!r.ok)throw denied(r.status);
      const v=await r.json(), now=Date.now();
      if(!v||v.ok!==true||v.stage!=='cdq-one-v1'||!validId(v.actor)||!validId(v.space)||
         !isMode(v.role)||typeof v.token!=='string'||!/^[\w-]{40,128}$/.test(v.token)||
         !Number.isSafeInteger(v.expiresAt)||v.expiresAt<=now||v.expiresAt>now+20*60000||
         current()===null||last!==s)throw denied();
      if(legacy&&v.role!==(platform==='android'?'terrain':'bureau'))throw denied();
      const modes=legacy?[v.role]:v.modes;
      if(!Array.isArray(modes)||modes.length>2||!modes.includes(v.role)||!modes.every(isMode)||
         new Set(modes).size!==modes.length||strict&&v.role!==preferred)throw denied();
      return Object.freeze({actor:v.actor,role:v.role,space:v.space,token:v.token,modes:Object.freeze([...modes]),
        legacy,expiresAt:v.expiresAt,directorySync:v.directorySync===true,orderRequests:v.orderRequests===true,deliveryLinks:v.deliveryLinks===true,officeSignatures:v.role==='bureau'&&v.officeSignatures===true,requestPhotos:v.requestPhotos===true,requestVisits:v.requestVisits===true,clientInvoices:v.role==='bureau'&&v.clientInvoices===true,roadOrigin:v.role==='bureau'&&v.roadOrigin===true,roadRouting:v.role==='bureau'&&v.roadRouting===true,
        roadIssues:Object.freeze(v.role==='bureau'&&Array.isArray(v.roadIssues)?
          v.roadIssues.filter(k=>['space','office','geocoder','routing'].includes(k)):[]),
        internalTime:v.internalTime===true,hourChanges:v.hourChanges===true,charges3065:v.charges3065&&typeof v.charges3065==='object'&&!Array.isArray(v.charges3065)?
          Object.freeze(Object.fromEntries(Object.entries(v.charges3065).filter(([k,n])=>/^[PS]\d{3}$/.test(k)&&
            (v.role==='bureau'?Number.isFinite(n)&&n>0:n===true)))):null,signedPreview:v.signedPreview===true,...catalog(v.references)});
    }
    async function session(force=false){
      if(current()===null)throw denied();
      const s=last, prior=lease;
      if(lease&&lease.expiresAt>Date.now()&&(!navigator.onLine||(!force&&lease.expiresAt>Date.now()+60000)))return lease;
      if(!pending){
        const task=(async()=>{
          const v=await authorizeMode(s,prior?.role||preference(s),!!prior&&!prior.legacy);
          if(current()===null||last!==s||lease!==prior)throw denied();
          if(prior&&(prior.actor!==v.actor||prior.space!==v.space||prior.role!==v.role)){
            suspended=true;reset();changed();throw denied();
          }
          lease=v;
          if(prior&&prior.modes.length!==v.modes.length)changed();
          return lease;
        })();
        pending=task;
        task.finally(()=>{if(pending===task)pending=null}).catch(()=>{});
      }
      return pending;
    }
    async function switchMode(requested,expected,canCommit){
      const s=last, prior=lease;
      if(expected==null||current()!==expected||s!==last||pending||!prior||prior.legacy||
        prior.role===requested||!prior.modes.includes(requested)||!navigator.onLine)throw denied(409);
      const next=await authorizeMode(s,requested,true);
      if(current()!==expected||s!==last||lease!==prior||pending||next.space!==prior.space||
        next.actor===prior.actor||next.modes.length!==2||!canCommit())throw denied(409);
      reset();
      last=s;lease=next;
      try{localStorage.setItem(storageKey(s),next.role)}catch{}
      return next;
    }
    async function access(input){
      if(current()===null||last.role!=='admin'||window.cdqDriveEntryV2632?.isSessionAdmin?.()!==true)throw denied(403);
      const s=last;
      const r=await send(s,'access',JSON.stringify(input),null,{Authorization:'Bearer '+s.token});
      if(!r.ok)throw denied(r.status);
      const value=await r.json();
      if(value?.ok!==true||last!==s||current()===null)throw denied();
      return value;
    }
    async function dispatch(path,options){
      const match=typeof path==='string' &&
        /^\/cdq-one\/qualification\/team(\?(?:file=[a-f\d]{64}|signal|signed-preview|signed-copy|myDay=\d{4}-\d\d-\d\d|roundTrip=[a-zA-Z0-9_-]{1,160}|serviceSite=[a-zA-Z0-9_-]{1,160}|since=[1-9]\d{0,15}))?$/.exec(path);
      if(!match||current()===null||!lease||lease.expiresAt<=Date.now())throw denied();
      const {method,body,signal,headers}=options;
      if(match[1]?.startsWith('?myDay=')&&(method!=='GET'||lease.modes.length!==2))throw denied(403);
      if(match[1]?.startsWith('?roundTrip=')&&(method!=='GET'||lease.role!=='bureau'||(!lease.roadRouting&&!lease.roadOrigin)))throw denied(403);
      if(match[1]?.startsWith('?serviceSite=')&&(method!=='GET'||lease.role!=='terrain'))throw denied(403);
      if(match[1]?.startsWith('?signed-')&&(!lease.signedPreview||method!=='POST'))throw denied(403);
      if(method!==(body===undefined?'GET':'POST')||body!==undefined&&typeof body!=='string'||
        headers?.Authorization!=='Bearer '+lease.token||headers['X-One-Space']!==lease.space||
        headers['X-One-Actor']!==lease.actor)throw denied(403);
      return send(last,'team'+(match[1]||''),body,signal,{
        'Authorization':'Bearer '+lease.token,'X-One-Space':lease.space,
        'X-One-Actor':lease.actor,'X-CDQ-Session':last.token,
        // Les quatre formats historiques et le témoin des photos tiennent dans les 128 octets d’Accept.
        'Accept':'application/vnd.cdq.one-soumissions+json,application/vnd.cdq.one-2212+json,application/vnd.cdq.hr2+json,application/json,x-cdq/p'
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
    Object.defineProperty(window,'cdqOneDelegate',{value:Object.freeze({current,session,dispatch,selectCompany,switchMode,access,modes:()=>lease?.modes||[],
      directorySync:()=>current()!==null&&!!lease&&lease.expiresAt>Date.now()&&lease.directorySync,
      directoryReady:async()=>{try{return (await session()).directorySync===true}catch{return false}},
      suspended:()=>suspended,editing:()=>editing})});
    for(const event of ['cdq:access-state-v2527','cdq:drive-cleared-v2632','cdq:drive-ready-v2632','cdq:rpc-ready-v2529']){
      window.addEventListener(event,()=>{if(event==='cdq:drive-cleared-v2632'){suspended=true;reset()}else if(event==='cdq:drive-ready-v2632')suspended=false;current();changed()});
    }
    window.addEventListener('pagehide',()=>{suspended=true;reset();changed()});
    window.addEventListener('storage',event=>{
      if(event.key && !['cdqLastUnlockEmailV2511','cdq_auth_device_token_v2','cdq_auth_device_token_v3'].includes(event.key))return;
      if(event.storageArea===window.localStorage && window.cdqCoffreV3045?.changementInterne(event))return;
      // Autoriser la première inscription par Horaire du même compte ouvert.
      const seen=state();
      if(event.key==='cdqLastUnlockEmailV2511' && event.oldValue===null &&
         event.storageArea===window.localStorage && last && seen?.token===last.token &&
         seen.email===last.email && seen.role===last.role &&
         event.newValue?.trim().toLowerCase()===last.email)return;
      suspended=true;reset();changed();
    });
  }
})();
(() => {
  'use strict';
  const platform=document.currentScript.dataset.oneHost;
  const api=window.cdqOneDelegate,root=document.documentElement;
  if(!api||top!==parent||parent===window||parent.location.origin!==location.origin||
     frameElement!==parent.document.getElementById('app')||!window.cdqTerrainNav)return;
  const header=document.getElementById('appHeader'),nav=document.querySelector('.bottom-nav');
  if(!nav||!header)return;
  // Embedded pages share the original Selector's document, focus and account.
// Local query scope keeps report forms and company controls independent.
function mountPages(panel,platform,authority,action,selected){
  const shell=panel.attachShadow({mode:'open'});
  const lifetime=new AbortController(), cleanups=[],timers=new Set();
  const view=panel.ownerDocument.defaultView;
  const element=view.document.createElement('div');
  element.className='cdq-unified-root';
  element.dataset.platform=platform;
  element.dataset.cdqTerrain='';
  element.dataset.cdqSharedNav='';
  const body=view.document.createElement('div');
  body.className='cdq-unified-body';
  body.innerHTML="<div id=\"shell\"><header id=\"mast\"></header><main id=\"content\" tabindex=\"-1\"></main></div>\n<div id=\"toast\" role=\"status\" aria-live=\"polite\" hidden></div><dialog id=\"confirm\" aria-labelledby=\"qtitle\"><form method=\"dialog\"><h2 id=\"qtitle\"></h2><p id=\"qtext\"></p><div class=\"row\"><button type=\"submit\" value=\"no\" class=\"btn\" autofocus>Annuler</button><button type=\"submit\" value=\"yes\" class=\"btn\">Confirmer</button></div></form></dialog>";
  element.append(body);
  const style=view.document.createElement('style');
  style.textContent=".cdq-unified-root{\n color-scheme:dark;\n --bg:#01040a;--panel:#071223;--line:#194d93;--ink:#f5f8ff;--muted:#a4bcd9;--accent:#63c9ff;--blue:#087eff;--good:#52e4b4;--warn:#ffbe77;--bad:#ff9199;\n --edge:linear-gradient(145deg,#107aff,#0647a9 50%,#197bfc);\n --sh:inset 0 1px 0 #61afff21,0 6px 16px #0003;\n --panelbg:linear-gradient(124deg,#0b1c36,#061125 54%,#030b19);\n font:16px/1.45 \"Segoe UI\",Roboto,Arial,sans-serif;color:var(--ink);background:var(--bg)\n}\n*{box-sizing:border-box}\n.cdq-unified-body,h1,h2,h3,h4,p,figure{margin:0}\n.cdq-unified-root,.cdq-unified-body{height:100%;overflow:hidden}\nh1,h2,h3,h4,strong,b{line-height:1.27}\nh1{font-size:clamp(21px,2.2vw,27px);font-weight:700;letter-spacing:-.025em}\nh2{font-size:19px;font-weight:670;letter-spacing:-.012em}\nh3{font-size:17px}\nh4{font-size:16px}\np,td,h1,h2,h3,h4,b,strong,small,label,.card,.btn{overflow-wrap:anywhere}\n:where(.card) p+p{margin-top:8px}\na{color:inherit;text-decoration:none}\na,button,input,select,textarea{font:inherit;touch-action:manipulation;-webkit-tap-highlight-color:transparent}\n:focus-visible{outline:3px solid var(--accent);outline-offset:3px}\nbutton{color:inherit;cursor:pointer}\nbutton:disabled,input:disabled,textarea:disabled,select:disabled{opacity:.55;cursor:default}\nbutton{background:none;border:0}\n[hidden]{display:none!important}\nimg{max-width:100%}\n.ic{flex:none;object-fit:contain;vertical-align:middle;filter:drop-shadow(0 2px 2px #0009);pointer-events:none}\ninput:not([type=\"checkbox\"]):not([type=\"radio\"]),select,textarea{\n display:block;max-width:100%;min-width:0;width:100%;min-height:45px;border:1px solid #295586;border-radius:9px;background:#020918;color:var(--ink);padding:10px 12px;\n box-shadow:inset 0 2px 5px #0007\n}\ninput[type=checkbox],input[type=radio]{margin:0 5px 0 0;accent-color:var(--blue);width:19px;height:19px;vertical-align:middle;flex:none}\nselect option{background:#040d20}\ninput::placeholder,textarea::placeholder{color:#8ba5c3;opacity:1}\ntextarea{min-height:88px;resize:vertical}\nlabel{cursor:pointer}\n.field{display:grid;gap:6px;min-width:0;color:#cfe5ff;font-size:.93rem;font-weight:600;text-align:center}\n.field :is(input,textarea,select){font-weight:400;font-size:1rem}\nfieldset{border:1px solid var(--line);border-radius:12px;min-width:0}\nsmall{font-size:.86rem}\nhr{border:0;border-top:1px solid #2866aa63;width:100%}\n.stack,.columns,.grid2,.grid3,.metrics,.summary{display:grid;gap:14px;min-width:0;align-items:start}\n.stack{grid-template-columns:minmax(0,1fr)}\n.grid2{grid-template-columns:repeat(2,minmax(0,1fr))}\n.grid3{grid-template-columns:repeat(3,minmax(0,1fr))}\n.columns{grid-template-columns:minmax(0,1.27fr) minmax(0,1fr);gap:26px}\n.row,.split,.tabs,.search-line{display:flex;align-items:center;flex-wrap:wrap;gap:10px}\n.split{justify-content:space-between}\n.search-line>input{flex:1 1 180px}\n.tabs{gap:7px}\n.tabs>*{flex:1 1 auto;min-width:0}\n:is(.row,.split,.grid2,.grid3,.stack,.columns)>*{min-width:0}\n.card,.task,.slot,.metrics>a,.summary,dialog,.empty{padding:18px;background:var(--panelbg);border-radius:14px;border:1px solid var(--line);box-shadow:var(--sh);min-width:0}\ndetails:not([class]){padding:18px;background:var(--panelbg);border-radius:14px;border:1px solid var(--line);box-shadow:var(--sh);min-width:0}\ndetails:not([class])>summary{cursor:pointer;font-weight:600}\ndetails:not([class])>summary~*{margin-top:10px}\n.task,.btn,.notice,.slot,.metrics>a,#rail a,#dock a{transition:background-color .16s,border-color .16s,box-shadow .16s}\n.btn{display:inline-flex;gap:9px;align-items:center;justify-content:center;min-height:46px;padding:8px 14px;font-weight:600;line-height:1.25;text-align:center;font-size:.97rem;max-width:100%;border-radius:10px;border:1px solid #2362af;color:#eff7ff;background:linear-gradient(#102a50,#07162c 60%,#06142d);box-shadow:var(--sh)}\n.btn.primary,.primary.btn{background:linear-gradient(#185bc4,#0a3f99);border-color:#339aff;box-shadow:inset 0 1px 0 #97daff63,0 2px 8px #006bff1f;color:white}\n.btn.ghost{background:transparent;color:var(--accent);border-color:transparent;box-shadow:none}\n.btn.danger{background:#3e1121;border-color:#ae4354;color:#ffbec3}\n.btn.small{font-size:.88rem;min-height:40px;padding:7px 11px;gap:6px}\n.btn.small .ic{width:22px;height:22px}\n.notice{justify-content:start;text-align:left}\n.kicker,.eyebrow{font-size:12px;letter-spacing:.09em;text-transform:uppercase;font-weight:750;color:var(--accent)}\n.muted,.empty{color:var(--muted)}\n.accent{color:var(--accent)}\n.good{color:var(--good)}\n.warn{color:var(--warn)}\n.bad{color:var(--bad)}\n.amount{font-variant-numeric:tabular-nums;white-space:nowrap;font-weight:700}\n.badge{display:inline-flex;align-items:center;gap:7px;font-size:.83rem;font-weight:650;padding:4px 10px;border:1px solid #3889ed80;border-radius:24px;background:#0b49964a;color:#a2d7ff}\n.empty{padding:22px 16px;text-align:center;background:#071120;border:1px dashed #1f4575}\ntable{width:100%;border-collapse:collapse}\n.table-wrap{overflow:auto;border-radius:10px;border:1px solid var(--line)}\ntd,th{text-align:left;padding:11px 10px;border-bottom:1px solid #17385f;vertical-align:middle}\nth{font-size:.86rem;color:#afd4ff;background:#091d39}\ntr:last-child td{border-bottom:none}\n#shell{display:grid;grid-template-columns:232px minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);height:100vh;height:100dvh;background:radial-gradient(ellipse at 76% -60%,#113668 0,transparent 60%),linear-gradient(110deg,#00040b 30%,#030713)}\n#rail{grid-row:1/-1;border-right:1px solid #1e5dac;background:linear-gradient(#061225,#01040a 32%);padding:12px;display:flex;flex-direction:column;gap:9px;min-width:0;box-shadow:3px 0 20px #0006}\n.rail-logo{display:flex;align-items:center;justify-content:center}\n.brand{display:block;width:170px;filter:drop-shadow(0 1px 5px #12050c)}\n#rail .mode{font-size:12px;letter-spacing:.11em;font-weight:700;text-align:center;margin-bottom:7px;color:#e2efff}\n#rail .mode b{color:var(--accent);text-transform:uppercase}\n#rail nav{flex:1;overflow:auto;display:flex;flex-direction:column;gap:4px}\n#rail nav>a,.person{display:flex;align-items:center;gap:12px;border:1px solid transparent;padding:5px 11px;border-radius:10px;line-height:1.2;min-height:46px;font-weight:600;color:#d4e6fa}\n#rail nav>a[aria-current]{background:linear-gradient(90deg,#0f3b7d,#061d43);box-shadow:inset 3px 0 0 #5cc8ff,inset 0 1px 0 #71caff40;border-color:#167cef;color:white}\n.person{border-top:1px solid var(--line);border-radius:0;font-size:.93rem;min-height:58px}\n.person small,.task small{display:block;color:var(--muted);font-weight:450;margin-top:4px;line-height:1.36}\n.person em,.notify em{display:grid;place-items:center;flex:none;width:32px;height:32px;border:1px solid #3077c5;background:#10346a;border-radius:50%;font-size:13px;color:white;font-style:normal}\n.topbar,.head-actions,.page-title,.notify,.back,.local,.switch{display:flex;align-items:center}\n.topbar{display:grid;grid-template-columns:minmax(48px,1fr) auto minmax(48px,1fr);min-height:78px;padding:10px clamp(18px,3vw,42px);gap:8px;border-bottom:1px solid #134886;background:linear-gradient(100deg,#010713 5%,#0c2142 65%,#05132b)}\n.page-title{gap:12px;min-width:0}\n.head-actions{gap:18px;flex:none;justify-self:end}.topbar>h1{justify-self:center;text-align:center;min-width:0}.page-title{justify-self:start}\n.notify,.back{position:relative;min-width:44px;min-height:44px;justify-content:center;padding:0}\n.notify em{position:absolute;right:0;top:0;font-size:11px;font-weight:bold;background:#be1630;color:#fff;min-width:19px;width:auto;height:19px;padding:0 4px;border-radius:12px;border-color:#fff}\n.switch,.local{color:#c4dcf8;font-size:.87rem;font-weight:600;gap:8px;min-height:42px}\n.switch{padding:0 12px;border:1px solid #2770b1;border-radius:24px;color:#aeddff}\n.local i{display:block;width:8px;height:8px;background:#51d8ae;border-radius:50%;box-shadow:0 0 7px #3bd4a595}\n.mobile-head,#dock{display:none}\n#content{min-width:0;overflow:auto;overscroll-behavior-y:contain;scroll-padding-block:20px;outline:0}\n.body-wrap{max-width:1520px;padding:24px clamp(18px,3vw,42px) 56px;margin:auto}\n*{scrollbar-width:thin;scrollbar-color:#24518a transparent}\n.skip{position:fixed;z-index:50;top:-10rem;padding:12px;background:#05172e}\n.skip:focus{top:0}\n#toast{position:fixed;z-index:99999;bottom:38px;padding:13px 18px;left:50%;transform:translateX(-50%);border:1px solid #3e8de2;color:#eaf8ff;border-radius:10px;max-width:calc(100vw - 26px);width:max-content;pointer-events:none;background:#08274c;box-shadow:0 10px 32px #000a}\n#toast.error{background:#480e1d;border-color:#ca5265}\ndialog{width:min(430px,90vw);padding:24px;outline:0;color:var(--ink)}\ndialog form{display:grid;gap:18px}\ndialog::backdrop{background:#000a;backdrop-filter:blur(4px)}\ndialog .row{justify-content:flex-end}\n.task{display:flex;gap:13px;align-items:center;padding:14px 17px;align-self:stretch}\n.task>span{flex:1;min-width:0}\n.task strong{font-weight:650}\n.task i,.slot i{font:24px Arial;color:#72baff;line-height:1}\n.section{min-height:34px}\n.slot{display:grid;gap:6px;position:relative}\n.slot .split{font-size:.94rem;color:#afc9e6}\n.slot .split strong{color:#87ceff;font-variant-numeric:tabular-nums}\n.slot b{font-size:1.28rem}\n.slot-end{display:flex;align-items:center;gap:10px;color:#c6dbf3;justify-content:space-between}\n.featured{background:linear-gradient(115deg,#0b357b,#071f4c 60%,#030f26);border-color:#1887ff;box-shadow:inset 0 1px 1px #6cc4ff42,0 6px 30px #004eff0d}\n.metrics,.summary{grid-template-columns:repeat(4,minmax(0,1fr))}\n.metrics>a,.summary>div{display:grid;gap:2px;color:#b8d0ee;font-size:.95rem;height:100%}\n.metrics b,.summary b{display:block;font-size:1.75rem;font-weight:700;color:var(--accent);font-variant-numeric:tabular-nums}\n.summary{grid-template-columns:1.15fr 1fr .8fr;text-align:center;padding:16px 8px;gap:3px}\n.summary>div+div{border-left:1px solid var(--line)}\n.summary b{font-size:clamp(17px,1.4vw,21px)}\n.order-links{margin-top:5px}\n.pending{color:var(--muted);padding-left:20px;margin:0}\n.pending li{margin-block:5px}\n.pending li::marker{color:var(--warn)}\n@media(hover:hover){\n .task:hover,.btn:hover:not(:disabled),a.slot:hover,.metrics>a:hover,#rail nav a:hover{border-color:#51b3ff;box-shadow:inset 0 0 15px #168fff21,0 0 8px #005cff22}\n .local:hover,.switch:hover{color:#fff}\n}\n@media(max-width:1160px){\n #shell{grid-template-columns:200px minmax(0,1fr)}\n #rail{padding:9px}\n #rail nav>a{font-size:.92rem;padding:6px;gap:8px}\n .columns{gap:16px;grid-template-columns:1fr}\n .grid3{grid-template-columns:repeat(2,minmax(0,1fr))}\n .local{display:none}\n}\n@media(max-width:880px){\n #rail{display:none}\n #shell{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;padding-top:env(safe-area-inset-top);background:#000}\n #mast{background:#000}\n .mobile-head{height:68px;position:relative;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 100%,#062656,transparent 67%),linear-gradient(100deg,#01030a,#030c20,#01030a);border-bottom:1px solid #142f54}\n .mobile-head .brand{width:145px}\n .mobile-mode{position:absolute;right:14px;font-weight:650;font-size:11px;color:#a0ccff;max-width:24%;text-align:center;padding:12px 0}\n .topbar{min-height:58px;padding:4px 12px;background:linear-gradient(110deg,#02050b,#051733);border-bottom:1px solid #1262c7}\n .head-actions{gap:8px}\n .switch{display:none}\n .page-title{gap:10px}\n h2{font-size:18px}\n .body-wrap{padding:14px 14px 32px}\n #dock{display:grid;grid-template-columns:1.1fr 1fr .82fr 1.45fr 1fr .76fr;position:relative;border-top:1px solid #2484f5;background:linear-gradient(180deg,#041630,#000 70%);padding:8px 4px calc(10px + env(safe-area-inset-bottom))}\n #dock a{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:clamp(10px,2.75vw,13px);font-weight:600;line-height:1.3;min-height:67px;position:relative}\n #dock a[aria-current]{background:linear-gradient(0deg,#0979ed36,transparent);color:#a9dcff}\n #dock a[aria-current]:after{content:'';position:absolute;height:3px;bottom:0;width:78%;border-radius:3px;background:#2e98ff;box-shadow:0 0 8px #168eff}\n #toast{bottom:calc(86px + env(safe-area-inset-bottom))}\n .metrics{grid-template-columns:repeat(2,minmax(0,1fr))}\n .stack,.columns,.grid2,.grid3,.metrics{gap:11px}\n .task,.card,.slot,.metrics>a{border-color:#1058ad;padding:14px;border-radius:13px}\n .slot{gap:5px}\n .task{padding:12px}\n .btn.small{min-height:43px}\n .quick>.btn{padding:8px;gap:6px}\n .task .ic{width:36px;height:36px}\n}\n@media(max-width:610px){\n .grid2:not(.quick),.grid3{grid-template-columns:minmax(0,1fr)}\n .row,.split,.tabs{gap:7px}\n input,textarea,select{font-size:16px}\n .small.btn{font-size:14px}\n .order-links .btn{padding-inline:7px}\n .search-line>input{flex-basis:100%}\n .search-line>.btn{flex:1}\n .slot b{font-size:1.2rem}\n}\n@media(max-width:370px){\n .mobile-head{height:58px}\n .mobile-head .brand{width:122px}\n #dock .ic{width:31px;height:31px}\n #dock a{min-height:62px}\n .body-wrap{padding:10px 10px 28px}\n .quick .btn{font-size:.88rem}\n .quick .ic{width:23px;height:23px}\n}\n@media(max-height:560px) and (max-width:880px){.mobile-head{display:none}#dock a{min-height:46px}#dock .ic{display:none}}\n@media(prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}\n@media print{\n .cdq-unified-root,.cdq-unified-body,#shell,#content,.body-wrap{background:white;color:black;display:block;overflow:visible;height:auto;padding:0;max-height:none}\n #rail,#mast,#dock,#toast,.skip{display:none!important}\n}\n\n/* Répartition, répertoire et saisie de rendez-vous. */\n.pl {\n  --pl-line: #164779;\n  --pl-soft: #b1c8e3;\n  --pl-blue: #72ceff;\n  --pl-edge: #1677d1;\n  --pl-tint: #0b1d33;\n  display: grid;\n  gap: 14px;\n  grid-template-columns: minmax(0,1fr);\n  min-width: 0;\n  align-items: start;\n  overflow-wrap: anywhere;\n  container-type: inline-size;\n}\n.pl [hidden] { display: none !important }\n.pl :is(input,select,textarea) { min-width: 0; max-width: 100%; box-sizing: border-box }\n.pl :is(button,input,select,textarea,a):focus-visible { outline: 2px solid #7bebff; outline-offset: 2px }\n.pl :is(p,h2,h3) { margin: 0 }\n.pl .pl-tools, .pl .pl-filters, .pl .pl-split {\n  display: flex; flex-wrap: wrap; align-items: center; gap: 8px;\n}\n.pl .pl-split { justify-content: space-between }\n.pl :is(.pl-tools,.pl-split) > * { min-width: 0 }\n.pl .pl-soft { color: var(--pl-soft); font-size: .9em; line-height: 1.4 }\n.pl .pl-id { color: var(--pl-blue); font-variant-numeric: tabular-nums }\n.pl .pl-filters > label { flex: 1 1 11em; min-width: 0 }\n.pl .pl-filters > label:first-child { flex: 2 1 14em }\n.pl .pl-tip { line-height: 1.45; font-size: .92em; color: var(--pl-soft) }\n.pl .pl-block { display: grid; grid-template-columns: minmax(0,1fr); align-content: start; gap: 12px }\n.pl .pl-label { display: flex; flex-direction: column; gap: 6px; font-weight: 600; min-width: 0; color: #d0e5ff; font-size: .93rem; text-align: center }\n.pl .pl-label :is(input,select,textarea) { width:100%; min-height:44px; font-size:1rem; font-weight:400; color:#f2f8ff }\n.pl .pl-label textarea { resize: vertical; line-height: 1.4; min-height: 90px }\n.pl .pl-label small { color:var(--pl-soft); font-weight:normal }\n.pl .pl-two, .pl .pl-three, .pl .pl-editor { display:grid; gap:12px; grid-template-columns:repeat(2,minmax(0,1fr)); align-items:start }\n.pl .pl-three { grid-template-columns:repeat(auto-fit,minmax(min(15rem,100%),1fr)) }\n.pl .pl-editor { grid-template-columns:repeat(auto-fit,minmax(min(23rem,100%),1fr)) }\n.pl .pl-error { background:#301520; border:1px solid #e67282; border-left:4px solid #ff92a3; color:#ffd4d9; padding:12px; border-radius:9px; line-height:1.45 }\n.pl .pl-error:empty { display:none }\n.pl .pl-info { background:var(--pl-tint); border:1px solid var(--pl-line); color:#c5ddfc; padding:12px; border-radius:9px; line-height:1.45 }\n.pl .pl-pill { padding: 4px 9px; border-radius: 30px; background: #103671; color: #d9ecff; font-size: .8rem; font-weight: 600 }\n.pl .pl-presets { border: none; padding: 0; margin:0; min-width:0 }\n.pl .pl-presets legend { margin-bottom: 8px; font-size:.95rem; font-weight:600; padding: 0 }\n.pl .pl-check {\n  display: flex; align-items:center; gap:9px; cursor:pointer; border-radius:9px;\n  min-height:44px; padding:8px 11px; border:1px solid var(--pl-line); flex:1 1 9em;\n  color: #d6e5f7; font-size:.94rem;\n}\n.pl .pl-check:has(input:checked) { background: #0d3262; border-color:#338bea; color:#fff }\n.pl .pl-check input { width:19px; height:19px; min-height:0; margin:0; flex:none; accent-color: #207bec; appearance:auto }\n.pl .pl-counter { display:flex; min-width:29px; height:29px; border:1px solid var(--pl-edge); border-radius:50%; align-items:center; justify-content:center; color:var(--pl-blue); font-size:.9rem }\n.pl .pl-line { padding: 13px 0; border-top:1px solid var(--pl-line) }\n.pl .pl-line:first-child { border-top:0; padding-top:0 }\n.pl .pl-line:last-child { padding-bottom:0 }\n.pl .pl-entry { flex: 1 1 13rem; display:grid; gap: 4px; min-width:0 }\n.pl .pl-title { font-size:1.04rem; line-height:1.3 }\n.pl .pl-dates { display: grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:6px }\n.pl button.pl-date, .pl button.pl-next, .pl button.pl-prev {\n  display: grid; min-width:0; justify-items:center; align-content:center;\n  min-height:44px; gap:3px; box-sizing:border-box; padding:8px 1px;\n  border:1px solid var(--pl-line); color:var(--pl-soft); border-radius:11px;\n  background:linear-gradient(150deg,#0c1f35,#030a15); font-weight:600; font-size:.85rem;\n}\n.pl button.pl-prev, .pl button.pl-next { min-width:44px; color:var(--pl-blue); font-size:1.65rem; line-height:1 }\n.pl button.pl-date[aria-pressed=true] { background:linear-gradient(135deg,#134cac,#09255f); border-color:#53b3ff; color:white; box-shadow:inset 0 1px 2px #bce5ff77,0 0 6px #0273ff66 }\n.pl .pl-date strong { color:#fff; font-size:1.2rem; font-variant-numeric:tabular-nums }\n.pl .pl-date[aria-current=date] strong { color:#66dcff }\n.pl .pl-dots { height:6px; display:flex; align-items:center; gap:3px }\n.pl .pl-dots i { display:block; width:5px; height:5px; border-radius:50%; background:#58c4ff }\n.pl .pl-scroller { border:1px solid var(--pl-edge); border-radius:13px; overflow:auto; scrollbar-color:#1261ae #061725; overscroll-behavior-inline:contain }\n.pl .pl-grid { table-layout:fixed; width:100%; border-collapse:separate; border-spacing:0; min-width:780px; font-size:.92rem; text-align:left }\n.pl .pl-grid :is(td,th) { text-align:left; padding:6px; border-bottom:1px solid var(--pl-line); border-right:1px solid var(--pl-line); vertical-align:middle; height:68px }\n.pl .pl-grid th { font-weight:600; background:#030a12; padding:9px; font-size:.93rem }\n.pl .pl-grid thead th { height:44px; color:#d7efff; background:#07172c }\n.pl .pl-grid th:first-child { width:15%; position:sticky; left:0; z-index:1 }\n.pl .pl-grid th small { display:block; font-size:.82rem; margin-top:3px; font-weight:400; color:var(--pl-soft) }\n.pl .pl-grid tr > :last-child { border-right:none }\n.pl .pl-grid tbody tr:last-child > * { border-bottom:none }\n.pl .pl-grid .pl-today { background-color:#082748; color:#80d6ff }\n.pl .pl-grid .pl-target { background:#0b3765; box-shadow: inset 0 0 0 2px #57caff }\n.pl button.pl-ap {\n  display:block; width:100%; text-align:left; padding:7px 9px; box-sizing:border-box; min-height:48px;\n  color:#fff; border:1px solid #196bd0; border-left:4px solid #53c2ff; border-radius:8px;\n  background:linear-gradient(115deg,#103985,#132c5a); box-shadow:none; line-height:1.3;\n  font-size:.9rem; overflow-wrap:anywhere; font-weight:650; white-space:normal;\n}\n.pl button.pl-ap[draggable=true] { cursor:grab }\n.pl button.pl-ap[draggable=true]:active { cursor:grabbing }\n.pl button.pl-ap.pl-shop { border-color:#7543bd; border-left-color:#d995ff; background:linear-gradient(115deg,#4a236b,#2e184b) }\n.pl button.pl-ap.pl-done { border-color:#047d78; border-left-color:#45e9c9; background:linear-gradient(115deg,#004d46,#01372f) }\n.pl .pl-ap + .pl-ap { margin-top:6px }\n.pl .pl-ap small { color:#e1edfd; line-height:1.4; margin-top:4px; display:block; font-size:.83rem; font-weight:400; font-variant-numeric:tabular-nums }\n.pl button.pl-slot { background:none; height:100%; width:100%; min-height:48px; color:#6788af; border:1px dashed transparent; box-shadow:none; font-size:1.25rem; padding:1px }\n.pl .pl-week { display:flex; align-items:center; gap:7px; justify-content:space-between; font-variant-numeric:tabular-nums }\n.pl .pl-week b { text-align:center }\n.pl .pl-day { border-left:3px solid #33adff; padding: 4px 0 4px 12px; min-width:0; display:grid; gap:7px }\n.pl .pl-day .pl-time { font-size:1rem; font-weight:700; color:var(--pl-blue); font-variant-numeric:tabular-nums }\n.pl .pl-day + .pl-day { margin-top:12px }\n.pl .pl-unplanned { display:grid; gap:8px; grid-template-columns:repeat(auto-fit,minmax(min(17em,100%),1fr)) }\n@media (hover:hover) {\n  .pl button.pl-slot:hover { color:var(--pl-blue); background:var(--pl-tint); border-color:var(--pl-edge) }\n  .pl button.pl-ap:hover,.pl button.pl-date:hover { filter:brightness(1.24); border-color:#62cbff }\n  .pl .pl-check:hover { border-color:var(--pl-edge) }\n}\n@container (max-width: 550px) {\n  .pl .pl-two.pl-wide { grid-template-columns:minmax(0,1fr) }\n  .pl .pl-dates { gap:4px }\n  .pl .pl-dates .pl-date { font-size:.78rem; border-radius:9px }\n  .pl .pl-week b { font-size:.96rem }\n  .pl .pl-filters > label { flex:1 1 9rem }\n  .pl .pl-tools.pl-actions > :is(button,a) { flex:1 1 8.5rem }\n  .pl .pl-grid { min-width:710px }\n}\n.pl :is(#plAddress,#plOthers,#plDuration):empty{display:none}\n.pl .btn.small{min-height:44px}\n.pl .pl-tools.pl-actions > :is(button,a){flex:1 1 8.5rem;min-width:0}\n.pl .pl-actions [data-commit],.pl .pl-actions [data-commit] > button{max-width:100%}\n@container (max-width: 560px){\n .pl .pl-filters > label:first-child { flex:1 1 9rem }\n .pl .pl-filters > label:last-child { flex:1 1 8.5rem }\n .pl .pl-filters input[type=date]{padding-inline:5px}\n .pl .pl-check{flex:1 1 8rem;font-size:.89rem}\n}\n\n/* Repères en déplacement, sur la journée, le bon et la fiche du site. */\n.pl-mandate { font-weight: 650; color: #89d5ff }\n.pl-contact { display: flex; flex-wrap: wrap; gap: 8px; min-width: 0; overflow-wrap: anywhere }\n.pl-contact > div { flex-basis: 100%; font-size: .95rem; line-height: 1.45 }\n.pl-contact .btn { min-height: 44px; max-width: 100%; white-space: normal }\n.pl-contact > .btn { flex: 1 1 auto }\n\n/* CDQ One • visite et feuille hebdomadaire */\n.hr-columns { align-items: start; }\n.hr-twin, .hr-kpis, .hr-tabs { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 10px; }\n.hr-twin > *, .hr-columns > *, .hr-fields, .hr-people { min-width: 0; }\n.hr-tabs, .hr-kpis { grid-template-columns: repeat(3,minmax(0,1fr)); }\n.hr-tabs .btn { min-width: 0; height: auto; line-height: 1.2; white-space: normal; }\n.hr-kpis > div { display: grid; align-content: center; gap: .24rem; background: linear-gradient(120deg,#071427,#07203b); border: 1px solid #153f86; padding: 12px; border-radius: 12px; }\n.hr-kpis b, .hr-week b { color: var(--accent); font-variant-numeric: tabular-nums; }\n.hr-kpis b { font-size: clamp(.99rem,2.25vw,1.55rem); }\n.hr-kpis span, .hr-note { font-size: .9rem; line-height: 1.45; }\n.hr-kpis span { color: var(--muted); }\n.hr-note, .hr-record { overflow-wrap: anywhere; }\n.hr-fields :is(input,textarea,select) { min-width: 0; min-height: 44px; }\n.hr-fields details { border-block: 1px solid #153f86; }\n.hr-fields details[open] { padding-bottom: 12px; }\n.hr-people { border: 1px solid #153f86; border-radius: 10px; margin: 0; padding: 5px 12px; }\n.hr-people label { display: flex; min-height: 44px; gap: 12px; align-items: center; overflow-wrap: anywhere; }\n.hr-people input[type=checkbox] { width: 22px; min-height: 22px; height: 22px; flex: 0 0 22px; accent-color: #267cff; }\n.hr-record { display: grid; gap: 5px; }\n.hr-record + .hr-record, .hr-week > * + * { border-top: 1px solid #153f86; }\n.hr-record + .hr-record { padding-top: 12px; }\n.hr-record > .btn { justify-self: start; }\n.hr-fields summary, .hr-week summary, .hr-day { min-height: 46px; display: flex; gap: 8px; align-items: center; }\n.hr-fields summary, .hr-week summary { cursor: pointer; font-weight: 600; }\n.hr-week b, .hr-day span { margin-left: auto; white-space: nowrap; }\n.hr-week summary::before, .hr-fields summary::before { content: \"\"; width: 7px; height: 7px; flex: 0 0 7px; color: var(--accent); border: solid currentColor; border-width: 2px 2px 0 0; transform: rotate(45deg); margin-inline: 2px; }\n.hr-week details[open] summary::before, .hr-fields details[open] summary::before { transform: rotate(135deg); }\n.hr-week .hr-record { margin: 0 0 12px 14px; }\n.hr-bank output { display: block; margin-top: 10px; }\n@media (max-width: 580px) {\n  .hr-tabs { gap: 6px; }\n  .hr-tabs .btn { flex-flow: column nowrap; gap: 5px; padding: 7px 4px; font-size: .86rem; }\n  .hr-kpis { gap: 5px; }\n  .hr-kpis > div { padding: 9px 6px; }\n  .hr-kpis span { font-size: .77rem; }\n}\n\n/* Catalogue CDQ One. Grille fluide commune aux vues Terrain et Bureau. */\n.cat-wrap, .cat-wrap .stack, .cat-wrap .grid2 {min-width:0;align-items:start}\n.cat-wrap .grid2 {grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr))}\n.cat-wrap .grid2 .grid2 {grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr))}\n.cat-wrap .stack,.cat-wrap .row,.cat-wrap .split,.cat-wrap .cat-line,.cat-wrap .field {min-width:0;max-width:100%}\n.cat-wrap :is(.card,.btn,.badge,.amount,.cat-result) {overflow-wrap:anywhere;max-width:100%;white-space:normal}\n.cat-wrap :is(input,select) {min-width:0;width:100%;max-width:100%;min-height:44px}\n.cat-wrap :is(.btn,summary) {min-height:44px;line-height:1.3}\n.cat-wrap .btn.cat-nav {justify-content:flex-start;text-align:left}\n.cat-wrap .stack > .cat-nav {width:100%}\n.cat-wrap .row > .field {flex:1 1 150px}\n.cat-wrap .cat-results,.cat-wrap .cat-filters {display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,305px),1fr));gap:12px;min-width:0}\n.cat-wrap .cat-filters {grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr))}\n.cat-wrap .cat-result {\n  display:flex;flex-direction:column;gap:10px;color:var(--ink);text-align:left;\n  font:inherit;line-height:1.4;cursor:pointer;min-width:0;width:100%;\n  border:1px solid var(--line);border-radius:14px;\n  background:linear-gradient(120deg,#1249a426,transparent 66%),var(--panel);\n  box-shadow:inset 0 1px 1px #b5deff20;padding:16px\n}\n.cat-wrap .cat-result:focus-visible {outline:2px solid var(--accent);outline-offset:2px}\n@media(hover:hover){.cat-wrap .cat-result:hover {border-color:var(--accent);box-shadow:inset 0 0 24px #136feb22}}\n.cat-result-top {display:grid;grid-template-columns:auto 1fr;gap:10px;align-items:center;width:100%}\n.cat-result-top strong {display:block;line-height:1.38}\n.cat-result-bottom {display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:center;margin-top:auto;width:100%}\n.cat-result-bottom .amount,.cat-wrap .amount {color:var(--accent);font-variant-numeric:tabular-nums}\n.cat-desc,.cat-sub {font-size:.92rem;line-height:1.42;overflow-wrap:anywhere;color:var(--muted)}\n.cat-wrap .cat-line {display:grid;gap:9px;border-top:1px solid var(--line);padding-top:13px}\n.cat-wrap .cat-check {display:flex;align-items:flex-start;gap:10px;line-height:1.45;font-size:.97rem;min-height:44px;cursor:pointer}\n.cat-wrap .cat-check input[type=checkbox] {width:21px;height:21px;margin:0;flex:0 0 21px;min-height:21px;accent-color:#1473dc}\n.cat-wrap summary {color:var(--accent);padding:11px 0;cursor:pointer;font-weight:650}\n.cat-wrap details {min-width:0;max-width:100%}\n.cat-note {padding:.75rem .95rem;line-height:1.4;background:#c9981610;border-radius:8px;border-left:3px solid currentColor;margin:0}\n#cat-count {scroll-margin-top:20px}\n#cat-pager {justify-content:center}\n#cat-new>.grid2 {align-items:stretch}\n#cat-new>.grid2>.cat-box {grid-template-rows:auto auto auto auto 1fr auto}\n#cat-new>.grid2>.cat-box>.cat-check {align-self:center}\n@media(max-width:580px){\n  .cat-wrap .cat-results {gap:9px}\n  .cat-wrap .cat-result {padding:12px;gap:7px}\n  .cat-wrap .cat-filters {grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}\n  .cat-wrap .cat-filters > :nth-child(3) {grid-column:1/-1}\n  .cat-wrap .cat-filters select {padding-left:9px;padding-right:20px}\n  .cat-wrap .cat-line .btn {width:auto}\n}\n.cat-wrap .badge.warn {color:var(--warn);background:#52200757;border-color:#b36e36aa}\n.cat-wrap .badge.good {color:var(--good);background:#0d463e61;border-color:#1b9989aa}\n.cat-wrap .cat-categories summary {padding:10px 0}\n@media(max-width:600px){\n  .cat-wrap .cat-box {gap:10px}\n  #cat-count {font-size:.89rem}\n}\n\n/* CDQ One · Intervention, preuve de travail et document remis au client */\n.rep-grid,.rep-col,.rep-fields,.rep-flex,.rep-choice,.rep-uploads,.rep-pads {\n  display:grid; gap:14px; align-items:start; min-width:0;\n}\n.rep-grid { grid-template-columns:minmax(0,1.58fr) minmax(290px,1fr) }\n.rep-fields,.rep-pads { grid-template-columns:repeat(2,minmax(0,1fr)) }\n.rep-flex,.rep-choice { display:flex; flex-wrap:wrap; align-items:center; gap:9px }\n.rep-flex>* { flex:1 0 auto; max-width:100% }\n.rep-choice>* { flex:1 1 auto; min-width:0 }\n.rep-grid>*,.rep-col>* { min-width:0; overflow-wrap:anywhere }\n.rep-col>h2,.rep-col>h3,.rep-col>p { margin:0 }\n.rep-col small,.rep-hint { color:#bad5f2; font-size:.9rem; line-height:1.4 }\n.rep-col label:not(.rep-upload) { display:grid; gap:7px; align-content:start; font-weight:650; color:#dcefff; text-align:center }\n.rep-col label>textarea { min-height:80px; resize:vertical }\n.rep-col label>input,.rep-col label>textarea,.rep-col label>select { font-size:1rem; min-width:0; width:100%; font-weight:400 }\n.rep-col button,.rep-col .btn { white-space:normal }\n.rep-actions { display:grid; gap:10px }\n.rep-upload { position:relative; min-width:0; text-align:center }\n.rep-upload input { position:absolute; inset:0; width:100%; height:100%; opacity:0; cursor:pointer; padding:0 }\n.rep-upload:focus-within { outline:3px solid #98d6ff; outline-offset:2px }\n.rep-file { width:100%; display:flex; gap:10px; align-items:center; border-block-start:1px solid #284c75; padding-top:12px }\n.rep-file>a { display:flex; flex:1; min-width:0; align-items:center; gap:10px; color:#d4ebff }\n.rep-file a img { object-fit:cover; width:54px; height:50px; border:1px solid #438ede; border-radius:8px }\n.rep-file small { display:block; margin-top:3px }\n.rep-check { display:flex!important; gap:9px; align-items:center; cursor:pointer }\n.rep-check input { width:22px!important; height:22px; margin:0; accent-color:#0077eb; flex:none }\n.rep-check:has(input:checked) span { text-decoration:line-through; color:#b4d2ee }\n.rep-choice label { display:flex!important; align-items:center; gap:7px; cursor:pointer; padding:8px 12px; background:#04162a; border-radius:10px; border:1px solid #375779 }\n.rep-choice input { width:18px!important; height:18px; min-height:0; margin:0; accent-color:#0b83ff }\n.rep-choice label:has(input:checked) { background:#003c81; border-color:#62c1ff }\n.rep-col [hidden] { display:none!important }\n.rep-pad { padding:10px; border-radius:12px; background:#061b35; border:1px solid #2f659e }\n.rep-pad canvas { display:block; width:100%; aspect-ratio:3/1; background:linear-gradient(#fff 76%,#96b8db 76% 77%,#fff 77%); border-radius:7px; touch-action:none; cursor:crosshair; user-select:none; margin:8px 0 }\n.rep-pad>div { display:flex; align-items:center; gap:8px; flex-wrap:wrap }\n.rep-pad strong { flex:1; color:#e9f7ff }\n.rep-pad button { min-height:42px; padding:6px 10px; font-size:.92rem }\n.rep-danger { color:#ffd3a7!important }\n.rep-confirm { color:#99efc9!important }\n.rep-preview { width:100%; max-width:850px; justify-self:center; border-radius:10px; overflow:hidden; background:#fff; box-shadow:0 12px 30px #0005 }\n.rep-doc { background:white; color:#061e3b; line-height:1.38; font-family:Arial,sans-serif; font-size:14px; font-weight:400; text-align:left; overflow-wrap:anywhere; padding:0 14px 13px; color-scheme:light }\n.rep-doc * { box-sizing:border-box }\n.rep-doc .rep-brand { display:flex; margin:0 -14px 12px; padding:14px; background:radial-gradient(70% 80% at 65% 145%,#016ad3,transparent),linear-gradient(135deg,#061a30,#002d5b); border-bottom:3px solid #dd002d; color:white; align-items:center; justify-content:space-between; gap:12px; break-inside:avoid }\n.rep-brand img { width:27%; max-width:128px; height:auto }\n.rep-brand strong { color:white; display:block; font-size:1.08em; text-transform:uppercase; letter-spacing:.03em }\n.rep-brand div { text-align:right }\n.rep-brand span { display:block; color:#c8e7ff; font-size:.92em }\n.rep-doc .rep-band { break-after:avoid; display:flex; justify-content:space-between; align-items:center; margin:12px 0 6px; gap:6px; padding:5px 8px 5px 0; font-size:.93em; line-height:1.25; letter-spacing:.015em; background:#021c37; color:white; clip-path:polygon(0 0,calc(100% - 7px) 0,100% 7px,100% 100%,0 100%) }\n.rep-band strong { color:inherit; margin:0; padding-left:10px; border-left:6px solid #1498ff; text-transform:uppercase }\n.rep-band span { color:#c8e7ff; text-align:right }\n.rep-doc .rep-body { padding:3px 6px; white-space:pre-wrap }\n.rep-doc .rep-body b { color:#004b97 }\n.rep-doc .rep-tint { background:#edf6ff; padding:6px; margin:4px 0; color:#034885; border-inline-start:2px solid #0a71ce }\n.rep-doc .rep-totals { background:#dfeeff; padding:7px; margin-bottom:6px; border:1px solid #9fc8f0; color:#002e66; break-inside:avoid; font-weight:bold }\n.rep-doc table { border-collapse:collapse; width:100%; table-layout:fixed; margin:5px 0; font-size:1em; color:#062039; border:1px solid #8ab2dd }\n.rep-doc tr { break-inside:avoid }\n.rep-doc td,.rep-doc th { text-overflow:clip; white-space:normal; text-align:left; border:1px solid #8ab2dd; padding:5px; color:#062039; font-size:1em; background:white }\n.rep-doc th,.rep-sig-title { background:#69b4ff; font-weight:bold }\n.rep-doc td:last-child,.rep-doc th:last-child { text-align:right; width:21% }\n.rep-doc td:nth-child(2),.rep-doc th:nth-child(2) { width:43% }\n.rep-doc .rep-sigs { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; text-align:center; break-inside:avoid }\n.rep-doc .rep-sig { border:1px solid #81acdf }\n.rep-doc .rep-sig-title { padding:4px }\n.rep-doc .rep-sig-body { padding:5px 4px }\n.rep-doc .rep-sig img { display:block; width:100%; max-height:62px; object-fit:contain; margin:3px auto; border-bottom:1px solid #aeccdf }\n.rep-doc .rep-stamp { font-size:.89em; color:#274870 }\n.rep-doc .rep-contact { margin-top:12px; text-align:center; font-size:.87em; color:#315678 }\n.rep-print { display:none }\n@media(max-width:1040px){\n  .rep-grid { grid-template-columns:minmax(0,1fr) }\n}\n@media(max-width:580px){\n  .rep-col,.rep-grid,.rep-fields { gap:10px }\n  .rep-fields,.rep-pads { grid-template-columns:minmax(0,1fr) }\n  .rep-doc { font-size:13px; padding:0 8px 9px }\n  .rep-doc .rep-brand { padding:11px 9px; margin:0 -8px 9px }\n  .rep-brand strong { font-size:1em }\n  .rep-doc td,.rep-doc th { padding:4px 3px }\n  .rep-doc .rep-band { font-size:.88em }\n}\n@media print{\n  .cdq-unified-root.rep-printing,.cdq-unified-root.rep-printing .cdq-unified-body { overflow:visible!important; display:block!important; height:auto!important; min-height:0!important; width:auto!important; background:white!important; margin:0!important; padding:0!important }\n  .cdq-unified-root.rep-printing .cdq-unified-body>*:not(.rep-print) { display:none!important }\n  .cdq-unified-root.rep-printing .rep-print { display:block!important; position:static; color:#041c35; font-size:10pt; -webkit-print-color-adjust:exact; print-color-adjust:exact }\n  .rep-print .rep-doc { font-size:10pt }\n}\n.rep-task { display:flex; gap:10px; align-items:center; justify-content:space-between }\n.rep-task>label,.rep-task>input { min-width:0; flex:1 }\n.rep-task span { overflow-wrap:anywhere; min-width:0 }\n.rep-col [role=alert]:empty { display:none }\n.rep-col select { overflow:hidden; text-overflow:ellipsis }\n.rep-pad button { min-height:44px }\n.rep-col .rep-file .btn { width:auto; flex:none }\nform:not([data-dirty]) .rep-reset { display:none }\n\n.ex-cols { align-items:start }\n.ex-cols > *, .ex-card, .ex-card .field { min-width:0 }\n.ex-card { overflow-wrap:anywhere }\n.ex-pair { display:grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap:12px }\n.ex-card .field input, .ex-card .field select, .ex-card .field textarea { min-height:44px; min-width:0; max-width:100% }\n.ex-card output { background:linear-gradient(120deg,#051326,#06244a); color:var(--accent); border:1px solid #1b5cae; border-radius:12px; padding:1rem; font-size: clamp(1.2rem,2vw,1.6rem); font-weight:700; font-variant-numeric:tabular-nums }\n.ex-check, .ex-file { display:flex; gap:12px; align-items:center; min-height:44px }\n.ex-check input[type=\"checkbox\"] { width:22px; height:22px; flex-shrink:0 }\n.ex-file img[alt=\"Pièce justificative\"] { width:64px; max-height:88px; object-fit:contain }\n.ex-card summary { cursor:pointer; min-height:44px; line-height:1.7 }\n.ex-card summary > * { margin-right:10px }\n.ex-card[open] summary { border-bottom:1px solid #154887; margin-bottom:10px; padding-bottom:10px }\n.ex-detail { font-size:.92rem; line-height:1.5 }\n.ex-msg { white-space:pre-wrap; line-height:1.5 }\n.ex-uploads,.ex-filter { display:grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap:8px }\n.ex-uploads { margin: 8px 0 5px }\n.ex-upload { position:relative; overflow:hidden }\n.ex-upload input[type=\"file\"] { position:absolute; opacity:0; inset:0; width:100%; height:100%; cursor:pointer }\n.ex-upload:focus-within { outline:3px solid var(--accent); outline-offset:2px }\n.ex-filter .btn { min-height:46px; text-align:center; padding:6px 4px }\n@media(min-width:580px){ .ex-filter { grid-template-columns:repeat(3,minmax(0,1fr)) } }\n\n.op-panel{max-width:820px;margin:0 auto}\n.op-panel>a{justify-self:start}\n.op-pair,.op-search{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:end}\n.op-search{grid-template-columns:minmax(0,1fr) minmax(205px,27%)}\n.op-item{display:flex;align-items:center;gap:14px;align-self:stretch;box-shadow:inset 3px 0 #2186fa,var(--sh)}\n.op-item:hover{border-color:var(--accent)}\n.op-summary{flex:1;gap:9px}\n.op-summary .split{gap:6px}\n.op-summary p,.op-note{margin-top:5px;color:var(--muted);white-space:pre-wrap}\n.op-summary strong{font-variant-numeric:tabular-nums;font-size:.95rem}\n.op-more{color:var(--accent);font-size:24px}\n.op-won{color:var(--good);border-color:#138873;background:#0d4b403b}\n.op-lost{color:var(--muted);border-color:#446482;background:#253347}\n.op-close summary{cursor:pointer;color:#cbe5ff;padding-block:11px}\n.op-close .field{margin:6px 0 14px}\n#op-results>.empty{grid-column:1/-1}\n@media(max-width:740px){.op-search,.op-pair,#op-results{grid-template-columns:minmax(0,1fr);gap:10px}}\n\n/* Inside the workspace shadow tree only. The selector owns the banner, the\n   scrolling navigation bar, safe area and the available width and height. */\n@media screen {\n  .cdq-unified-root[data-cdq-terrain] {\n    position:relative;\n    min-width:0;\n    min-height:0;\n    height:100%;\n    --module-art:var(--cdq-unified-art-v2856,var(--cdq-home-icon-v2850,34px));\n    --module-radius:11px;\n    --module-control-radius:11px;\n    --module-gap:8px;\n    --module-title:clamp(19px,5.2vw,23px);\n    --module-header:58px;\n    --module-padding:8px;\n  }\n  .cdq-unified-root[data-cdq-terrain][data-platform=pc] {\n    --module-art:var(--cdq-pc-art-v2871,var(--m5-art,36px));\n    --module-radius:16px;\n    --module-control-radius:12px;\n    --module-gap:var(--m5-gap,12px);\n    --module-title:calc(25px * var(--cdq-pc-text,1));\n    --module-header:var(--m5-header,88px);\n    --module-padding:var(--m5-pad,16px);\n  }\n  .cdq-unified-root .cdq-unified-body,\n  .cdq-unified-root[data-cdq-terrain] #shell {\n    min-width:0;\n    min-height:0;\n    padding:0;\n    height:100%;\n  }\n  .cdq-unified-root[data-cdq-shared-nav] #shell {\n    display:grid;\n    grid-template-columns:minmax(0,1fr);\n    grid-template-rows:auto minmax(0,1fr);\n  }\n  .cdq-unified-root[data-cdq-shared-nav] :is(#rail,#dock) { display:none }\n  .cdq-unified-root #content { min-height:0 }\n  .cdq-unified-root #team-locked { max-height:100%; overflow:auto }\n  .cdq-unified-root #toast { position:absolute; bottom:12px; max-width:calc(100% - 26px) }\n\n  /* The queue still announces pending work and conflicts in the header. */\n  .cdq-unified-root #mast:not(:empty) {\n    display:grid;\n    grid-template-columns:max(44px,var(--module-art)) minmax(0,1fr) max(44px,var(--module-art));\n    grid-template-rows:auto auto;\n    align-items:center;\n    justify-items:center;\n    min-width:0;\n    gap:0 6px;\n    padding:4px 8px;\n    min-height:var(--module-header);\n    background:linear-gradient(110deg,#02050b,#051733);\n    border-bottom:1px solid #1262c7;\n  }\n  .cdq-unified-root #mast :is(.mobile-head,.topbar,.page-title,.head-actions) { display:contents }\n  .cdq-unified-root #mast :is(.mobile-head>a:not(.mobile-mode),.switch,.local) { display:none }\n  .cdq-unified-root #mast .page-title > :is(.ic,.back) { grid-area:1 / 1 / 3 / 2 }\n  .cdq-unified-root #mast .page-title h1 {\n    grid-area:1 / 2;\n    min-width:0;\n    max-width:100%;\n    align-self:end;\n    text-align:center;\n    overflow-wrap:anywhere;\n  }\n  .cdq-unified-root #mast .mobile-mode {\n    grid-area:2 / 2;\n    position:static;\n    align-self:start;\n    min-width:0;\n    max-width:100%;\n    display:flex;\n    align-items:center;\n    justify-content:center;\n    font-size:clamp(12px,3.2vw,14px);\n    line-height:1.3;\n    min-height:26px;\n    font-weight:650;\n    padding:2px 4px;\n    text-align:center;\n    overflow-wrap:anywhere;\n  }\n  .cdq-unified-root #mast .mobile-mode[hidden] { display:none!important }\n  .cdq-unified-root #mast:not(:has(.mobile-mode:not([hidden]))) .page-title h1 {\n    grid-row:1 / 3; align-self:center;\n  }\n  .cdq-unified-root #mast .mobile-mode:not([hidden]) { color:var(--warn,#ffbe9f) }\n  .cdq-unified-root[data-platform=pc] #mast .ic {\n    width:max(34px,var(--module-art));height:max(34px,var(--module-art));\n  }\n  .cdq-unified-root #mast .notify { grid-area:1 / 3 / 3 / 4 }\n  .cdq-unified-root[data-cdq-terrain] .ic {\n    width:var(--module-art);\n    height:var(--module-art);\n    max-width:none;\n    flex:none;\n    object-fit:contain;\n    pointer-events:none;\n  }\n  .cdq-unified-root .quick .btn { flex-wrap:wrap }\n  .cdq-unified-root .task > span { overflow-wrap:anywhere }\n\n  /* The original gradient is already drawn by the bundled Terrain styles.\n     For all other profiles use the same appearance tokens as the selector,\n     including per-zone custom fills and opacity. */\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) {\n    --bg:var(--skin-page,#000);\n    --ink:var(--skin-ink,#fff);\n    --accent:var(--skin-accent,#469bff);\n    --line:var(--skin-line,#2455ed);\n    --panel:var(--skin-panel,var(--bg));\n    --panelbg:var(--panel);\n    --muted:var(--skin-muted,#bacce2);\n    --good:var(--skin-good,#52e4b4);\n    --warn:var(--skin-warn,#ffbe77);\n    --bad:var(--skin-bad,#ff9199);\n    --blue:var(--skin-mark,var(--accent));\n    --sh:none;\n    --cdq-control-line:var(--skin-control-line,var(--line));\n    --cdq-control:var(--skin-control,var(--panel));\n    --cdq-button:var(--skin-label,var(--ink));\n    --cdq-active:var(--skin-select,var(--panel));\n    --cdq-menu:var(--skin-menu,var(--ink));\n    font-family:Arial,Helvetica,sans-serif;\n    color:var(--ink);\n    background:var(--bg);\n  }\n  .cdq-unified-root[data-cdq-terrain][data-cdq-light] { color-scheme:light }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) #shell {\n    background:var(--bg);\n    background-image:var(--skin-decor,none);\n    background-position:center;\n    background-size:var(--skin-decor-fit,cover);\n    background-repeat:no-repeat;\n  }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) #mast:not(:empty) {\n    border:0;\n    border-bottom:1px solid;\n    border-radius:0;\n    color:var(--skin-header-ink,var(--ink));\n    background:var(--skin-topbar,var(--skin-header,var(--panel)));\n    border-color:var(--skin-header-line,var(--line));\n  }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient])[data-cdq-light] #mast .mobile-mode {\n    color:inherit!important;\n  }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) #content :is(h2,h3,h4):not(.rep-doc *) {\n    color:var(--skin-title-ink,var(--ink));\n  }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) :is(.task,.metrics>a,.slot,.card,.empty,.summary,.cat-result,.hr-kpis>div,.rep-pad,.ex-card output) {\n    border:1px solid var(--line);\n    border-radius:var(--module-radius);\n    background:var(--panel);\n    box-shadow:none;\n  }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) .task {\n    color:var(--cdq-button);\n    border-color:var(--cdq-control-line);\n    background:var(--skin-tile,var(--panel));\n  }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) .slot { background:var(--skin-task,var(--panel)) }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) :is(.task i,.slot i,.slot .split strong,.pl-mandate) { color:var(--accent) }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) :is(.slot-end,.slot .split,.metrics>a,.summary>div,.field,.pl-label,.op-close summary,.rep-col label:not(.rep-upload),.rep-file>a,.rep-pad strong) { color:var(--cdq-menu) }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) :is(.rep-col small,.rep-hint,.rep-check input:checked+span) { color:var(--muted) }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) .badge:not(.op-won,.op-lost) {\n    color:var(--cdq-menu);\n    background:var(--skin-row,var(--panel));\n    border-color:var(--line);\n  }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) :is(.btn:not(.ghost,.danger),.pl .pl-check,.rep-choice label,.pl button:is(.pl-date,.pl-prev,.pl-next)) {\n    color:var(--cdq-button);\n    background:var(--cdq-control);\n    border-color:var(--cdq-control-line);\n    box-shadow:none;\n  }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) :is(.btn.primary,.pl .pl-check:has(input:checked),.rep-choice label:has(input:checked),.pl button.pl-date[aria-pressed=true]) {\n    color:var(--cdq-button);\n    background:var(--cdq-active);\n    border-color:var(--accent);\n    box-shadow:inset 0 -2px var(--accent);\n  }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) :is(input:not([type=checkbox],[type=radio],[type=file]),textarea,select) {\n    background:var(--skin-search,var(--panel));\n    color:var(--cdq-menu);\n    border-color:var(--cdq-control-line);\n    box-shadow:none;\n  }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) select option { background:var(--bg); color:var(--ink) }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) :is(input,textarea)::placeholder { color:var(--muted) }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) :is(.hr-fields details,.hr-people,.hr-record+.hr-record,.hr-week> *+*,.rep-file,.ex-card[open] summary) { border-color:var(--line) }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) :is(th,td):not(.rep-doc *) { border-color:var(--line) }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) :is(th,.pl .pl-grid thead th):not(.rep-doc *) { background:var(--skin-row,var(--panel)); color:var(--cdq-menu) }\n\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) .pl {\n    --pl-line:var(--line);\n    --pl-soft:var(--muted);\n    --pl-blue:var(--accent);\n    --pl-edge:var(--cdq-control-line);\n    --pl-tint:var(--skin-row,var(--panel));\n  }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) .pl :is(.pl-info,.pl-date strong) { color:inherit }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) .pl :is(.pl-date[aria-current=date] strong,.pl-slot) { color:var(--accent) }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) .pl .pl-grid :is(.pl-today,.pl-target) {\n    background:var(--cdq-active);\n    color:var(--cdq-menu);\n  }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) .op-item { box-shadow:inset 3px 0 var(--accent) }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) .op-lost { background:var(--panel) }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) .rep-danger { color:var(--warn)!important }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) .rep-confirm { color:var(--good)!important }\n  .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) #toast:not(.error) {\n    color:var(--ink);\n    border-color:var(--line);\n    background:var(--panel);\n  }\n\n  .cdq-unified-root:not([data-cdq-native-gradient]) #mast .page-title h1 {\n    font-size:var(--module-title);\n    line-height:1.1;\n    font-weight:700;\n    letter-spacing:normal;\n  }\n  .cdq-unified-root:not([data-cdq-native-gradient]) .body-wrap {\n    padding:var(--module-padding);\n    padding-bottom:calc(2 * var(--module-padding));\n  }\n  .cdq-unified-root:not([data-cdq-native-gradient]) :is(.stack,.grid2,.grid3,.metrics,.columns,.pl) { gap:var(--module-gap) }\n  .cdq-unified-root:not([data-cdq-native-gradient]) :is(.task,.btn,.slot,.metrics>a) { gap:var(--module-gap) }\n  .cdq-unified-root:not([data-cdq-native-gradient]) :is(.task,.card,.slot,.metrics>a,.empty) { padding:calc(var(--module-padding) + 2px) }\n  .cdq-unified-root:not([data-cdq-native-gradient]) :is(.task strong,.btn,h2,h3):not(.rep-doc *) { font-weight:700; letter-spacing:normal }\n  .cdq-unified-root:not([data-cdq-native-gradient]) :is(.btn,input:not([type=checkbox],[type=radio]),textarea,select,.pl .pl-check) { border-radius:var(--module-control-radius) }\n  .cdq-unified-root:not([data-cdq-native-gradient]) .ic { filter:none }\n  .cdq-unified-root:not([data-cdq-native-gradient]) .pl .pl-grid button.pl-ap {\n    background:var(--cdq-control);\n    color:var(--cdq-button);\n    border-color:var(--cdq-control-line);\n    border-left-color:var(--accent);\n  }\n  .cdq-unified-root:not([data-cdq-native-gradient]) .pl .pl-grid button.pl-shop { border-left-color:var(--warn) }\n  .cdq-unified-root:not([data-cdq-native-gradient]) .pl .pl-grid button.pl-done { border-left-color:var(--good) }\n  .cdq-unified-root:not([data-cdq-native-gradient]) .pl .pl-ap small { color:var(--muted) }\n  .cdq-unified-root:not([data-cdq-native-gradient]) .pl .pl-pill { background:var(--cdq-active); color:var(--cdq-menu) }\n  .cdq-unified-root:not([data-cdq-native-gradient]) :is(hr,.pl .pl-day) { border-color:var(--line) }\n  .cdq-unified-root:not([data-cdq-native-gradient]) :is(.pl button,.pl a,.pl input,.pl select,.pl textarea):focus-visible { outline-color:var(--accent) }\n  .cdq-unified-root[data-platform=pc]:not([data-cdq-native-gradient]) #shell { row-gap:var(--module-gap) }\n  .cdq-unified-root[data-platform=pc]:not([data-cdq-native-gradient]) #content {\n    background:var(--panel);\n    border:1px solid var(--line);\n    border-radius:18px;\n  }\n  @media (hover:hover) {\n    .cdq-unified-root[data-cdq-terrain]:not([data-cdq-native-gradient]) :is(.task,.metrics>a,a.slot,.btn:not(.danger):not(:disabled)):hover {\n      background:var(--skin-hover,var(--cdq-active));\n      border-color:var(--accent);\n    }\n  }\n}\n/* Keep geometry, warning colors, selected states and report printouts intact.\n   The same nine-slice frame variables are inherited from the native shell. */\n@media screen and (forced-colors:none) {\n  .cdq-unified-root[data-cdq-terrain][data-cdq-season=christmas] {\n    --module-frost:var(--givre-cdq-frame,url(\"./assets/cdq-hiver/cadre.svg\") 16 38);\n    --module-frost-controls:var(--givre-cdq-controls,var(--module-frost));\n    & img.ic:not(.rep-doc *) {\n      content:var(--module-ice-image,normal);\n      filter:none;\n    }\n    &[data-platform=pc] {\n      & #content {border-image:var(--module-frost) / 21px 54px stretch}\n    }\n    & :is(.metrics>a,.slot,.card,.empty,.summary,.cat-result,.hr-kpis>div,.ex-card output,\n       .task,.btn,.pl-check,.pl-date,.pl-prev,.pl-next,select,textarea,\n       input:not([type=checkbox],[type=radio],[type=file],[type=range],[type=hidden])):not(:where(\n       .rep-doc,.rep-doc *,.rep-pad *,.error,.danger,.ghost,.selected,.active,.op-won,.op-lost,\n       [role=alert],[data-state=error],[aria-invalid=true],:user-invalid,\n       [aria-selected=true],[aria-pressed=true],.pl-check:has(input:checked))) {\n      border-image:var(--module-frost) / 10px min(26px,38%) stretch!important;\n      &:is(.task,.btn,.pl-check,.pl-date,.pl-prev,.pl-next,input,select,textarea) {\n        border-image:var(--module-frost-controls) / 10px min(26px,35%) stretch!important;\n      }\n    }\n  }\n}\n\n/* Native controls in the shadow tree use the same thumb as the sidebar. */\n@media screen and (forced-colors: none) {\n  .cdq-unified-root[data-platform=pc] * {\n    scrollbar-width:thin;\n    scrollbar-color:var(--cdq-scroll-thumb) transparent;\n    @supports selector(::-webkit-scrollbar) {\n      scrollbar-width:auto;\n      scrollbar-color:auto;\n      &::-webkit-scrollbar {\n        width:var(--cdq-scroll-size);\n        height:var(--cdq-scroll-size);\n        background:transparent;\n      }\n      &::-webkit-scrollbar-button { display:none;width:0;height:0 }\n      &::-webkit-scrollbar-corner { background:transparent }\n      &::-webkit-scrollbar-track { background:transparent;margin:7px }\n      &::-webkit-scrollbar-thumb {\n        background:var(--cdq-scroll-thumb) padding-box;\n        border:3px solid transparent;\n        border-radius:99px;\n        min-height:32px;\n        min-width:32px;\n      }\n      &::-webkit-scrollbar-thumb:hover,\n      &::-webkit-scrollbar-thumb:active { background-color:var(--cdq-scroll-hover);border-width:2px }\n    }\n  }\n}\n@media screen and (forced-colors:none) {\n  .cdq-unified-root[data-platform=android] #content {\n    scrollbar-width:thin;\n    scrollbar-color:color-mix(in srgb,var(--skin-accent,#398dea) 60%,transparent) transparent;\n  }\n}\n";
  // Dans le DOM isolé les règles de Réglages (workspace-v2638.css) ne traversent
  // pas la frontière. La première rangée reproduit sa grille. Les avis de
  // synchronisation ont leur propre place sous le trait, même sur deux lignes.
  if(platform==='android')style.textContent+=`
  @media screen {
    .cdq-unified-root[data-cdq-terrain][data-platform=android] #mast:not(:empty){
      display:flex;flex-direction:column;align-items:stretch;gap:0;
      padding:0;min-height:64px;border:0;
      background:var(--skin-topbar,var(--skin-header,var(--cdq-surface,var(--panel))));
    }
    .cdq-unified-root #mast .topbar{
      display:grid;order:-1;grid-template-columns:44px minmax(0,1fr) 44px;
      grid-template-rows:45px;gap:0 10px;align-items:center;justify-items:center;
      min-height:64px;padding:9px 12px;box-sizing:border-box;background:transparent;
      border:0;border-bottom:1px solid var(--skin-header-line,var(--cdq-line,var(--line)));
    }
    .cdq-unified-root #mast .page-title>.ic,.cdq-unified-root #mast .notify{
      grid-area:1 / 1;box-sizing:border-box;align-self:center;justify-self:center;
      width:44px;height:44px;margin:0;padding:0;object-fit:contain;
    }
    /* Same square as Étalonnage, centred in the original grid cell. */
    .cdq-unified-root #mast .page-title>.ic{
      width:var(--cdq-heading-side,49.3px);height:var(--cdq-heading-side,49.3px);
    }
    /* Preserve the metal icon's visible size (338 of 352 px). The frost
       drawings use different transparent margins on a 238 px canvas.
       Scale the drawing only, so titles, buttons and captions stay put. */
    @media (forced-colors:none) {
      .cdq-unified-root[data-cdq-season=christmas] img.ic[style*="--module-ice-image"]:not(.rep-doc *,[src*="/icons-bmw/"]){
        --ice-extent:221;
        scale:calc(338 / 352 * 238 / var(--ice-extent));
        &[src$="/back.webp"],&[src$="/calcul.webp"],&[src$="/essence.webp"],&[src$="/note.webp"],&[src$="/opportunities.webp"]{--ice-extent:220}
        &[src$="/import.webp"],&[src$="/search.webp"]{--ice-extent:219}
        &[src$="/close.webp"],&[src$="/inventory.webp"],&[src$="/portal.webp"],&[src$="/refaire-lecteur.webp"]{--ice-extent:218}
        &[src$="/calibration.webp"],&[src$="/deadline.webp"],&[src$="/delete.webp"],&[src$="/trash.webp"]{--ice-extent:217}
        &[src$="/cancel.webp"],&[src$="/history.webp"],&[src$="/share.webp"]{--ice-extent:216}
        &[src$="/refresh.webp"],&[src$="/scanner.webp"],&[src$="/settings.webp"]{--ice-extent:215}
        &[src$="/favorite.webp"],&[src$="/zoom-in.webp"]{--ice-extent:214}
        &[src$="/add.webp"]{--ice-extent:213}
        &[src$="/diagnostic.webp"]{--ice-extent:212}
        &[src$="/annuler-lecteur.webp"]{--ice-extent:210}
        &[src$="/folder.webp"],&[src$="/users.webp"]{--ice-extent:208}
        &[src$="/rename.webp"]{--ice-extent:207}
        &[src$="/list.webp"]{--ice-extent:203}
        &[src$="/move.webp"],&[src$="/newfolder.webp"],&[src$="/offline.webp"],&[src$="/send.webp"],&[src$="/zoom-out.webp"]{--ice-extent:202}
      }
    }
    .cdq-unified-root #mast .topbar>h1{
      grid-area:1 / 2;align-self:center;justify-self:stretch;margin:0;padding:0;
      font:950 22px/1.15 Arial,Helvetica,sans-serif;letter-spacing:.01em;
      text-align:center;text-wrap:balance;overflow-wrap:anywhere;min-width:0;
      color:var(--skin-title-ink,var(--skin-header-ink,var(--ink)));
    }
    .cdq-unified-root #mast .topbar>h1[data-long] {font-size:clamp(16px,5.1vw,21px);line-height:1.06}
    .cdq-unified-root #mast .notify{
      grid-area:1 / 3;display:grid;place-items:center;border-radius:50%;
      border:1px solid var(--skin-line,var(--cdq-line,#315b85));
      background:var(--skin-panel,var(--cdq-surface,#101820));
      color:var(--skin-ink,var(--cdq-ink,#fff));box-shadow:0 2px 4px #0004;
    }
    .cdq-unified-root #mast .notify svg{width:28px;height:28px;pointer-events:none}
    .cdq-unified-root #mast .notify em{right:-1px;top:-2px;font:700 11px/17px Arial,sans-serif}
    .cdq-unified-root #mast .mobile-mode{align-self:stretch;margin:0;min-height:36px}
  }
  `;
  // Le panneau PC est isolé du CSS de la page hôte. Il hérite des mêmes
  // dimensions que les en-têtes du sélecteur, sans modifier les autres icônes.
  if(platform==='pc')style.textContent+=`
  @media screen {
    .cdq-unified-root[data-platform=pc],
    .cdq-unified-root[data-platform=pc] :is(.cdq-unified-body,#shell) {
      background:var(--cdq-pc-mast-surface,transparent)!important;
    }
    .cdq-unified-root[data-platform=pc] #mast:not(:empty) {
      box-sizing:border-box;
      border:1px solid var(--pc-banner,var(--skin-header-line,var(--line)))!important;
      border-radius:18px!important;
      background:var(--cdq-pc-mast-surface,var(--skin-header,var(--panel)))!important;
      grid-template-columns:var(--cdq-pc-heading-grid,52px minmax(0,1fr) 52px);
      padding:0 10px;column-gap:8px;
      min-height:var(--cdq-pc-heading-height,var(--module-header));
    }
    .cdq-unified-root[data-platform=pc] #mast .topbar>h1{
      grid-column:2;grid-row:1;min-width:0;margin:0;
      font:700 var(--cdq-pc-heading-font,27px)/1.15 "Segoe UI",Roboto,Arial,sans-serif;
      text-align:center;letter-spacing:-.025em;text-wrap:balance;
      color:var(--cdq-pc-mast-ink,var(--skin-header-ink,var(--ink)))!important;
      text-shadow:var(--cdq-pc-mast-shadow,none)!important;
    }
    .cdq-unified-root[data-platform=pc] #mast:not(:has(.mobile-mode:not([hidden]))) .topbar>h1{
      grid-row:1/3;
    }
    .cdq-unified-root[data-platform=pc] #mast .page-title>.ic {
      width:var(--cdq-pc-heading-icon,52px);height:var(--cdq-pc-heading-icon,52px);
    }
    .cdq-unified-root[data-platform=pc] #mast .notify {
      display:grid;place-items:center;width:44px;height:44px;place-self:center;
      border:1px solid var(--skin-line,var(--cdq-line,#315b85));border-radius:50%;
      background:var(--skin-panel,var(--cdq-surface,#101820));
      color:var(--skin-ink,var(--cdq-ink,#fff));box-shadow:0 2px 4px #0004;
    }
    .cdq-unified-root[data-platform=pc] #mast .notify svg {width:28px;height:28px;pointer-events:none}
    .cdq-unified-root[data-platform=pc] #mast .notify em {right:-1px;top:-2px;font:700 11px/17px Arial,sans-serif}
    /* Horaire Bureau. Garder les quatre vues ensemble et les deux actions côte à côte.
       Les autres barres pl-split et le mode Terrain gardent leur disposition. */
    #plPlan > .pl-split:has(> .pl-actions > :nth-child(2)) {
      align-items:stretch;
      justify-content:flex-start;
      & > .pl-actions {
        display:grid;
        grid-template-columns:repeat(4,minmax(max-content,1fr));
        align-items:stretch;
        flex:1 1 0;
        max-width:39rem;
        margin-inline-end:auto;
      }
      & .btn { min-height:46px; padding:6px 10px; gap:6px }
      & > .btn { flex:0 0 clamp(10.75rem,17cqi,11.5rem) }
      & > .pl-actions + .btn:last-child { flex-basis:auto }
      @container (width < 52rem) {
        & .btn { padding-inline:6px }
      }
      @container (width < 45rem) {
        & > .pl-actions { flex-basis:100%; max-width:none }
        & > .btn { flex:1 1 0 }
      }
      @container (width < 27rem) {
        & .btn { padding-inline:4px; gap:4px }
        & .ic { width:1.5rem; height:1.5rem }
        & > .pl-actions { gap:4px }
      }
      @container (width < 18rem) {
        & > .pl-actions { grid-template-columns:repeat(2,minmax(0,1fr)); grid-auto-rows:1fr }
      }
    }
    /* Le survol et le focus gardent les styles du thème. L'appui se termine
       au relâchement, même si le bouton conserve le focus après le clic. */
    .cdq-unified-root[data-platform=pc] #content :is(.btn,.task,.metrics>a,a.slot):active:not(
      :disabled,.primary,.danger,.notice,.featured,[aria-pressed=true],[aria-selected=true],[aria-current]) {
      background:var(--skin-active,var(--cdq-active,var(--blue)));
      border-color:var(--accent);
      box-shadow:inset 0 -2px var(--accent);
    }
  }
  `;
  shell.append(style,element);
  function listen(target,type,fn,opts) {
    const options=typeof opts==='boolean'?{capture:opts}:opts||{};
    target.addEventListener(type,fn,{...options,signal:lifetime.signal});
  }
  const document={
    documentElement:element,body,
    get hidden(){return view.document.hidden||panel.hidden},
    get styleSheets(){return shell.styleSheets},
    get activeElement(){return shell.activeElement},
    createElement:(...xs)=>view.document.createElement(...xs),
    querySelector:s=>shell.querySelector(s),
    querySelectorAll:s=>shell.querySelectorAll(s),
    getElementById:id=>shell.getElementById(id),
    addEventListener:(type,fn,opt)=>listen(type==='visibilitychange'?view.document:shell,type,fn,opt)
  };
  const setTimeout=(fn,ms,...args)=>{
    if(lifetime.signal.aborted)return 0;
    const id=view.setTimeout(()=>{timers.delete(id);fn(...args)},ms);
    timers.add(id);return id;
  };
  const clearTimeout=id=>{timers.delete(id);view.clearTimeout(id)};
  function BroadcastChannel(name){
    const channel=new view.BroadcastChannel(name);
    if(lifetime.signal.aborted)channel.close();
    else cleanups.push(()=>channel.close());
    return channel;
  }
  // A private route stack avoids modifying the URL, history or hash of the selector.
  let route='',started=false;
  const changes=new EventTarget();
  const location={
    protocol:view.location.protocol,origin:view.location.origin,search:'?host='+platform,
    get hash(){return route},
    set hash(v){
      if(v===route||lifetime.signal.aborted)return;
      route=v;
      changes.dispatchEvent(new Event('hashchange'));
    },
    reload:()=>action('retry')
  };
  const history={replaceState(_a,_b,value){route=value}};
  const addEventListener=(type,fn,options)=>listen(type==='hashchange'?changes:view,type,fn,options);
  const parent={CDQOneQualification:authority,location:{href:view.parent.location.href}};
  const window={
    parent,document,location,history,crypto:view.crypto,CDQOneQualification:authority,
    get innerWidth(){return panel.clientWidth||view.innerWidth},
    get BalanceCDQNative(){return view.BalanceCDQNative},
    get cdqPersonalNavigationArt(){return view.cdqPersonalNavigationArt},get cdqActionArtworkV2657(){return view.cdqActionArtworkV2657},
    get cdqTerrainTheme(){return view.cdqTerrainTheme},
    onDispose(fn){cleanups.push(fn)}, addEventListener,setTimeout,clearTimeout,
    removeEventListener:(...xs)=>view.removeEventListener(...xs),
    print:()=>view.print(),confirm:msg=>view.confirm(msg),open:(...xs)=>view.open(...xs)
  };
  const globalThis=window;
  let One;
  // Disable detached session callbacks before another account mounts.
  function dispose(){
    if(lifetime.signal.aborted)return;
    shell.dispatchEvent(new Event('cdq:dispose'));
    lifetime.abort();
    for(const id of timers)view.clearTimeout(id);
    for(const fn of cleanups){try{fn()}catch{}}
    timers.clear();panel.remove();shell.replaceChildren();
  }
  function jump(hash){
    if(!hash||!started)return;
    const path=hash.split('?')[0].slice(1);
    if(path==='settings'||path==='calibration'||path==='more'){action(path);return}
    if(path==='content'){document.getElementById('content').focus();return}
    if(hash!==location.hash)location.hash=hash;
  }
  try{
    // CDQ One · espace privé de qualification. Un dossier de données par origine.
// Aucun identifiant de production ni lien vers les répertoires courants.
'use strict'
;(() => {
const $ = s=>document.querySelector(s)
const routes = new Map(), actions = new Map()
// Les fiches ne contiennent que des données JSON. Les chaînes immuables des
// pièces peuvent rester partagées, mais jamais les objets modifiables.
function copy(value){
 if(!value||typeof value!=='object')return value
 if(Array.isArray(value))return value.map(v=>v===undefined?null:copy(v))
 const out={...value}
 for(const k of Object.keys(out)){
  if(out[k]===undefined)delete out[k]
  else if(out[k]&&typeof out[k]==='object')out[k]=copy(out[k])
 }
 return out
}
const esc = (s='') => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const uid = (p='id')=>p+'-'+Array.from(crypto.getRandomValues(new Uint32Array(4)),v=>v.toString(36)).join('')
const today=()=>new Intl.DateTimeFormat('fr-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
const fmtDate = s=>s && !isNaN(Date.parse(s))?new Intl.DateTimeFormat('fr-CA',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'America/Toronto'}).format(new Date(s.length===10?s+'T12:00:00-05:00':s)):'Date à préciser'
const currency = new Intl.NumberFormat('fr-CA',{style:'currency',currency:'CAD',minimumFractionDigits:2,maximumFractionDigits:3})
const money = n=>currency.format(n)
const icons='add annuler-lecteur back calcul calibration cancel catalogue close copy deadline delete diagnostic download duplicate essence etiquette favorite folder history home import inventory invoices list move newfolder note offline opportunities pdf photo portal price protect refaire-lecteur refresh rename report save scanner search select-all send settings share trash unlock users zoom-in zoom-out'.split(' ')
const variants={bon:'select-all',time:'history',etal:'calibration',drive:'folder',more:'settings',office:'portal',gantt:'history',team:'users',sign:'rename',tools:'diagnostic',chat:'note',rights:'protect',gps:'move',bell:'etiquette',plane:'send',ai:'diagnostic',calendar:'deadline',clock:'history',edit:'rename',car:'essence',check:'select-all',plus:'add',book:'catalogue',print:'pdf'}
function icon(key,size=28) {
 if(!key) return ''
 let file=variants[key]||key
 if(!icons.includes(file)) file='home'
 size=Math.min(144,Math.max(10,Number(size)||28))
 return '<img class="ic" src="./cdq-one/assets/icons/'+file+'.webp" width="'+size+'" height="'+size+'" aria-hidden="true" alt="" draggable="false">'
}
const attrs=(obj={})=>Object.entries(obj).filter(([k,v])=>/^[a-z0-9-]+$/.test(k)&&v!=null).map(([k,v])=>' data-'+k+'="'+esc(v)+'"').join('')
const button=(label,action,data={},style='',name='')=>'<button type="button" class="btn '+esc(style)+'" data-act="'+esc(action)+'"'+attrs(data)+'>'+icon(name)+esc(label)+'</button>'
const hash=(name,params={})=>{const qs=new URLSearchParams(Object.entries(params).filter(([,v])=>v!=null)).toString();return '#'+encodeURIComponent(name)+(qs?'?'+qs:'')}
const link=(label,name,params={},style='',ic='')=>'<a class="btn '+esc(style)+'" href="'+esc(hash(name,params))+'">'+icon(ic)+esc(label)+'</a>'
function route(name,title,ic,view){if(routes.has(name)) throw Error('Page déjà inscrite '+name);routes.set(name,{name,title,ic,view})}
const actionsSuspendues=new Set(['catCreate','catRate','catAdd','catRemove','catSet','catStock','catAdjust','catPayment'])
function act(name,fn){
 if(actionsSuspendues.has(name))fn=()=>toast('Les tarifs et la facturation restent en attente de validation.')
 if(actions.has(name))throw Error('Commande déjà inscrite '+name);actions.set(name,fn)}
let posted
function toast(message,kind=''){
 const t=$('#toast')
 t.textContent=message
 t.className=kind
 t.hidden=false
 clearTimeout(posted)
 posted=setTimeout(()=>{t.hidden=true},kind==='error'?6500:3400)
}
function confirmAsk(title,detail=''){
 const d=$('#confirm')
 if(d.open)return Promise.resolve(false)
 $('#qtitle').textContent=title
 $('#qtext').textContent=detail
 d.returnValue='no'
 return new Promise(resolve=>{d.addEventListener('close',()=>resolve(d.returnValue==='yes'),{once:true});d.showModal()})
}
function download(name,blob){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob)
 a.download=String(name).replace(/[/\\:*?"<>|]/g,'-')
 document.body.append(a)
 a.click()
 a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
let data,conn,persisting=false,remote={},crash=false,baseline
// Un contrôle de version n'a besoin ni du dossier ni des pièces en attente.
const remoteState=()=>({base:remote.base,serial:remote.serial,dirty:!!remote.dirty,
 pending:!!remote.pending,reload:!!remote.reload})
// Vérifications légères, sans dupliquer les images de la file en mémoire.
const ancienneVue=()=>remote.projection!=='soumissions'
const reponseConfirmee=(id,text)=>remote.original?.equipmentRequests?.some(r=>r.id===id&&r.response===text)===true
const db=()=>data, who=()=>One.team.account(data,remote.scope)
const office=()=>who().role==='bureau'
const lookup=k=>id=>data[k].find(x=>x.id===id)
const order=lookup('orders'),client=lookup('clients'),visit=lookup('visits')
const canSee=id=>!!order(id)&&(office()||order(id).createdBy===who().id||data.visits.some(v=>v.orderId===id&&v.userIds.includes(who().id)))
function notify(message,page,params={},to=[]){
 data.notices.unshift({id:uid('n'),message,page,params,to,read:[],at:new Date().toISOString()})
}
function seed(){throw Error('Session d’équipe requise.')}
// En équipe, une pièce peut appartenir au document, à la copie de récupération
// et à une opération en attente. Une seule clé par contenu dans cette base
// privée. Les anciennes fiches sans index restent lisibles sans migration.
const fileKey=h=>['team-file-v1',h]
const copiesKey='team-recovery-v1'
const draftKey=id=>['team-draft-v1',id]
const fileError=()=>Object.assign(Error('Pièce locale absente ou endommagée. Dossier conservé.'),{status:422})
function contents(row){
 return [row.data,row.remote?.original,row.remote?.pending?.value].filter(Boolean).flatMap(d=>One.sync.documents(d))
}
// Mémo borné à la dernière fiche. Toujours lire les octets dans IndexedDB.
let knownHashes=new Map()
async function fileHash(text){
 if(typeof text!=='string'||!text)throw fileError()
 const known=knownHashes.get(text)
 if(known)return known
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
}
async function prepareRow(record){
 if(!One.team.active)return {row:record}
 const row=copy(record),pieces=new Map(),hashes=new Map()
 for(const f of contents(row)){
  const text=f.data,h=hashes.get(text)||await fileHash(text)
  if(pieces.has(h)&&pieces.get(h)!==text)throw fileError()
  hashes.set(text,h)
  pieces.set(h,text)
  f.data=h
 }
 row.teamFiles=1
 knownHashes=hashes
 return {row,pieces}
}
function references(rows){
 const keys=new Set()
 for(const row of rows)if(row?.teamFiles!==undefined){
  if(row.teamFiles!==1)throw fileError()
  for(const f of contents(row)){
   if(typeof f.data!=='string'||!/^[a-f0-9]{64}$/.test(f.data))throw fileError()
   keys.add(f.data)
  }
 }
 return keys
}
async function expandRow(row,reads){
 if(!reads)return row
 const hashes=new Map()
 for(const [h,request] of reads){
  const text=request.result
  if(await fileHash(text)!==h)throw fileError()
  hashes.set(text,h)
 }
 for(const f of contents(row))f.data=reads.get(f.data).result
 delete row.teamFiles
 knownHashes=hashes
 return row
}
// Tous les calculs asynchrones précèdent l'ouverture de la transaction.
// Les trois références et les contenus changent dans la même transaction
// que la comparaison de révision. Ne jamais balayer les autres clés.
function storeRow(os,document,key,{row,pieces},backup=false){
 if(!pieces){
  if(backup)os.put(document,'previous')
  os.put(row,key)
  return
 }
 const prev=os.get('previous'),conf=os.get('conflict'),index=os.get(copiesKey)
 index.onsuccess=()=>{
  const slots={document,previous:prev.result,conflict:conf.result}
  const history=index.result||{copies:[],pins:[]}
  const before=references(Object.values(slots))
  for(const h of history.pins)before.add(h)
  // Avant de remplacer « previous », garder les reprises demandées par
  // l'utilisateur, y compris les anciennes copies sans marqueur. Seule
  // la copie provisoire d'une fusion automatique peut être remplacée.
  const prior=backup&&slots.previous&&!slots.previous.automaticMerge
  if(key==='conflict'||prior){
   // Conserver chaque brouillon sous une clé stable. L'alias historique
   // reste lisible. L'index n'inclut ni les données ni les textes saisis.
   const pins=new Set(history.pins)
   const archive=(record,kind)=>{
    const id=uid('draft'),at=record.data.audit[0]?.at||new Date().toISOString()
    os.add(record,draftKey(id))
    history.copies.unshift({id,at,revision:record.data.revision,kind})
    for(const h of references([record]))pins.add(h)
   }
   if(!index.result && slots.conflict)archive(slots.conflict,'conflict')
   if(prior){
    // La copie à récupérer est la dernière saisie locale. Inutile d'y
    // dupliquer aussi le dossier du serveur et la file de transmission.
    const {data,remote,teamFiles}=slots.previous
    archive({data,remote:{scope:remote?.scope},teamFiles},'replacement')
   }
   if(key==='conflict')archive(row,'conflict')
   history.pins=[...pins]
   os.put(history,copiesKey)
  }
  if(backup){
   slots.previous=backup==='rebase'?{...document,automaticMerge:true}:document
   os.put(slots.previous,'previous')
  }
  os.put(slots[key]=row,key)
  const after=references(Object.values(slots))
  for(const h of history.pins)after.add(h)
  for(const [h,text] of pieces){
   if(!before.has(h))os.add(text,fileKey(h))
   else{
    const r=os.get(fileKey(h))
    r.onsuccess=()=>{if(r.result!==text)os.transaction.abort()}
   }
  }
  for(const h of before)if(!after.has(h))os.delete(fileKey(h))
 }
}
// Une base par équipe, compte et rôle. Rouvrir uniquement cette base et
// uniquement si IndexedDB a refusé de CRÉER la transaction. Une écriture
// commencée ne doit jamais être rejouée après une erreur ou un changement de rôle.
let storeName,opening,retired=false
function requireSession(){
 if(lifetime.signal.aborted||retired)throw Error('La session a changé. Rouvre le bon avec le même compte pour reprendre la saisie.')
}
function openStore(initial=false){
 requireSession()
 if(opening)return opening
 opening=new Promise((resolve,reject)=>{
  const request=indexedDB.open(storeName,1)
  let blocked=false
  request.onupgradeneeded=()=>{
   if(!initial||retired||lifetime.signal.aborted||blocked)request.transaction.abort()
   else request.result.createObjectStore('app')
  }
  request.onblocked=request.onerror=()=>{
   blocked=true
   reject(Error('Stockage local indisponible. Garde cette page ouverte et réessaie.'))
  }
  request.onsuccess=()=>{
   const db=request.result
   if(blocked||retired||lifetime.signal.aborted){
    db.close()
    reject(Error('Ouverture interrompue par un changement de session.'))
    return
   }
   conn=db
   db.onversionchange=()=>{
    if(conn===db){retired=true;conn=null}
    db.close()
   }
   db.onclose=()=>{if(conn===db)conn=null}
   resolve(db)
  }
 }).finally(()=>{opening=null})
 return opening
}
async function transact(mode,start){
 requireSession()
 if(!conn)await openStore()
 requireSession()
 let tx
 try{tx=conn.transaction('app',mode)}
 catch(error){
  if(error.name!=='InvalidStateError')throw error
  conn=null
  await openStore()
  requireSession()
  tx=conn.transaction('app',mode)
 }
 return new Promise((resolve,reject)=>{
  try{start(tx,resolve,reject)}catch(error){
   try{tx.abort()}catch{}
   reject(error)
  }
 })
}
// Les formulaires inachevés ne sont jamais des lignes de paie ou un envoi.
// La base est déjà isolée par équipe, compte et rôle. Une autre fenêtre
// ne peut modifier que la version du brouillon qu'elle vient de lire.
function writeForm(key,expected,next){
 return transact('readwrite',(tx,resolve,reject)=>{
  const os=tx.objectStore('app'),req=os.get(key)
  let conflict=false
  req.onsuccess=()=>{
   if((req.result?.token??null)!==expected){conflict=true;return}
   if(next)os.put(next,key)
   else os.delete(key)
  }
  tx.oncomplete=()=>conflict?reject(Error('Une autre fenêtre a modifié cette saisie. Les deux versions doivent être vérifiées.')):resolve()
  tx.onabort=()=>reject(tx.error||fileError())
 })
}
function consumeForm(os,draft){
 if(!draft)return
 const req=os.get(draft.key)
 req.onsuccess=()=>{if(req.result?.token===draft.token)os.delete(draft.key)}
}
let currentForm
function bindDraft(p,main){
 currentForm=null
 const selector={client:'#plSite',invoices:'#cat-issue',internalHours:'[data-internal-hours]',order:'#one-rates',catalog:'[data-line-editor]',time:'[data-hr]',trips:'[data-hr]',work:'#rep-work form',
   quotes:p.params.equipment==='new'?'#cat-request':p.params.equipment?'#cat-photos':'[data-quote-short]'}[p.name]
 const form=selector&&main.querySelector(selector)
 if(!form||!One.team.active||form.querySelector('[name=summary][readonly]'))return
 const controls=()=>[...form.querySelectorAll('input,textarea,select')].filter(x=>
   (x.id||x.name)&&!x.disabled&&!['file','hidden','password','button','submit'].includes(x.type))
 const ident=x=>[x.id||x.name,x.type,x.type==='checkbox'?x.value:'']
 const values=()=>controls().map(x=>[...ident(x),x.type==='checkbox'?x.checked:x.value])
 const key=['team-form-v1',who().id,p.name,...['order','visit','edit','equipment','client','op','lead','kind','ref'].map(k=>p.params[k]||'')]
 if(p.name==='internalHours')key.push(p.params.user||who().id,p.params.edit?'':p.params.date||today())
 if(p.params.correct)key.push('correct',p.params.correct)
 if(p.name==='invoices')key.push('bill',p.params.bill||'')
 // Un brouillon de facture garde ses propres dates après minuit.
 // La vérification des autres valeurs initiales reste stricte.
 const base=JSON.stringify(values().map(row=>p.name==='invoices'&&
   ['cat-billDate','cat-billDue'].includes(row[0])?[...row.slice(0,3),'']:row))
 const status=document.createElement('small')
 status.setAttribute('role','status')
 const box=document.createElement('div')
 box.className='split';box.hidden=true
 const drop=document.createElement('button')
 drop.className='btn small';drop.type='button';drop.textContent='Abandonner le brouillon'
 // Le champ perd le focus entre pointerdown et click. Une nouvelle écriture
 // ne doit déplacer ni le bouton visé ni les champs pendant ce geste.
 const slot=document.createElement('div'),measure=document.createElement('small')
 slot.style.cssText='display:grid;min-width:0;flex:1 1 10rem'
 measure.setAttribute('aria-hidden','true')
 measure.style.cssText='grid-area:1 / 1;visibility:hidden'
 measure.textContent='Brouillon repris sur cet appareil · à valider'
 status.style.gridArea='1 / 1'
 slot.append(measure,status)
 box.append(slot,drop);form.prepend(box)
 let token=null,pending,writing=false,ready=false,blocked=false,edited=false,queue
 function show(text,error=false){
  box.hidden=false;status.textContent=text;status.className=error?'warn':'muted'
  drop.disabled=!token||writing||blocked||!!pending
  drop.style.visibility=token&&!blocked?'visible':'hidden'
 }
 function failure(e){
  blocked=true
  show('Brouillon non sauvegardé. '+(e?.message||'Stockage indisponible.'),true)
 }
 async function flush(){
  if(writing||!ready||blocked||!pending)return
  writing=true
  try{
   while(pending){
    const row=pending;pending=null
    await writeForm(key,token,row)
    token=row.token
   }
  }catch(e){failure(e)}
  finally{writing=false}
  if(!blocked){
   form.dataset.draftReady='1'
   show('Brouillon sur cet appareil · à valider')
  }
 }
 let priorInput
 function changed(event){
  if(blocked)return
  try{
   const fields=values()
   // Un champ texte émet aussi change au départ du focus, souvent alors
   // que le clic de validation vient de commencer.
   const textInput=event?.target?.matches?.('input[type=text],input[type=time],input[type=date],input[type=number],textarea')
   if(textInput&&!form.captureDraft&&event.type==='change'&&priorInput?.target===event.target&&
      JSON.stringify(fields)===priorInput.value){priorInput=null;return}
   priorInput=textInput&&!form.captureDraft&&event.type==='input'?{target:event.target,value:JSON.stringify(fields)}:null
   edited=true;delete form.dataset.draftReady
   pending={token:uid('form'),base,fields,extra:form.captureDraft?.(),at:Date.now()}
   show('Sauvegarde du brouillon…')
   if(!writing&&ready)queue=flush()
  }catch(e){failure(e)}
 }
 const state=currentForm={form,key,changed,
  async receipt(){
   await loaded
   await queue
   if(blocked&&token)throw Error('Vérifie le brouillon signalé avant de valider cette saisie.')
   return token&&!pending&&!writing?{key,token}:null
  },
  async discard(){
   if(!ready||writing||blocked||pending)throw Error('Vérifie la sauvegarde avant de quitter.')
   if(token)await writeForm(key,token,null)
   token=null;delete form.dataset.dirty
  }}
 form.addEventListener('input',changed)
 form.addEventListener('change',changed)
 form.saveDraft=changed
 drop.onclick=async()=>{
  if(!await confirmAsk('Abandonner le brouillon ?', 'Les données déjà validées du bon seront conservées.')||!form.isConnected)return
  try{await state.discard();if(form.isConnected)redraw()}catch(e){fail(e)}
 }
 const loaded=storage.read(key).then(row=>{
  ready=true
  if(!row){queue=flush();return}
  token=row.token
  const legacy=form.closest('[data-legacy-quote]')
  if(legacy&&form.isConnected&&currentForm===state)legacy.hidden=false
  if(edited||base!==row.base){
   blocked=true
   show('Un brouillon local existe et le formulaire a changé. Vérifie les deux versions avant de poursuivre.',true)
   const diff=document.createElement('details'),heading=document.createElement('summary')
   heading.textContent='Consulter le brouillon précédent';diff.append(heading)
   for(const [name,type,,value] of row.fields){
    const text=document.createElement('p')
    text.textContent=name+' · '+String(value);diff.append(text)
   }
   box.append(diff)
   const clear=document.createElement('button');clear.className='btn small';clear.type='button'
   clear.textContent='Écarter cette ancienne version'
   clear.onclick=async()=>{
    if(!await confirmAsk('Écarter ce brouillon ?', 'Seule la saisie en cours sera conservée.')||!form.isConnected)return
    try{await writeForm(key,token,null);token=null;blocked=false;diff.remove();clear.remove();changed()}catch(e){failure(e)}
   }
   diff.append(clear)
   return
  }
  if(currentForm!==state||!form.isConnected)return
  const list=controls()
  if(list.length!==row.fields.length||list.some((x,i)=>ident(x).some((v,k)=>v!==row.fields[i][k])||
     x.tagName==='SELECT'&&![...x.options].some(o=>o.value===row.fields[i][3])))
   throw Error('Les choix disponibles ont changé. Vérifie la visite avant la reprise.')
  form.restoreDraft?.(row.extra)
  list.forEach((x,i)=>{
   const value=row.fields[i][3]
   if(x.type==='checkbox')x.checked=value
   else x.value=value
   if(value&&(x.name==='pauseStart'||x.name==='pauseEnd'))x.closest('details').open=true
  })
  form.afterRestore?.(row.extra)
  const parentDetails=form.closest('details');if(parentDetails)parentDetails.open=true
  form.dataset.teamEdit='1';form.dataset.draftReady='1'
  show('Brouillon repris sur cet appareil · à valider')
 }).catch(failure)
}
const storage={
 async init(){
  const team=One.team
  storeName=team.active?await team.database():'cdq-one-qualification-v1'
  window.onDispose(()=>{retired=true;conn?.close();conn=null})
  await openStore(true)
  const existing=team.active?await this.read('document'):null
  const initial=team.active?await team.initial(existing,seed):{data:seed(),remote:{base:0}}
  if(!existing||initial.refresh){
   const prepared=await prepareRow({data:initial.data,remote:initial.remote})
   await transact('readwrite',(tx,resolve,reject)=>{
   const os=tx.objectStore('app'),r=os.get('document')
   r.onsuccess=()=>{
    if(!r.result)storeRow(os,null,'document',prepared)
    else if(initial.refresh && r.result.remote.serial===initial.previous.remote.serial){
     prepared.row.data.revision=r.result.data.revision+1
     storeRow(os,r.result,'document',prepared)
    }
   }
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||fileError())
   })
  }
  await this.load()
 },
 async load(){
  const row=await this.read('document')
  const validated=One.sync.validate(row.data)
  One.team.account(validated,row.remote?.scope)
  data=validated;remote=row.remote;baseline=copy(data)
 },
 read(key){
  return transact('readonly',(tx,resolve,reject)=>{
   const os=tx.objectStore('app'),req=os.get(key)
   let reads
   req.onsuccess=()=>{
    if(!One.team.active||req.result?.teamFiles===undefined)return
    reads=new Map()
    for(const h of references([req.result]))reads.set(h,os.get(fileKey(h)))
   }
   tx.oncomplete=()=>resolve(expandRow(req.result,reads))
   tx.onabort=()=>reject(tx.error||fileError())
  })
 },
 async drafts(){
  if(!One.team.active)return []
  const index=await this.read(copiesKey)
  if(index)return index.copies
  const legacy=await this.read('conflict')
  return legacy?[{id:'',at:legacy.data.audit[0]?.at,revision:legacy.data.revision}]:[]
 },
 readDraft(id){
  if(!One.team.active || typeof id!=='string')throw fileError()
  return this.read(id?draftKey(id):'conflict')
 },
 async commit(record,expected,backup=false,serial,mode='',draft=null){
  const prepared=await prepareRow(record)
  return transact('readwrite',(tx,resolve,reject)=>{
   let error
   const os=tx.objectStore('app'),r=os.get('document')
   r.onsuccess=()=>{
    if(mode==='draft'){
     storeRow(os,r.result,'conflict',prepared)
     return
    }
    if(r.result?.data.revision!==expected || (serial!=null && serial!==(r.result?.remote?.serial||0))){
     error=Object.assign(Error('Un autre onglet a enregistré une modification. Ta version reste disponible dans les sauvegardes.'),{concurrent:true})
     if(!mode && (serial==null || record.remote.dirty))storeRow(os,r.result,'conflict',prepared)
     return
    }
    consumeForm(os,draft)
    storeRow(os,r.result,'document',prepared,backup)
   }
   tx.oncomplete=()=>error?reject(error):resolve()
   tx.onabort=()=>reject(tx.error||fileError())
  })
 }
}
function validateSize(next){
 One.sync.validate(next)
 const metaOnly=One.team.active&&One.sync.separateFiles()
 if(metaOnly ? new Blob([JSON.stringify(One.sync.metadata(next))]).size>8*1024*1024-512 : !One.sync.localFits(next))
  throw Error('Dossier trop volumineux. La version précédente reste disponible.')
}
async function saveTeam(next,draft){
 // Un formulaire peut être resté ouvert pendant des écritures d'une autre
 // fenêtre. Garder son point de départ et préserver l'opération en attente.
 const first={data:next,remote:One.team.stage(next,remote)}
 let record=first,version=data.revision,serial=remote.serial
 for(let tries=0;tries<4;tries++){
  try{
   await storage.commit(record,version,false,serial,'compare',draft)
   data=record.data;remote=record.remote;baseline=copy(data)
   // Après oncomplete, un avis entre onglets ne doit pas transformer
   // une sauvegarde confirmée en échec ni inviter à un double enregistrement.
   if(!lifetime.signal.aborted){
    try{One.team.announce();One.team.wake()}
    catch{toast('Enregistré sur cet appareil. Vérifie la synchronisation dans Sauvegardes.','error')}
   }
   return
  }catch(e){if(!e.concurrent)throw e}
  const latest=await storage.read('document')
  try{
   const merged=One.team.combine(baseline,next,latest)
   version=latest.data.revision;serial=latest.remote.serial
   merged.revision=version+1
   validateSize(merged)
   record={data:merged,remote:One.team.stage(merged,latest.remote)}
  }catch{break}
 }
 await storage.commit(first,null,false,null,'draft')
 One.team.announce()
 throw Object.assign(Error('Une autre fenêtre a modifié ce dossier. Ta saisie est conservée dans Sauvegardes, sous « Saisies en conflit ».'),{concurrent:true})
}
async function save(label='Mise à jour',options={}){
 if(persisting||crash)throw Error('Enregistrement en cours. Réessaie dans un instant.')
 const revision=data.revision,user=who()
 persisting=true
 try{
  const next=copy(options.replace||data)
  next.revision=revision+1
  next.audit.unshift({id:uid('e'),by:user.name,at:new Date().toISOString(),label})
  if(options.retiredAppointment) next.audit[0].retiredAppointment=options.retiredAppointment
  validateSize(next)
  if(One.team.active && (options.replace||options.remote)) throw Error('Un dossier partagé ne peut pas être remplacé par un import.')
  if(One.team.active){
   const draft=currentForm?.form.isConnected&&options.form===currentForm.form?await currentForm.receipt():null
   return await saveTeam(next,draft)
  }
  const rmeta=copy(options.remote||remote)
  if(!options.remote)rmeta.dirty=true
  await storage.commit({data:next,remote:rmeta},revision,!!options.replace)
  data=next;remote=rmeta
 }catch(e){
  try{await storage.load()}catch{
   // Ne pas réutiliser la projection modifiée en mémoire ni masquer la
   // première erreur par une deuxième tentative de lecture.
   if(baseline)data=copy(baseline)
  }
  if(e.concurrent&&!lifetime.signal.aborted)go('queue')
  throw e
 }finally{persisting=false}
}
// Adopter une transaction complète déjà écrite par une autre fenêtre du
// même profil. Ne pas naviguer et ne jamais interrompre un formulaire.
function followTeam(expected,row){
 if(!One.team.active||crash||persisting||switching||remote.serial!==expected||
    row.remote.serial<=expected||One.team.editing())return false
 One.team.account(row.data)
 const changed=row.data.revision!==data.revision
 data=One.sync.validate(row.data);remote=row.remote;baseline=copy(data)
 if(changed)redraw()
 return true
}
// Acknowledging a request must never change the audit trail, invalidate a draft
// or count as a new user edit. Only a new projection changes the local revision.
async function acceptTeam(expected,meta,value=null,backup=false,confirmedRow=null){
 if(!One.team.active||crash||persisting||switching||remote.serial!==expected)return false
 if(value && One.team.editing())return false
 const revision=data.revision
 persisting=true
 try{
  if(value){
   One.sync.validate(value)
   One.team.account(value)
   value.revision=revision+1
  }
  meta.serial=expected+1
  // L'accusé a déjà exigé une relecture vérifiée. Ne pas lire à nouveau
  // tous les fichiers de cette même version juste avant la transaction.
  const reuse=confirmedRow?.remote?.serial===expected && confirmedRow?.data?.revision===revision
  const stable=value || (reuse?confirmedRow.data:(await storage.read('document')).data)
  await storage.commit({data:stable,remote:meta},revision,backup,expected,'compare')
  // Une frappe peut commencer pendant la transaction. Garder le formulaire
  // et sa version de départ. La prochaine sauvegarde fera la comparaison.
  if(value && One.team.editing()){
   One.team.announce()
   One.team.checkTabs()
   return false
  }
  remote=meta
  if(value){data=value;baseline=copy(data);redraw()}
  One.team.announce()
  return true
 }catch(e){
  if(e.concurrent){One.team.checkTabs();return false}
  throw e
 }finally{persisting=false}
}
const current=()=>{
 const v=location.hash.slice(1),q=v.indexOf('?')
 return {name:(q<0?v:v.slice(0,q))||home(),params:Object.fromEntries(new URLSearchParams(q<0?'':v.slice(q+1)))}
}
const home=()=>'day'
const callbacks=[]
/* Lot 11 (30.45) — fil d'Ariane PAR ONGLET : le recul ne traverse plus les
   onglets et ne pivote plus sur « Ma journée ». Chaque onglet (les sections
   de unified/nav.js, côté coquille) a son propre fil : une page appartient à
   l'onglet de sa section; ouvrir la racine d'un autre onglet recommence un
   fil neuf; à la racine de l'onglet, back() retourne 'root' sans naviguer —
   le montage décide alors (la fiche client, onglet Étalonnage, rend la main
   à la page workspace; les autres racines restent en place). */
const trailRootsV3045=new Set(['day','plan','orders','catalog','quotes','ops','approvals','seals','team','invoices'])
const trailSectionsV3045={order:'orders',newOrder:'orders',lines:'orders',work:'orders',report:'orders',trips:'orders',dayEnd:'orders',appointment:'plan',client:'calibration',clients:'calibration',drive:'orders',hours:'day',internalHours:'day',time:'day',newItem:'catalog'}
let trailV3045=[],trailTabV3045=''
function tabOfV3045(name){return trailSectionsV3045[name]||(trailRootsV3045.has(name)?name:trailTabV3045)}
function go(name,params={}){
 const h=hash(name,params)
 if(location.hash===h)redraw()
 else location.hash=h
}
function back(){
 const diag=$('dialog[open]')
 if(diag){diag.close();return 'dialog'}
 if(trailV3045.length>1){history.replaceState(null,'',trailV3045.at(-2));render(true);return 'popped'}
 return 'root'
}
let last=''
// Relevé 2026-12-24 (E) : pied de page des pages Terrain — le slogan
// « La qualité, un souci partagé », clone du pied de l'accueil du sélecteur
// (document du sélecteur lui-même, view.document : le pied n'existe pas
// dans le document hôte). Les styles de l'hôte ne traversent pas le
// shadow DOM :
// les règles essentielles sont donc posées en ligne, aux variables du
// thème courant (--ink pour le texte, --line pour les filets).
function brandFooterV3044(){
 if(platform==='pc')return null
 try{
  const src=view.document.querySelector('.brand-footer')
  if(!src)return null
  const f=src.cloneNode(true)
  f.removeAttribute('id')
  f.style.cssText='display:flex;align-items:center;gap:8px;justify-content:center;margin:16px 0 8px;color:var(--ink)'
  for(const s of f.querySelectorAll(':scope>span'))s.style.cssText='height:2px;flex:1;max-width:100px;background:var(--line)'
  const em=f.querySelector('.cdq-signature05')
  if(em){
   em.style.cssText='position:relative;display:inline-flex;align-items:center;justify-content:center;min-width:0;max-width:85%;font-style:italic'
   const b=em.querySelector('b');if(b)b.style.cssText='position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap'
   const svg=em.querySelector('svg');if(svg)svg.style.cssText='display:block;flex:0 1 auto;min-width:0;width:min(61vw,286px);height:auto;max-width:100%;overflow:visible'
  }
  return f
 }catch{return null}
}
function render(navigate=false){
 if(!data||crash)return
 const p=current()
 if(['calibration','settings','more','due','calc'].includes(p.name)){
   history.replaceState(null,'',last||hash(home()));action(p.name);return
 }
 const def=routes.get(p.name)
 const main=$('#content')
 const authPages=['teamSettings','ops','team','approvals','seals','invoices','finances','admin','newItem','opportunities']
 const forbidden=(authPages.includes(p.name)&&!office())||(p.params.order&&!canSee(p.params.order))||
  (p.params.visit&&(!visit(p.params.visit)||!canSee(visit(p.params.visit).orderId)||(p.params.order&&visit(p.params.visit).orderId!==p.params.order)))
 callbacks.length=0
 let page=def
 if(!def||forbidden)page={title:forbidden?'Accès limité':'Page introuvable',ic:'protect',view:()=>'<section class="card stack"><p>Ce dossier ou cette page ne fait pas partie de ta sélection.</p>'+link('Accueil',home(),{},'','home')+'</section>'}
 const pos=main.scrollTop
 const thisHash=location.hash||hash(home())
 if(last!==thisHash){
  if(last&&One.guard?.()===false){history.replaceState(null,'',last);return}
  const tabV3045=tabOfV3045(p.name)
  if(tabV3045&&tabV3045!==trailTabV3045){trailV3045=[thisHash];trailTabV3045=tabV3045}
  else if(trailRootsV3045.has(p.name)){trailV3045=[thisHash];trailTabV3045=p.name}
  else if(trailV3045.at(-2)===thisHash)trailV3045.pop()
  else trailV3045.push(thisHash)
  last=thisHash
  if(trailV3045.length>80)trailV3045.shift()
 }
 try{
  element.setAttribute('aria-label',page.title)
  One.chrome(page,p)
  main.innerHTML='<div class="body-wrap">'+page.view(p.params)+'</div>'
  const piedV3044=brandFooterV3044()
  if(piedV3044)main.firstElementChild.append(piedV3044)
  let limite=false
  for(const el of main.querySelectorAll('[data-act]')){
   if(actionsSuspendues.has(el.dataset.act)){el.disabled=true;limite=true}
  }
  if(limite||p.name==='invoices'&&!One.commerceReady?.()){
   const avis=document.createElement('p')
   avis.className='card muted'
   avis.textContent='Les commandes grisées sont en consultation seulement. Aucun paiement ne sera transmis.'
   main.firstElementChild.prepend(avis)
  }
  main.scrollTop=navigate?0:pos
  if(navigate)main.focus({preventScroll:true})
  const ready=callbacks.splice(0);ready.forEach(f=>f())
  if(!forbidden&&def)bindDraft(p,main)
  else currentForm=null
 }catch(e){
  main.innerHTML='<div class="card stack"><h2>Ouverture interrompue</h2><p>Le dossier est conservé sur cet appareil.</p>'+link('Retour à l’accueil',home())+'</div>'
  console.error(e)
 }
}
function redraw(){render(false)}
function after(fn){callbacks.push(fn)}
function fail(err){console.error(err);toast(err?.message||'Impossible de terminer cette action.','error')}
let switching=false
const host=true
function bridge(type){if(type!=='ready')action(type);return true}
async function init(){
 try{
  await storage.init()
  if(One.team.active)One.team.start()
  if(!location.hash)history.replaceState(null,'',hash(home()))
  window.addEventListener('hashchange',()=>render(true))

  document.addEventListener('click',async event=>{
   const el=event.target.closest('[data-act]')
   if(!el||el.disabled)return
   if(el.matches('a,button'))event.preventDefault()
   const fn=actions.get(el.dataset.act)
   if(!fn){fail(Error('Action inconnue '+el.dataset.act));return}
   if(switching)return
   if(persisting){
    toast('Mise à jour du dossier en cours. Réessaie dans un instant.','warn')
    return
   }
   switching=true
   try{await fn(el,event)}catch(e){fail(e)}finally{switching=false}
  })
  document.addEventListener('click',e=>{
    if(e.target.closest('a.skip')){e.preventDefault();$('#content').focus()}
  })
  render(true)
  bridge('ready')
 }catch(e){
  crash=true;throw e
 }
}
window.One={discardDraft:form=>currentForm?.form===form?currentForm.discard():undefined,busy:()=>switching||persisting,db,who,copy,acceptTeam,followTeam,office,order,visit,client,canSee,save,notify,esc,uid,today,money,fmtDate,hash,button,link,icon,route,act,go,back,current,redraw,after,toast,confirmAsk,download,print:()=>window.print(),init,home,host,bridge,storage,remoteState,remoteScope:()=>remote.scope?{...remote.scope}:null,ancienneVue,reponseConfirmee,requestConfirmed:id=>remote.original?.notices?.some(n=>n.id===id)===true,internalReady:()=>One.sync?.internalAllowed?.(remote.scope)===true,remote:()=>copy(remote),routes,actions}
})()

;One=window.One;

;
// Dans la WebView Android, une URL blob seule n'est pas un fichier enregistré.
// Le pont PDF du lecteur rend un reçu; les autres formats restent consultables.
;(() => {
 'use strict'
 const O=window.One
 const mobile=O.host&&new URLSearchParams(location.search).get('host')==='android'
 O.androidHost=mobile
 if(!mobile)return
 const pending=new Set()
 const result=r=>O.toast(r?.message||(r?.ok?'PDF enregistré.':'Le PDF n’a pas été enregistré.'),r?.ok?'':'error')
 window.cdqNativePdfDownloadResultV2657=(id,r)=>{if(pending.delete(id))result(r)}
 function file(name,blob){
  return new Promise((yes,no)=>{
   const r=new FileReader()
   r.onload=()=>yes(r.result.split(',')[1])
   r.onerror=()=>no(Error('Impossible de lire '+name))
   r.readAsDataURL(blob)
  })
 }
 function sheet(name){
  const dialog=document.createElement('dialog')
  const close=document.createElement('button')
  close.className='btn'
  close.textContent='Fermer'
  close.onclick=()=>dialog.close()
  const title=document.createElement('h2')
  title.textContent=name
  const body=document.createElement('div')
  body.className='stack'
  body.append(title,close)
  dialog.append(body)
  document.body.append(dialog)
  dialog.onclose=()=>dialog.remove()
  dialog.showModal()
  return body
 }
 O.download=async(name,blob)=>{
  try{
   if(/\.pdf$/i.test(name)){
    const native=window.BalanceCDQNative
    if(!native?.downloadPdf)throw Error('Le lecteur Android ne peut pas enregistrer ce PDF.')
    const id=O.uid('pdf'),payload=await file(name,blob)
    pending.add(id)
    const receipt=JSON.parse(native.downloadPdf(id,name,payload))
    if(!receipt.pending){pending.delete(id);result(receipt)}
    return
   }
   const body=sheet(name)
   if(blob.type.startsWith('image/')){
    const img=document.createElement('img')
    img.alt=name
    img.src=URL.createObjectURL(blob)
    img.onload=()=>URL.revokeObjectURL(img.src)
    body.insertBefore(img,body.lastChild)
    return
   }
   const text=await blob.text()
   const area=document.createElement('textarea')
   area.readOnly=true;area.rows=7;area.value=text
   area.setAttribute('aria-label','Contenu du fichier')
   const action=document.createElement('button')
   action.textContent='Copier le contenu';action.className='btn'
   const state=document.createElement('p')
   state.textContent='Copie locale. Conserve ces données dans un emplacement privé.'
   action.onclick=async()=>{
    area.focus();area.select()
    try{await navigator.clipboard.writeText(text);state.textContent='Contenu copié.'}
    catch{state.textContent='Utilise la commande Copier sur la sélection.'}
   }
   body.lastChild.before(state,area,action)
  }catch(e){O.toast(e.message,'error')}
 }
 document.addEventListener('click',event=>{
  const a=event.target.closest('a[download][href^="data:"]')
  if(!a)return
  event.preventDefault()
  const file=a.getAttribute('href'), sep=file.indexOf(',')
  const type=file.substring(5,file.indexOf(';'))
  if(sep<0||!['image/jpeg','application/pdf'].includes(type))return
  const bytes=Uint8Array.from(atob(file.slice(sep+1)),c=>c.charCodeAt(0))
  O.download(a.download,new Blob([bytes],{type}))
 })
})()

;
// CDQ One · bac à sable. Seul un hôte de qualification déjà authentifié
// peut proposer un échange. Aucun appel réseau lors du chargement.
;(() => {
  'use strict'
  const host = globalThis
  const KIND = 'cdq-one-qualification-1'
  const LIMIT = 16 * 1024 * 1024
  const WIRE = LIMIT / 2
  const endpoint = '/cdq-one/qualification/v1'
  const lists = ['users','vehicles','clients','orders','visits','hours','trips','lines',
    'reports','attachments','notices','audit','quotes','invoices']
  const id = s => typeof s === 'string' && /^[A-Za-z0-9_.:-]{1,160}$/.test(s)
  const integer = n => Number.isSafeInteger(n) && n >= 0
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x)
  const clock = s => typeof s === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s)
  const day = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s
  const encoded = (s,type) => typeof s === 'string' && s.startsWith('data:'+type+';base64,') &&
    /^[A-Za-z\d+/]+={0,2}$/.test(s.slice(s.indexOf(',')+1))
  const encoder = new TextEncoder()
  // Une chaîne est immuable. Ne retenir que les chaînes contrôlées de la
  // dernière vue de cette session navigateur. Jamais dans le Worker partagé.
  let checkedFiles=new Map()

  function reject(message,status=422) {
    throw Object.assign(new Error(message),{status, code:'ONE_' + status})
  }

  function valid(ok, msg='Les données du dossier sont incomplètes ou incompatibles.') {
    if (!ok) reject(msg)
  }

  // Ce contrôle sert aussi au Worker. Les autorisations d'accès sont séparées.
  function validate(d, pointers=false) {
    valid(object(d) && d.schema === 1 && integer(d.revision) && object(d.settings))
    let count = 0
    function walk(value,depth) {
      valid(depth < 40 && ++count < 300000)
      if (typeof value === 'number') valid(Number.isFinite(value))
      if (value && typeof value === 'object') {
        for (const key of Object.keys(value)) {
          valid(!/^(?:__proto__|prototype|constructor|token|bearer|password|secret|authorization|apiKey|sessionToken|accessToken|refreshToken)$/i.test(key),
            'Un champ réservé ne peut pas être transféré.')
          walk(value[key],depth+1)
        }
      }
    }
    walk(d,0)
    const ids = {}
    const extra = ['daySheets','hourApprovals','stock','tariffs','billingLines','feedback','expenses','customItems','opportunities']
    for (const key of lists.concat(extra.filter(k=>k in d))) {
      valid(Array.isArray(d[key]) && d[key].every(object))
      if (key === 'notices' || key === 'audit') continue
      ids[key] = new Set()
      for (const row of d[key]) {
        valid(id(row.id) && !ids[key].has(row.id),'Identifiant absent ou présent en double.')
        ids[key].add(row.id)
      }
    }
    valid(d.users.some(u => u.role === 'bureau' && u.active !== false), 'Compte de bureau manquant.')
    for (const row of [...d.users,...d.clients,...d.vehicles]) valid(typeof row.name === 'string')
    for (const u of d.users) valid(['bureau','terrain'].includes(u.role))
    const actifs=new Set(d.vehicles.filter(v=>v.active!==false).map(v=>v.id))
    for(const u of d.users)valid(u.vehicleId===undefined||actifs.has(u.vehicleId),
      'Le véhicule habituel doit être actif et faire partie de cette équipe.')
    for (const n of d.notices) valid(Array.isArray(n.to) && Array.isArray(n.read) &&
      typeof n.message === 'string' && typeof n.page === 'string' && object(n.params),'Avis incomplet.')
    for (const o of d.orders) valid(ids.clients.has(o.clientId) &&
      typeof o.number === 'string' && typeof o.title === 'string' &&
      ['open','review','approved','closed','cancelled'].includes(o.status),'Bon de travail invalide.')
    const byOrder = new Map(d.orders.map(o=>[o.id,o]))
    for (const o of d.orders) {
      valid(o.kind===undefined || ['calibration','service'].includes(o.kind),'Type de bon invalide.')
      valid(o.kind==='calibration' ? integer(o.scaleCount)&&o.scaleCount>0 : o.scaleCount===undefined,
        'Vérifie le nombre de balances à étalonner.')
      if (o.sourceOrderId!==undefined) {
        const from=byOrder.get(o.sourceOrderId)
        valid(o.kind==='service' && from?.kind==='calibration' && from.clientId===o.clientId,
          'L’appel de service doit désigner un étalonnage du même client.')
      }
    }
    valid(new Set(d.orders.map(o=>o.number.trim().toUpperCase())).size===d.orders.length,
      'Deux bons portent le même numéro.')
    if ('team' in d.settings) {
      const t = d.settings.team
      valid(object(t) && typeof t.notice==='string' && t.notice.length<=400 &&
        typeof t.contact==='string' && t.contact.length<=100 &&
        (t.serviceCopyEmail===undefined || (typeof t.serviceCopyEmail==='string' && t.serviceCopyEmail.length<=254 && (!t.serviceCopyEmail||/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/u.test(t.serviceCopyEmail)))) &&
        integer(t.weeklyReminder) && t.weeklyReminder<=40, 'Réglages de l’équipe invalides.')
    }
    if (d.customItems) {
      const skuKey = x=>x.normalize('NFC').toUpperCase().replace(/\s/g,'')
      const skus = new Set((host.CDQPrices||[]).map(c=>skuKey(c.sku)))
      const short = (s,n)=>typeof s==='string' && s.trim() && s.length<=n
      for(const item of d.customItems) {
        valid(Object.keys(item).every(k=>'id family name detail sku price unit from by at'.split(' ').includes(k)) &&
          /^[PS]CDQ-[a-z0-9]{4,64}$/.test(item.id) && short(item.family,64) &&
          !/^ALCOA/i.test(item.family.trim()) && short(item.name,160) &&
          typeof item.detail==='string' && item.detail.length<=500 &&
          short(item.sku,110) && item.sku===item.sku.trim() &&
          (/[\p{L}\p{N}]/u.test(item.sku)) &&
          (!host.CDQPrices || host.CDQPrices.some(p=>p.id[0]===item.id[0] && p.family===item.family && p.unit===item.unit)) &&
          !(d.tariffs||[]).some(t=>t.ref!==item.id && typeof t.sku==='string' && skuKey(t.sku)===skuKey(item.sku)) &&
          skuKey(item.sku)!=='SKU' && !skus.has(skuKey(item.sku)) &&
          Number.isFinite(item.price) && item.price>=0 && item.price<=999999 &&
          Math.abs(item.price*1000-Math.round(item.price*1000))<0.000001 &&
          (item.id[0]==='P'?item.unit==='pcs':['h','km','chaque','pcs','unité'].includes(item.unit)) &&
          day(item.from) && id(item.by) && typeof item.at==='string' && Number.isFinite(Date.parse(item.at)),
          'Vérifie le code, la date et le prix de la nouvelle fiche.')
        skus.add(skuKey(item.sku))
      }
    }
    for(const table of ['lines','stock','tariffs','billingLines'])for(const row of d[table]||[]){
      if(/^[PS]CDQ-/.test(row.ref))valid(ids.customItems?.has(row.ref),'Fiche personnalisée manquante.')
    }
    const converted=new Set(), leads=new Set()
    for(const x of d.opportunities || []) {
      valid(ids.clients.has(x.clientId) && ids.users.has(x.ownerId) &&
        ['title','note','reason','orderId','updatedAt'].every(k=>typeof x[k]==='string') &&
        x.title.trim() && day(x.due) && (x.cents===null || integer(x.cents)) &&
        ['new','contacted','negotiation','won','lost'].includes(x.stage) &&
        (x.stage!=='lost' || x.reason.trim()), 'Opportunité incomplète.')
      if(x.stage==='won') {
        valid(!converted.has(x.orderId) && d.orders.some(o=>o.id===x.orderId && o.clientId===x.clientId),
          'Le bon et l’opportunité doivent correspondre au même client.')
        converted.add(x.orderId)
      } else {
        valid(x.orderId==='')
        if(x.stage!=='lost'){
          const key=x.clientId+' '+x.title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toUpperCase()
          valid(!leads.has(key),'Cette opportunité est déjà en cours.')
          leads.add(key)
        }
      }
    }
    const parent = new Map()
    for (const v of d.visits) {
      valid(ids.orders.has(v.orderId) && day(v.date) && clock(v.start) && clock(v.end) &&
        Array.isArray(v.userIds) && v.userIds.every(uid=>ids.users.has(uid)) &&
        Array.isArray(v.vehicleIds) && v.vehicleIds.every(vid=>ids.vehicles.has(vid)),'Affectation de visite invalide.')
      parent.set(v.id,v.orderId)
    }
    for (const key of ['hours','trips','lines','billingLines','reports','attachments','invoices','quotes','daySheets']) {
      if (!(key in d)) continue
      valid(Array.isArray(d[key]))
      for (const row of d[key]) {
        valid(object(row) && (!row.orderId || ids.orders.has(row.orderId)) &&
          (!row.visitId || (parent.has(row.visitId) && parent.get(row.visitId) === row.orderId)),
          'La visite et le bon ne correspondent pas.')
      }
    }
    const checkOnce=!pointers && host.document && host.CDQOneQualification?.team===true
    const checked=checkOnce?new Map():null
    function file(a){
      if(!object(a)||typeof a.name!=='string'||!['image/jpeg','application/pdf'].includes(a.type))return false
      if(pointers===true && pointer(a.data))return true
      if(!(checkOnce && checkedFiles.get(a.data)===a.type) && !encoded(a.data,a.type))return false
      checked?.set(a.data,a.type)
      return true
    }
    for (const a of d.attachments) valid(file(a),'La pièce jointe doit être intégrée à la sauvegarde.')
    const codes=new Map()
    for(const a of d.attachments)if(a.scaleId!==undefined){
      const o=byOrder.get(a.orderId)
      valid(o?.kind==='calibration' && a.type==='application/pdf' && parent.get(a.visitId)===o.id &&
        typeof a.scaleId==='string' && a.scaleId===a.scaleId.trim().toUpperCase() &&
        /^[^\/\\<>\x00-\x1f]{1,60}$/u.test(a.scaleId) && a.include===true,'Rapport de balance invalide.')
      if(!codes.has(o.id))codes.set(o.id,new Set())
      const set=codes.get(o.id)
      valid(!set.has(a.scaleId)&&set.size<o.scaleCount,'Cette balance est déjà enregistrée ou le nombre prévu est atteint.')
      set.add(a.scaleId)
    }
    const clientsInfo = new Set()
    const only = (value,names) => object(value) && Object.keys(value).every(k=>names.split(' ').includes(k))
    const label = (v,max) => typeof v==='string' && v.trim()!=='' && v.length<=max && !/[\u0000-\u001f\u007f]/u.test(v)
    const stamp = x => typeof x==='string' && x.length===24 && Number.isFinite(Date.parse(x)) && new Date(x).toISOString()===x
    valid(d.siteInstructions===undefined || Array.isArray(d.siteInstructions))
    if(d.officeOrigin!==undefined){
      const a=d.officeOrigin
      valid(only(a,'id address')&&id(a.id)&&typeof a.address==='string'&&a.address.length>0&&
        a.address.length<=450&&a.address===a.address.trim()&&!/[\p{Cc}\p{Cf}]/u.test(a.address),
        'Vérifie l’adresse de départ du bureau.')
    }
    if(d.roadArchive!==undefined)valid(Array.isArray(d.roadArchive)&&new Set(d.roadArchive).size===d.roadArchive.length&&
      d.roadArchive.every(v=>ids.visits.has(v)),'Historique des trajets invalide.')
    // Les anciennes applications rejettent toute clé inconnue sur la fiche du site.
    if(d.billingAddresses!==undefined){
      valid(Array.isArray(d.billingAddresses))
      const billed=new Set()
      for(const row of d.billingAddresses){
        valid(only(row,'id address')&&ids.clients.has(row.id)&&!billed.has(row.id)&&
          label(row.address,320)&&row.address===row.address.trim(),'Adresse de facturation invalide.')
        billed.add(row.id)
      }
    }
    for(const info of d.siteInstructions||[]){
      valid(only(info,'id access safety hours dock ppe sectors poRequired site contact phone email address') &&
        ids.clients.has(info.id) && !clientsInfo.has(info.id) &&
        Object.keys(info).every(k=>k==='poRequired'?typeof info[k]==='boolean':
          typeof info[k]==='string' && info[k].length<=2000),'Consignes de site invalides.')
      clientsInfo.add(info.id)
    }
    const requests=new Set(), imagesByActor=new Map()
    const requestImage=f=>file(f)&&only(f,'id orderId visitId name type data created include size')&&
      f.type==='image/jpeg'&&id(f.id)&&f.name.length<=145&&f.orderId===''&&f.visitId===''&&
      f.include===false&&stamp(f.created)&&integer(f.size)&&f.size>0&&f.size<=2*1024*1024
    valid(d.equipmentRequests===undefined||Array.isArray(d.equipmentRequests))
    for(const r of d.equipmentRequests||[]){
      valid(only(r,'id clientId by qty spec date at response file photos kind prospect')&&id(r.id)&&!requests.has(r.id)&&
        (r.kind===undefined||['scale','installation','repair','calibration','parts','service','other'].includes(r.kind))&&
        (ids.clients.has(r.clientId)?r.prospect===undefined:r.clientId===''&&only(r.prospect,'name site address')&&
          label(r.prospect.name,180)&&['site','address'].every(k=>typeof r.prospect[k]==='string'&&r.prospect[k].length<=180))&&
        ids.users.has(r.by)&&integer(r.qty)&&r.qty>0&&r.qty<=9999&&day(r.date)&&stamp(r.at)&&
        only(r.spec,'contact email phone type usage load dimensions capacity division environment legal options wanted notes')&&
        Object.values(r.spec).every(x=>typeof x==='string'&&x.length<=500)&&
        (r.response===undefined||typeof r.response==='string'&&r.response.length<=1000)&&
        (r.file===undefined||requestImage(r.file))&&
        (r.photos===undefined||Array.isArray(r.photos)&&r.photos.length>0&&r.photos.every(requestImage)),
        'Demande de soumission invalide.')
      requests.add(r.id)
      const images=r.photos||[],seen=new Set(),names=new Set()
      let total=imagesByActor.get(r.by)||0
      for(const f of r.file?[r.file,...images]:images){
        valid(!seen.has(f.data)&&!names.has(f.id),'Cette photo figure déjà dans la demande.')
        seen.add(f.data);names.add(f.id)
        total+=f.size
      }
      valid(total<=3*1024*1024,'Photos de demandes trop volumineuses. Limite de 3 Mo par auteur.')
      imagesByActor.set(r.by,total)
    }
    const offers=new Set(), offerPairs=new Set(),finals=new Set(),numbers=new Set()
    const offerRate=v=>typeof v==='string' && (v==='' || v.length<=12 && /^\d+([.,]\d{1,3})?$/.test(v) && Number(v.replace(',','.'))<=100)
    valid(d.equipmentOffers===undefined||Array.isArray(d.equipmentOffers))
    for(const r of d.equipmentOffers||[]){
      const pair=JSON.stringify([r?.by,r?.requestId])
      valid(only(r,'id requestId clientId by at revision fields products tps tvq recipient status issuedOn document') &&
        (r.status===undefined||['draft','final'].includes(r.status)) &&
        (r.status==='final'||r.document===undefined&&r.issuedOn===undefined) &&
        id(r.id)&&!offers.has(r.id)&&!offerPairs.has(pair)&&stamp(r.at)&&integer(r.revision)&&r.revision>0&&
        d.users.some(u=>u.id===r.by&&u.role==='bureau')&&
        (d.equipmentRequests||[]).some(a=>a.id===r.requestId&&a.clientId===r.clientId)&&
        Array.isArray(r.fields)&&r.fields.length===10&&r.fields.every(s=>typeof s==='string'&&s.length<=180)&&
        typeof r.products==='string'&&r.products.length<=3000&&offerRate(r.tps)&&offerRate(r.tvq)&&
        (r.recipient===''||label(r.recipient,254)&&/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/u.test(r.recipient)),
        'Vérifie la demande, les taxes et le courriel du brouillon de soumission.')
      if(r.status==='final'){
        const key=r.fields[0].normalize('NFKC').trim().replace(/\s+/g,' ').toUpperCase()
        const ok=r.products.split(/\r?\n/).map(x=>x.split('|').map(v=>v.trim()))
        valid(label(r.fields[0],180)&&day(r.issuedOn)&&day(r.fields[1])&&r.fields[1]>=r.issuedOn&&
          !numbers.has(key)&&!finals.has(r.requestId),'Numéro déjà utilisé, demande déjà finalisée ou validité incorrecte.')
        valid(only(r.document,'name site address representant')&&label(r.document.name,500)&&label(r.document.representant,500)&&
          ['site','address'].every(k=>typeof r.document[k]==='string'&&r.document[k].length<=500)&&
          r.tps&&r.tvq&&ok.length<=60&&ok.every(x=>x.length===3&&label(x[0],190)&&
            x.slice(1).every(n=>/^\d+([.,]\d{1,3})?$/.test(n))&&Number(x[1].replace(',','.'))>0&&
            Number(x[1].replace(',','.'))<=99999&&Number(x[2].replace(',','.'))<=999999)&&
          ok.some(x=>Number(x[1].replace(',','.'))*Number(x[2].replace(',','.'))>=0.005),'Vérifie les lignes et les taux de la soumission.')
        numbers.add(key);finals.add(r.requestId)
      }
      offers.add(r.id);offerPairs.add(pair)
    }
    const partRequests=new Set(), partImagesByActor=new Map()
    valid(d.partRequests===undefined||Array.isArray(d.partRequests))
    for(const r of d.partRequests||[]){
      const o=byOrder.get(r?.orderId), ident=r?.identification, f=r?.file
      valid(only(r,'id orderId visitId clientId by at description scale qty file identification')&&
        id(r.id)&&!partRequests.has(r.id)&&o&&o.status!=='cancelled'&&parent.get(r.visitId)===o.id&&
        r.clientId===o.clientId&&ids.users.has(r.by)&&stamp(r.at)&&
        typeof r.description==='string'&&r.description.length<=1500&&(r.description.trim()||f)&&
        typeof r.scale==='string'&&r.scale.length<=160&&integer(r.qty)&&r.qty>0&&r.qty<=9999&&
        (f===undefined||file(f)&&only(f,'id orderId visitId name type data created include size')&&
          f.type==='image/jpeg'&&id(f.id)&&f.name.length<=145&&f.orderId===''&&f.visitId===''&&
          f.include===false&&stamp(f.created)&&integer(f.size)&&f.size>0&&f.size<=2*1024*1024)&&
        (ident===undefined||only(ident,'by at reference name')&&stamp(ident.at)&&
          d.users.some(u=>u.id===ident.by&&u.role==='bureau')&&label(ident.reference,100)&&label(ident.name,160)),
        'Vérifie la pièce et son rattachement à la visite.')
      if(f){
        const total=(partImagesByActor.get(r.by)||0)+f.size
        valid(total<=3*1024*1024,'Les photos de pièces à identifier dépassent 3 Mo. Conserve une description.')
        partImagesByActor.set(r.by,total)
      }
      partRequests.add(r.id)
    }
    const requestClients=new Map((d.equipmentRequests||[]).map(r=>[r.id,r.clientId]))
    const linkedRequests=new Set()
    for(const o of d.opportunities||[])if(o.requestIds!==undefined){
      valid(Array.isArray(o.requestIds),'Liste de demandes de soumission invalide.')
      for(const ref of o.requestIds){
        valid(id(ref)&&requestClients.get(ref)===o.clientId&&!linkedRequests.has(ref),
          'La demande doit appartenir à ce client et à une seule opportunité.')
        linkedRequests.add(ref)
      }
    }
    const serials = new Set(), reports = new Set()
    function inspectDelivery(manifest,v){
      valid(only(manifest,'reference items receipts') && label(manifest.reference,120) &&
        Array.isArray(manifest.items) && manifest.items.length>0 && manifest.items.length<=100 &&
        Array.isArray(manifest.receipts) && manifest.receipts.length<=500,'Bordereau de livraison invalide.')
      const due = new Map()
      for(const item of manifest.items) {
        valid(only(item,'name qty') && label(item.name,160) && !due.has(item.name) &&
          integer(item.qty) && item.qty>0 && item.qty<=999999,'Pièce à livrer invalide.')
        due.set(item.name,item.qty)
      }
      const receiptIds=new Set()
      for(const r of manifest.receipts) {
        valid(only(r,'id at by recipient reason proof loaded delivered') && id(r.id) && !receiptIds.has(r.id) &&
          stamp(r.at) && ids.users.has(r.by) && typeof r.proof==='string' && r.proof.length<=160 &&
          (!r.proof || d.attachments.some(a=>a.id===r.proof && a.type==='image/jpeg' && a.visitId===v.id)) &&
          [r.loaded,r.delivered].every(a=>Array.isArray(a)&&a.length===manifest.items.length&&a.every(integer)) &&
          typeof r.recipient==='string' && r.recipient.length<=160 && typeof r.reason==='string' && r.reason.length<=500 &&
          [...due.values()].some(q=>q>0),'Reçu de livraison invalide.')
        receiptIds.add(r.id)
        manifest.items.forEach(({name},i)=>{
          valid(r.delivered[i]<=r.loaded[i] && r.loaded[i]<=due.get(name),'Vérifie le solde à livrer.')
          due.set(name,due.get(name)-r.delivered[i])
        })
        valid((!r.delivered.some(Boolean)||r.recipient.trim()) &&
          (![...due.values()].some(Boolean)||r.reason.trim()),'Destinataire ou motif manquant.')
      }
    }
    for(const v of d.visits){
      const o=byOrder.get(v.orderId)
      if(v.delivery!==undefined)inspectDelivery(v.delivery,v)
      // CDQ_SERIALS_BEGIN
      if(v.deliverySerials!==undefined){
        valid(v.delivery&&Array.isArray(v.deliverySerials)&&v.deliverySerials.length>0&&
          v.deliverySerials.length<=5000,'Registre de séries invalide.')
        const receipts=new Map(v.delivery.receipts.map(r=>[r.id,r])),pairs=new Set(),seen=new Set()
        for(const line of v.deliverySerials){
          valid(only(line,'receipt item values')&&id(line.receipt)&&integer(line.item)&&
            Array.isArray(line.values)&&line.values.length>0&&line.values.length<=100&&
            receipts.get(line.receipt)?.delivered[line.item]===line.values.length,'Vérifie les séries des articles remis.')
          const key=line.receipt+'|'+line.item
          valid(!pairs.has(key),'Séries déjà saisies pour cette remise.')
          pairs.add(key)
          for(const value of line.values){
            valid(label(value,80)&&value.trim()===value&&!/[,;\r\n]/.test(value),'Numéro de série invalide.')
            const serial=value.normalize('NFC').toUpperCase()
            valid(!seen.has(serial),'Numéro de série déjà remis à cette visite.')
            seen.add(serial)
          }
        }
      }
      // CDQ_SERIALS_END
      if(v.preparations!==undefined){
        valid(Array.isArray(v.preparations) && new Set(v.preparations.map(a=>a.by)).size===v.preparations.length)
        for(const a of v.preparations)valid(only(a,'by at tasks key') && ids.users.has(a.by) && stamp(a.at) &&
          Array.isArray(a.tasks) && new Set(a.tasks).size===a.tasks.length &&
          a.tasks.every(t=>['weights','tools','parts','documents','access'].includes(t)) &&
          typeof a.key==='string' && /^[a-f0-9]{64}$/.test(a.key),'Vérification du quart invalide.')
      }
      valid(v.calibrations===undefined || (o.kind==='calibration' && Array.isArray(v.calibrations)),'Mauvais type de mandat.')
      for(const a of v.calibrations||[]){
        valid(only(a,'reportId scaleId serial conformity revision date by at clientId') &&
          id(a.reportId) && a.clientId===o.clientId && label(a.scaleId,160) &&
          a.scaleId===a.scaleId.trim().normalize('NFC').toUpperCase() && (!a.serial||label(a.serial,160)) &&
          typeof a.serial==='string' && a.serial===a.serial.trim().normalize('NFC').toUpperCase() &&
          integer(a.revision) && a.revision>0 && a.date===v.date && ids.users.has(a.by) && stamp(a.at) &&
          ['conforming','nonconforming'].includes(a.conformity),'Reçu d’étalonnage incomplet.')
        if(!codes.has(o.id))codes.set(o.id,new Set())
        const set=codes.get(o.id), serial=JSON.stringify([o.id,a.serial])
        valid(!set.has(a.scaleId) && !reports.has(a.reportId) && (!a.serial || !serials.has(serial)),
          'La balance ou le rapport est déjà compté. Vérifie le rapprochement.')
        set.add(a.scaleId); reports.add(a.reportId)
        if(a.serial)serials.add(serial)
      }
    }
    // Les reports expliquent une absence. Aucun reçu ou supplément
    // ne doit en découler, même si la visite est signée.
    const postponed=new Map()
    for(const v of d.visits){
      const o=byOrder.get(v.orderId),rows=v.work?.deferred
      if(rows===undefined)continue
      valid(o.kind==='calibration'&&Array.isArray(rows)&&rows.length<=o.scaleCount,'Reports invalides.')
      if(!postponed.has(o.id))postponed.set(o.id,new Set())
      const set=postponed.get(o.id)
      for(const r of rows){
        valid(only(r,'scaleId reason by at')&&label(r.scaleId,160)&&r.scaleId===r.scaleId.trim().normalize('NFC').toUpperCase()&&
          label(r.reason,360)&&r.reason.trim()&&ids.users.has(r.by)&&stamp(r.at)&&!set.has(r.scaleId)&&
          !codes.get(o.id)?.has(r.scaleId)&&!serials.has(JSON.stringify([o.id,r.scaleId])),'Report en double ou incomplet.')
        set.add(r.scaleId)
      }
      valid(!set.size||set.size+(codes.get(o.id)?.size||0)<=o.scaleCount,'Le décompte dépasse le mandat. Vérifie les reports.')
    }
    for(const o of d.orders) {
      if(o.status==='cancelled'){
        const r=o.cancellation
        valid(only(r,'by at reason') && d.users.some(u=>u.id===r.by&&u.role==='bureau') && stamp(r.at) && label(r.reason,300) &&
          !d.visits.some(v=>v.orderId===o.id && (v.work||v.delivery||v.preparations?.length||v.calibrations?.length||
            v.startedAt||v.completedAt||v.done||v.signed)) &&
          !['hours','trips','attachments','lines','billingLines','quotes','reports','invoices','daySheets','expenses','feedback','stock','opportunities']
             .some(k=>(d[k]||[]).some(r=>r.orderId===o.id)) && !d.orders.some(row=>row.sourceOrderId===o.id),
          'Le bon est lié à une intervention ou à une autre opération.')
      }else{
        valid(o.cancellation===undefined)
        if(o.kind==='calibration' && o.status!=='open')
          valid((codes.get(o.id)?.size||0)+(postponed.get(o.id)?.size||0)>=o.scaleCount,'Des balances restent à confirmer.')
      }
    }
    valid(d.signedMail===undefined||Array.isArray(d.signedMail))
    const drafts=new Set()
    for(const r of d.signedMail||[]){
      const ref=d.reports.find(a=>a.id===r.reportId&&a.orderId===r.orderId&&a.status==='signed')
      valid(only(r,'id by at reportId orderId to message') && id(r.id) && !drafts.has(r.id) && stamp(r.at) &&
        ids.users.has(r.by) && ref && (ref.userId===r.by||d.users.some(u=>u.id===r.by&&u.role==='bureau')) &&
        label(r.to,254) && /^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/u.test(r.to) &&
        typeof r.message==='string' && r.message.trim() && r.message.length<=2000,
        'Le brouillon doit désigner le bon signé et une seule adresse.')
      drafts.add(r.id)
    }
    const contracts=new Set(), supplements=new Set()
    for(const line of d.lines)
      valid((byOrder.get(line.orderId)?.kind!=='calibration'||line.version==='visite-v1') && line.ref!=='CDQ-CAL-FLAT',
        'Toute réparation exige un appel de service distinct.')
    for(const l of d.billingLines||[]){
      const o=byOrder.get(l.orderId)
      if(l.ref==='CDQ-CAL-EXTRA'){
        const contract=d.billingLines.find(x=>x.orderId===l.orderId&&x.ref==='CDQ-CAL-FLAT')
        valid(o?.kind==='calibration' && contract && !supplements.has(o.id) &&
          l.clientId===o.clientId && l.visitId===contract.visitId && l.unit==='chaque' && l.version==='excess' &&
          l.qty===(codes.get(o.id)?.size||0)-contract.included && l.qty>0 && l.price===contract.extraPrice,
          'Le supplément ne correspond pas à l’entente et au décompte.')
        supplements.add(o.id)
      }else if(o?.kind==='calibration' || l.ref==='CDQ-CAL-FLAT'){
        valid(o?.kind==='calibration' && l.ref==='CDQ-CAL-FLAT' && !contracts.has(o.id) &&
          o.clientId===l.clientId && parent.get(l.visitId)===o.id && l.qty===1 && l.unit==='chaque' &&
          (l.included===undefined || (integer(l.included)&&l.included<=999999)) &&
          (l.extraPrice==null || (Number.isFinite(l.extraPrice)&&l.extraPrice>=0 && l.extraPrice<=999999 &&
            Math.abs(l.extraPrice*100-Math.round(l.extraPrice*100))<1e-7)) &&
          l.price>0 && l.price<=999999 && Math.abs(l.price*100-Math.round(l.price*100))<1e-7,
          'Un seul forfait du bureau est permis par étalonnage.')
        contracts.add(o.id)
      }
    }
    for (const key of ['expenses','feedback']) {
      for (const x of d[key] || []) {
        valid(ids.users.has(x.userId) && (!x.orderId || ids.orders.has(x.orderId)) &&
          (!x.file || file(x.file)) && typeof x.response === 'string')
        if (key === 'expenses') valid(day(x.date) && integer(x.cents) && x.cents > 0 &&
          ['pending','approved','returned'].includes(x.status) &&
          typeof x.vendor==='string' && typeof x.category==='string','Dépense incomplète.')
        else valid(['pending','closed'].includes(x.status) && typeof x.subject==='string' &&
          typeof x.message==='string','Message incomplet.')
      }
    }
    // Un seul bon interne permanent par titulaire, sans lien client ni trajet.
    for (const rows of [d.hours,d.trips]) for (const h of rows) {
      const internal=rows===d.hours && h.kind==='internal' && h.visitId==='' && h.orderId==='' &&
        h.internalOrderId==='interne-'+h.userId && !('tripId' in h) && !('estimate' in h) &&
        typeof h.note==='string' && h.note.trim() && h.note.length<=240 && h.minutes>0 &&
        typeof h.pauseStart==='string' && typeof h.pauseEnd==='string' &&
        ((!h.pauseStart&&!h.pauseEnd)||(clock(h.pauseStart)&&clock(h.pauseEnd)))
      valid((internal || (parent.has(h.visitId) && !('internalOrderId' in h))) &&
        day(h.date) && clock(h.start) && clock(h.end) &&
        integer(h.minutes),'Plage de travail invalide.')
    }
    for (const h of d.hours) valid(ids.users.has(h.userId) && (!h.tripId || ids.trips.has(h.tripId)))
    for (const t of d.trips) valid(Array.isArray(t.userIds) && t.userIds.every(u=>ids.users.has(u)) &&
      (!t.vehicleId || ids.vehicles.has(t.vehicleId)) && Number.isFinite(t.km) && t.km >= 0)
    const priced = l => object(l) && id(l.id) && id(l.ref) && ids.orders.has(l.orderId) &&
      Number.isFinite(l.price) && l.price >= 0 && Number.isFinite(l.qty) && l.qty > 0
    for (const l of d.lines.concat(d.billingLines||[])) valid(priced(l),'Ligne de facturation invalide.')
    for (const q of d.quotes) valid(Array.isArray(q.lines) &&
      q.lines.every(l=>priced(l) && l.orderId === q.orderId))
    for (const i of d.invoices) {
      valid(Array.isArray(i.lines) && Array.isArray(i.payments) && integer(i.cents) &&
        i.lines.every(l=>object(l) && id(l.id) && integer(l.amount) && Number.isFinite(l.qty) && l.qty>0) &&
        i.lines.reduce((n,l)=>n+l.amount,0)===i.cents && integer(i.received) && i.received<=i.cents &&
        i.payments.every(p=>object(p) && id(p.id) && integer(p.amount) && typeof p.reference==='string') &&
        i.payments.reduce((n,p)=>n+p.amount,0)===i.received,'Préparation de facture incomplète.')
    }
    for (const s of d.stock||[]) valid(id(s.ref) && Number.isFinite(s.qty) && s.qty>0)
    for (const t of d.tariffs||[]) valid(id(t.ref) && Number.isFinite(t.price) && t.price>=0 && day(t.from))
    for (const r of d.reports) {
      valid(Array.isArray(r.visitIds) && r.visitIds.length &&
        r.visitIds.every(v=>parent.get(v) === r.orderId) &&
        Array.isArray(r.snapshot?.days) && Array.isArray(r.snapshot.previouslySigned) &&
        r.snapshot.days.every(v=>object(v) && r.visitIds.includes(v.id) &&
          ['time','trips','items','docs'].every(k=>Array.isArray(v[k]) && v[k].every(object))),
        'Rapport de service incomplet.')
      valid(['signed','absent','refused'].includes(r.status) &&
        encoded(r.techSig,'image/png') &&
        (r.status !== 'signed' ? !r.clientSig : encoded(r.clientSig,'image/png')),
        'Signature de rapport incomplète.')
    }
    if(checked)checkedFiles=checked
    return d
  }

  async function checksum(data) {
    if (!host.crypto?.subtle) reject('La vérification de la sauvegarde exige un contexte sécurisé.',503)
    const hash = await host.crypto.subtle.digest('SHA-256',encoder.encode(data))
    return Array.from(new Uint8Array(hash), n=>n.toString(16).padStart(2,'0')).join('')
  }

  // V1 reste lisible. V2 conserve un seul fichier JSON, mais isole les pièces
  // pour ne jamais devoir décoder tous les PDF et toutes les photos à la fois.
  const BLOCK = 512 * 1024
  const MAX_ARCHIVE = 128 * 1024 * 1024
  const V2 = '{"kind":"cdq-one-qualification-2","sha256":"'
  const sizeTag = '","bytes":"'
  const header = (digest,size) => V2+digest+sizeTag+String(size).padStart(8,'0')+'","manifest":'
  const headerSize = header('0'.repeat(64),0).length
  const middle = ',"blocks":['
  const damaged = 'Sauvegarde altérée ou incomplète. Le dossier actuel est conservé.'
  const tooLarge = () => reject('Sauvegarde trop volumineuse pour cet appareil. La copie locale est conservée.',413)

  // Conserver l'ordre des pièces, y compris dans les dépenses et les suggestions.
  // Les URL de données validées sont ASCII, donc longueur et taille coïncident.
  function inventory(value) {
    let bytes=0, count=0
    const data=[]
    const index=remap(value,f=>{
      const first=count
      data.push(f.data)
      bytes+=f.data.length
      count+=Math.ceil(f.data.length/BLOCK)
      return {...f,data:{first,length:f.data.length}}
    })
    const json=JSON.stringify(index)
    const indexBytes=encoder.encode(json).length
    return {json,indexBytes,bytes,count,data}
  }
  function localFits(value) {
    const {bytes,indexBytes,count}=inventory(value)
    // Conserver de l'espace pour les empreintes, les délimiteurs et l'en-tête.
    return count<=10000 && indexBytes<=12*1024*1024 && bytes+indexBytes+count*96+512<=MAX_ARCHIVE
  }
  async function pack(value) {
    validate(value)
    const {json,indexBytes,bytes,count,data}=inventory(value)
    const date=new Date().toISOString()
    if(indexBytes+bytes+256<=LIMIT){
      const full=JSON.stringify(value)
      const head=JSON.stringify({kind:KIND,date,sha256:await checksum(full)})
      return new Blob([head.slice(0,-1),',"value":',full,'}'], {type:'application/json'})
    }
    if(indexBytes>LIMIT || bytes+indexBytes>MAX_ARCHIVE || count>10000)tooLarge()
    const parts=[],segments=[]
    for(const file of data){
      for(let pos=0;pos<file.length;pos+=BLOCK){
        const block=file.slice(pos,pos+BLOCK)
        parts.push(await checksum(block))
        // Le contenu a déjà été limité à l'alphabet d'une URL de données.
        segments.push(segments.length?',"' : '"',block,'"')
      }
    }
    const manifest=JSON.stringify({date,parts}).slice(0,-1)+',"value":'+json+'}'
    const size=encoder.encode(manifest).length
    if(size>LIMIT)tooLarge()
    const blob=new Blob([header(await checksum(manifest),size),manifest,middle,...segments,']}'],{type:'application/json'})
    if(blob.size>MAX_ARCHIVE)tooLarge()
    return blob
  }

  async function unpackBlocks(blob,head) {
    let offset=headerSize
    async function take(length){
      valid(integer(length) && offset+length<=blob.size,damaged)
      const chunk=await blob.slice(offset,offset+length).text()
      offset+=length
      valid(encoder.encode(chunk).length===length,damaged)
      return chunk
    }
    const digest=head.slice(V2.length,V2.length+64)
    const start=V2.length+64+sizeTag.length
    const size=Number(head.slice(start,start+8))
    valid(integer(size)&&size>0&&size<=LIMIT&&head===header(digest,size),damaged)
    const raw=await take(size)
    valid(await checksum(raw)===digest && await take(middle.length)===middle,damaged)
    const {date,parts,value}=JSON.parse(raw)
    valid(typeof date==='string' && object(value) && Array.isArray(parts) && parts.length<=10000,damaged)
    let i=0
    for(const f of documents(value)){
      valid(f.data?.first===i&&integer(f.data.length)&&f.data.length>0&&f.data.length<=MAX_ARCHIVE,damaged)
      const blocks=[]
      for(let left=f.data.length;left>0;left-=BLOCK){
        const n=Math.min(BLOCK,left)
        valid(i<parts.length,damaged)
        const field=await take(n+(i?3:2))
        const block=field.slice(i?2:1,-1)
        valid(field.startsWith(i?',"' : '"')&&field.endsWith('"')&&block.length===n&&
          await checksum(block)===parts[i],damaged)
        blocks.push(block)
        i++
      }
      f.data=blocks.join('')
    }
    valid(i===parts.length && await take(2)===']}' && offset===blob.size,damaged)
    return validate(value)
  }

  async function open(file) {
    const blob=typeof file==='string'?new Blob([file]):file
    valid(integer(blob?.size) && blob.size>0)
    if(blob.size>MAX_ARCHIVE || (blob.size>LIMIT && typeof blob.slice!=='function'))tooLarge()
    let archive
    try {
      if(blob.size>=headerSize&&typeof blob.slice==='function'){
        const head=await blob.slice(0,headerSize).text()
        if(head.startsWith(V2))return await unpackBlocks(blob,head)
      }
      if(blob.size>LIMIT)tooLarge()
      archive=JSON.parse(await blob.text())
    } catch(e) {
      if(e?.code==='ONE_413'||e?.code==='ONE_503'||e?.code==='ONE_422')throw e
      reject(damaged)
    }
    valid(archive?.kind === KIND && object(archive.value), 'Cette sauvegarde ne provient pas de CDQ One en essai.')
    const value = validate(archive.value)
    valid(archive.sha256 === await checksum(JSON.stringify(value)), damaged)
    return value
  }

  function enabled() {
    const bridge = host.CDQOneQualification
    return host.location?.protocol === 'https:' && bridge?.stage === 'qualification' &&
      typeof bridge.authorize === 'function'
  }

  const messages = {
    401:'La session d’essai a expiré.',
    403:'Cette session ne permet pas cette opération.',
    409:'Une autre version existe. La copie locale a été conservée.',
    413:'Échange supérieur à 8 Mio. Conservez une sauvegarde locale.',
    422:'Le serveur a refusé le format du dossier.',
    426:'La synchronisation des heures requiert une version compatible. Les données locales sont conservées.'
  }

  // Une capacité est propre à la session, au rôle et à l'espace.
  // Garder les droits déjà confirmés pendant leur durée de validité, même hors ligne.
  let hourIdentity
  const allowedHourFeature=(s,key)=>!!s&&!!hourIdentity&&hourIdentity[key]===true&&
    hourIdentity.actor===s.actor&&hourIdentity.role===s.role&&hourIdentity.space===s.space&&hourIdentity.until>Date.now()
  const roadOriginAllowed=s=>s?.role==='bureau'&&allowedHourFeature(s,'roadOrigin')
  const officeSignaturesAllowed=s=>s?.role==='bureau'&&allowedHourFeature(s,'officeSignatures')
  const deliveryLinksAllowed=s=>allowedHourFeature(s,'deliveryLinks')
  const internalAllowed=s=>allowedHourFeature(s,'internalTime')
  const hourChangesAllowed=s=>allowedHourFeature(s,'hourChanges')
  const clientInvoicesAllowed=s=>s?.role==='bureau'&&allowedHourFeature(s,'clientInvoices')
  const orderRequestsAllowed=s=>allowedHourFeature(s,'orderRequests')
  const requestVisitsAllowed=s=>allowedHourFeature(s,'requestVisits')
  const requestPhotosAllowed=s=>s?.role==='terrain'&&allowedHourFeature(s,'requestPhotos')
  const serviceMessages={
    roadOrigin:'Le changement du départ et des adresses nécessite un service compatible pour ce bureau.',
    officeSignatures:'Le suivi des signatures exige un service compatible pour ce bureau.',
    deliveryLinks:'La liaison des reçus de livraison requiert un service compatible.',
    requestVisits:'Le service de rattachement des demandes aux visites est indisponible pour cette équipe.',
    requestPhotos:'Le service de photos complémentaires est indisponible pour cette équipe. Garde la sélection et réessaie après reconnexion.',
    clientInvoices:'Le service de facturation client n’est pas disponible pour ce bureau.',
    orderRequests:'La liaison entre demandes et bons de travail est indisponible pour cette équipe.',
    hourChanges:'Le service de correction après signature n’est pas disponible pour cette équipe.',
    internalTime:'Le service du bon interne n’est pas disponible pour cette équipe.',
    charges3065:'Le service de tarification des bons n’est pas disponible pour cette équipe.'
  }
  const serviceMessage=key=>Object.hasOwn(serviceMessages,key)?serviceMessages[key]:''
  // La file transporte le dossier entier. Un ancien avis déjà confirmé,
  // y compris son changement de lecture, ne constitue pas une rectification.
  function requiredServices(value,original){
    const changed=(table,keep,select=row=>row)=>{
      const before=new Map((original?.[table]||[]).filter(keep).map(row=>[row.id,row]))
      for(const row of value[table]||[])if(keep(row)){
        if(!before.has(row.id)||JSON.stringify(select(row))!==JSON.stringify(select(before.get(row.id))))return true
        before.delete(row.id)
      }
      return before.size>0
    }
    const all=()=>true
    return {
      roadOrigin:JSON.stringify(value.officeOrigin)!==JSON.stringify(original?.officeOrigin)||
        JSON.stringify(value.roadArchive||[])!==JSON.stringify(original?.roadArchive||[])||
        changed('billingAddresses',all),
      officeSignatures:changed('orders',o=>o.signatureLog,o=>o.signatureLog),
      deliveryLinks:changed('visits',v=>v.deliverySerials,v=>v.deliverySerials)||changed('invoices',i=>i.deliveryLinks,i=>i.deliveryLinks),
      clientInvoices:changed('invoices',i=>i.issued,i=>i.issued),
      requestVisits:changed('notices',n=>n.page==='quotes'&&n.params?.equipment&&n.params.visit,n=>n.params),
      requestPhotos:changed('equipmentRequests',r=>r.photos,r=>r.photos.map(f=>f.id)),
      orderRequests:changed('notices',n=>n.page==='quotes'&&n.params?.equipment&&n.params.order,n=>n.params),
      hourChanges:changed('notices',n=>n.params?.change,n=>n.params.change),
      internalTime:changed('hours',h=>h.internalOrderId),
      charges3065:changed('lines',l=>l.version==='visite-v1')||changed('billingLines',all)||changed('invoices',all)||
        changed('orders',o=>o.noBill,o=>o.noBill)
    }
  }
  function checkSession(auth,expected,needs){
    if(expected&&(expected.actor!==auth.actor||expected.space!==auth.space||(expected.role&&expected.role!==auth.role)))
      reject('La session a changé. Aucun transfert effectué.',403)
    if(!needs)return
    for(const key of ['hourChanges','internalTime','orderRequests','requestVisits','requestPhotos','deliveryLinks','roadOrigin','officeSignatures','clientInvoices','charges3065'])if(needs[key]){
      const granted=key==='charges3065'?(auth.references||[]).some(p=>{
        const rate=auth.charges3065?.[p.id]
        return p.unit&&(auth.role==='terrain'?rate===true:auth.role==='bureau'&&Number.isFinite(rate)&&rate>0&&
          Number.isSafeInteger(Math.round(rate*1000))&&Math.abs(rate*1000-Math.round(rate*1000))<1e-6)
      }):auth[key]===true
      if(!granted||!(auth.expiresAt>Date.now()))
        throw Object.assign(Error(serviceMessage(key)),{status:426,code:'ONE_SERVICE_UNAVAILABLE',feature:key})
    }
  }
  let previewIdentity
  function previewAllowed(scope){
    return !!scope&&!!previewIdentity&&previewIdentity.actor===scope.actor&&
      previewIdentity.role===scope.role&&previewIdentity.space===scope.space&&previewIdentity.until>Date.now()
  }
  const previewRemaining=scope=>previewAllowed(scope)?previewIdentity.until-Date.now():0
  async function verifySigned(scope,rev,r,draft,cc) {
    valid(previewAllowed(scope)&&integer(rev)&&rev>0&&r.status==='signed'&&
      draft?.reportId===r.id&&draft.by===scope.actor)
    const path='/cdq-one/qualification/team?signed-'
    const original=await checksum(JSON.stringify([r.id,r.orderId,r.number,r.name,r.clientSig,r.clientAt,
      r.tech,r.techSig,r.techAt,r.comment,r.reason,r.snapshot]))
    const version=await checksum(JSON.stringify([draft.id,draft.at,draft.to,draft.message,cc]))
    const read=async (name,fields={})=>{
      const data=await request(JSON.stringify({report:r.id,rev,...fields}),scope,path+name)
      valid(data.role===scope.role&&data.rev===rev&&data.report===r.id&&data.privatePreview===true&&
        data.fingerprint===original&&typeof data.proof==='string'&&/^[a-f0-9]{64}$/.test(data.proof))
      return data
    }
    const metadata=await read('preview')
    valid(metadata.draft===version&&integer(metadata.published)&&typeof metadata.subject==='string'&&
      typeof metadata.qr==='string'&&metadata.qr.length<=100000&&/^data:image\/gif;base64,[A-Za-z0-9+/]+={0,2}$/.test(metadata.qr))
    const copy=await read('copy',{proof:metadata.proof})
    valid(copy.proof===metadata.proof&&previewAllowed(scope))
    return {qr:metadata.qr,published:metadata.published,subject:metadata.subject}
  }
  async function authorization() {
    if (!enabled()) reject('La synchronisation de qualification est désactivée.',503)
    const auth = await host.CDQOneQualification.authorize()
    if (!id(auth?.actor) || !id(auth?.space) || !/^[\w-]{40,128}$/.test(auth?.token || ''))
      reject(messages[401],401)
    previewIdentity=auth.signedPreview===true?
      {actor:auth.actor,space:auth.space,role:auth.role,until:auth.expiresAt}:null
    hourIdentity={actor:auth.actor,space:auth.space,role:auth.role,until:auth.expiresAt,
      roadOrigin:auth.role==='bureau'&&auth.roadOrigin===true,clientInvoices:auth.role==='bureau'&&auth.clientInvoices===true,orderRequests:auth.orderRequests===true,deliveryLinks:auth.deliveryLinks===true,officeSignatures:auth.role==='bureau'&&auth.officeSignatures===true,requestPhotos:auth.requestPhotos===true,requestVisits:auth.requestVisits===true,internalTime:auth.internalTime===true,hourChanges:auth.hourChanges===true}
    host.cdqOneReferences3028?.(auth)
    return auth
  }

  async function scope() {
    const {actor,space} = await authorization()
    return {actor,space}
  }

  async function request(body,expected,path=endpoint,needs) {
    const auth = await authorization()
    checkSession(auth,expected,needs)
    const controller = new AbortController()
    const timer = setTimeout(()=>controller.abort(),18000)
    let response, data
    try {
      response = await host.CDQOneQualification.dispatch(path,{
        method:body ? 'POST' : 'GET', mode:'same-origin', redirect:'error',
        cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,
        headers:{'Content-Type':'application/json','Authorization':'Bearer ' + auth.token,
          'X-One-Space':auth.space,'X-One-Actor':auth.actor}, body
      })
      if (response.ok) data = await response.json()
    } catch (e) {
      if(e.status===401||e.status===403)throw e
      throw Object.assign(Error('Serveur d’équipe indisponible. La copie locale est conservée.'),
        {status:503,code:'ONE_503',transportInterrupted:true})
    } finally {
      clearTimeout(timer)
    }
    if (!response.ok && !body && response.status===409 && response.code==='ONE_COMPANY_CHANGED')
      throw Object.assign(Error('Répertoire des clients à synchroniser.'),{status:409,code:response.code})
    if (!response.ok && response.status===422 && response.code==='ONE_TEAM_UPGRADE_REQUIRED')
      throw Object.assign(Error('Mise à jour de l’équipe requise.'),{status:422,code:response.code})
    if (!response.ok && response.status===422 && response.code==='ONE_CALIBRATION_RECHECK')
      throw Object.assign(Error('Rapport à vérifier.'),{status:422,code:response.code})
    if (!response.ok) reject(messages[response.status] || 'Échange de qualification refusé.',response.status)
    valid(data?.stage === 'cdq-one-v1' && data.space === auth.space &&
      data.actor === auth.actor && integer(data.rev),'Réponse du serveur non reconnue.')
    return data
  }

  async function roundTrip(expected,clientId,address,originId='') {
    if(expected?.role!=='bureau'||!/^[a-zA-Z0-9_-]{1,160}$/.test(clientId)||!address)return {status:'missing'}
    const auth=await authorization()
    checkSession(auth,expected)
    const disabled=issues=>({status:'disabled',issues:Array.isArray(issues)?
      issues.filter(k=>['space','office','geocoder','routing'].includes(k)):[]})
    if(originId?auth.roadOrigin!==true:auth.roadRouting!==true)return disabled(auth.roadIssues)
    const d=await request(undefined,expected,'/cdq-one/qualification/team?roundTrip='+clientId)
    valid(d.role==='bureau'&&d.clientId===clientId&&d.address===address&&(d.originId??'')===originId,'Adresse ou point de départ à vérifier.')
    const r=d.route
    if(r?.status==='disabled')return disabled(r.issues)
    if(r?.status!=='ok')return {status:r?.status==='ambiguous'?'ambiguous':'unavailable'}
    valid([r.out,r.back].every(x=>Number.isFinite(x)&&x>0&&x<=5000),'Distance à vérifier.')
    return {status:'ok',out:r.out,back:r.back}
  }

  async function pull(expected) {
    const d = await request(undefined,expected)
    if (d.rev) {
      validate(d.value)
      valid(d.digest === await checksum(JSON.stringify(d.value)), 'Document reçu incomplet.')
    } else valid(d.value === null)
    return {rev:d.rev, value:d.value}
  }

  async function push(value,{base,requestId,scope:expected}) {
    valid(integer(base) && typeof requestId === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(requestId))
    const json = JSON.stringify(validate(value))
    const body = JSON.stringify({base,requestId}).slice(0,-1) + ',"value":' + json + '}'
    if (encoder.encode(body).length > WIRE) reject(messages[413],413)
    const d = await request(body,expected)
    valid(d.rev === base+1 && d.requestId === requestId && d.digest === await checksum(json),
      'Le reçu ne correspond pas à l’envoi. Conservez la copie locale.')
    return {rev:d.rev,requestId}
  }

  async function teamScope(){
    const {space,actor,role}=await authorization()
    valid(role==='bureau'||role==='terrain','Profil d’équipe non reconnu.')
    return {space,actor,role}
  }
  // En qualification d'équipe, le registre contient les références, et
  // chaque appareil conserve la version complète pour le travail hors ligne.
  const separateFiles=()=>host.CDQOneQualification?.separateFiles===true
  const pointer=s=>typeof s==='string' && /^cdq1:[a-f0-9]{64}$/.test(s)
  // Un seul ordre pour l'index des fichiers et la relecture de leurs blocs.
  const collections=['feedback','expenses','equipmentRequests','partRequests']
  const documents=d=>[...d.attachments,...collections.flatMap(k=>(d[k]||[]).map(x=>x.file).filter(Boolean)),
    ...(d.equipmentRequests||[]).flatMap(r=>r.photos||[])]
  function remap(d,convert){
    const next={...d,attachments:d.attachments.map(convert)}
    for(const key of collections)if(d[key])
      next[key]=d[key].map(x=>x.file?{...x,file:convert(x.file)}:x)
    // Même ordre que documents(), y compris pour les sauvegardes en blocs.
    if(next.equipmentRequests)next.equipmentRequests=next.equipmentRequests.map(r=>
      r.photos?{...r,photos:r.photos.map(convert)}:r)
    return next
  }
  function metadata(d){return remap(d,f=>({...f,data:'cdq1:'+'0'.repeat(64)}))}
  // Une référence par contenu de la vue active. Remplacer l'index au
  // changement de vue pour ne pas conserver les fichiers retirés. Un cache
  // tournant trop court renverrait tout le lot lors de chaque sauvegarde.
  let cache=new Map()
  // Un rebasage peut temporairement masquer les fichiers du brouillon.
  // Garder seulement leurs empreintes jusqu'au reçu transactionnel.
  const deposited=new Set()
  const fileKey=(expected,h)=>JSON.stringify([expected.space,expected.actor,expected.role,h])
  // Après réouverture, seule la version déjà confirmée peut réamorcer
  // l’index. Le brouillon en attente ne constitue jamais un reçu.
  async function confirmedFiles(expected,value){
    if(!separateFiles()||!value)return
    const next=new Map()
    for(const f of documents(value)){
      const h=await checksum(f.data)
      next.set(fileKey(expected,h),f.data)
    }
    cache=next
  }
  // Une file par échange, bornée pour ne pas saturer le téléphone. Après
  // une panne, attendre les autres requêtes déjà parties avant la reprise.
  async function transfer(rows,fn){
    let cursor=0,failure
    async function run(){
      while(!failure && cursor<rows.length){
        const row=rows[cursor++]
        try{await fn(row)}catch(e){
          if(!failure||e.status===401||e.status===403)failure=e
        }
      }
    }
    await Promise.all(Array.from({length:Math.min(3,rows.length)},run))
    if(failure)throw failure
  }
  async function compact(expected,value,path){
    const refs=new Map(),next=new Map(),known=new Map()
    for(const [key,text] of cache)known.set(text,JSON.parse(key)[3])
    // Les clés sont recalculées pour la session courante. Un contenu déjà
    // haché ne remplace jamais le reçu de dépôt d'une autre identité.
    await transfer([...new Set(documents(value).map(f=>f.data))],async text=>{
      const h=known.get(text)||await checksum(text),k=fileKey(expected,h)
      if(cache.get(k)!==text && !deposited.has(k)){
        const r=await request(JSON.stringify({data:text}),expected,path+'?file='+h)
        valid(r.role===expected.role&&r.hash===h&&r.length===text.length,
          'Fichier sans reçu valide. La copie locale est conservée.')
        deposited.add(k)
      }
      next.set(k,text)
      refs.set(text,'cdq1:'+h)
    })
    cache=next
    return remap(value,f=>({...f,data:refs.get(f.data)}))
  }
  async function restore(expected,d,path){
    const rows=documents(d).filter(f=>pointer(f.data))
    const pending=[...new Set(rows.map(f=>f.data.slice(5)))]
    const next=new Map()
    await transfer(pending,async h=>{
      const k=fileKey(expected,h)
      let s=cache.get(k)
      if(s===undefined){
        const r=await request(undefined,expected,path+'?file='+h)
        valid(r.role===expected.role && r.hash===h && typeof r.data==='string' &&
          await checksum(r.data)===h,'Fichier incomplet. La copie locale est conservée.')
        s=r.data
      }
      next.set(k,s)
    })
    for(const f of rows)f.data=next.get(fileKey(expected,f.data.slice(5)))
    cache=next
  }
  async function signal(expected,requestId,reason,orderId){
    valid(expected.role==='terrain')
    const reply=await request(JSON.stringify({requestId,reason,orderId}),expected,
      '/cdq-one/qualification/team?signal')
    valid(reply.role===expected.role && reply.signaled===true)
  }
  async function exchange(expected,op,since,original){
    const path='/cdq-one/qualification/team'
    const needs=op&&requiredServices(op.value,original)
    if(op&&separateFiles()){
      // Ne déposer aucune pièce pour une opération incompatible.
      if(Object.values(needs).some(Boolean))checkSession(await authorization(),expected,needs)
      op={...op,value:await compact(expected,op.value,path)}
    }
    const body=op ? JSON.stringify(op) : undefined
    if(body && encoder.encode(body).length>WIRE)reject(messages[413],413)
    let d
    try{
      d=await request(body,expected,path+(!op&&since?'?since='+since:''),needs)
    }catch(e){
      // En cas d'indisponibilité, pouvoir restituer une pièce non durable
      // avec le même identifiant de transaction. Une révision concurrente
      // ne justifie pas de renvoyer les octets déjà vérifiés.
      if(op && e.status===503 && !e.transportInterrupted){deposited.clear();cache.clear()}
      throw e
    }
    valid(d.role===expected.role,'Le profil de la session a changé.')
    if(op){
      valid(d.rev===op.base+1 && d.requestId===op.requestId &&
        d.digest===await checksum(JSON.stringify(op.value)), 'Accusé de réception incomplet.')
      deposited.clear()
    }else if(d.unchanged)valid(since>0 && d.rev===since)
    else if(d.rev){
      valid(d.digest===await checksum(JSON.stringify(d.value)), 'Dossier d’équipe incomplet.')
      await restore(expected,d.value,path)
      validate(d.value)
      valid(d.value.users.some(u=>u.id===expected.actor && u.role===expected.role && u.active!==false),
        'Le compte ne fait plus partie de cette équipe.')
    }else valid(d.value===null)
    return d
  }
  const api = Object.freeze({pack,open,validate,localFits,enabled,push,pull,scope,teamScope,roundTrip,exchange,signal,metadata,separateFiles,confirmedFiles,documents,pointer,roadOriginAllowed,officeSignaturesAllowed,deliveryLinksAllowed,internalAllowed,hourChangesAllowed,orderRequestsAllowed,requestVisitsAllowed,requestPhotosAllowed,clientInvoicesAllowed,serviceMessage,previewAllowed,previewRemaining,verifySigned})
  if (host.One) host.One.sync = api
  else host.CDQOneSync = api // Worker et tests isolés
})()

;
// Synchronisation de l'équipe de qualification. L'hôte fournit une identité,
// jamais un profil sélectionné dans le dossier. Les jetons ne sont pas stockés.
;(() => {
  'use strict'
  const O = globalThis.One
  // Les pièces sont des chaînes immuables. Ne pas les recopier dans une
  // chaîne JSON géante pour comparer deux instantanés, y compris au repos.
  function same(a,b){
    if(a===b)return true
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
    const x=Object.keys(a),y=Object.keys(b)
    return x.length===y.length&&x.every((k,i)=>k===y[i]&&same(a[k],b[k]))
  }
  const copy = O?.copy || (o=>JSON.parse(JSON.stringify(o)))
  const collision = key=>{throw Object.assign(Error('Modifications concurrentes.'),{collection:key})}

  // Fusion prudente à trois versions. Conserver les suppressions et l'ordre
  // du journal. Ne jamais choisir entre deux éditions du même enregistrement.
  function merge(original,local,other){
    // Une facture et sa ligne source peuvent changer dans deux tables
    // différentes. Ne pas les assembler implicitement sur le même bon.
    function personalVisit(h){
      return original.orders.some(o=>o.id===h.orderId && o.status==='open') &&
        original.visits.some(v=>v.id===h.visitId && v.orderId===h.orderId && v.userIds.includes(h.userId)) &&
        !original.reports.some(r=>r.visitIds.includes(h.visitId)) &&
        !original.daySheets?.some(s=>s.visitId===h.visitId && s.userId===h.userId && s.done)
    }
    const personalHour=h=>!h.tripId && ['work','internal'].includes(h.kind) && personalVisit(h)
    function personalSheet(s,data){
      // Une première confirmation individuelle ne clôt pas le bon. Ne jamais
      // combiner deux confirmations du même technicien ou déplacer une suite.
      const mine=r=>r.visitId===s.visitId && r.userId===s.userId
      return s.done===true && s.confirmedBy===s.userId && !s.followVisitId &&
        personalVisit(s) && !original.daySheets?.some(mine) &&
        data.daySheets.filter(mine).length===1 &&
        !data.trips?.some(t=>t.visitId===s.visitId && t.estimate && t.userIds.includes(s.userId)) &&
        ((typeof s.absence==='string' && s.absence.trim()) ||
          data.hours.some(h=>mine(h) && h.orderId===s.orderId && personalHour(h)))
    }
    function touched(v){
      const locked=new Set(), additions=new Set()
      for(const table of ['orders','visits','hours','trips','lines','stock','quotes','reports',
        'daySheets','hourApprovals','attachments','billingLines','invoices','tariffs','customItems','clients']){
        const byId=d=>new Map((d[table]||[]).map(a=>[a.id,a]))
        const prev=byId(original), now=byId(v)
        for(const id of new Set([...prev.keys(),...now.keys()])){
          const a=prev.get(id), b=now.get(id)
          if(same(a,b))continue
          for(const row of [a,b].filter(Boolean)){
            // Seuls deux ajouts indépendants peuvent partager une clé. Toute
            // édition, signature, clôture ou modification de tarif reste exclusive.
            if(row.orderId || table==='orders'){
              const independent=!a && ((table==='hours' && personalHour(row)) ||
                (table==='daySheets' && personalSheet(row,v)))
              const keys=independent?additions:locked
              keys.add('bon:'+(row.orderId||row.id))
            }
            if(['hours','trips','hourApprovals','daySheets'].includes(table))
              for(const u of row.userIds||[row.userId])locked.add('temps:'+u)
            if(['lines','tariffs','stock','billingLines','customItems'].includes(table)){
              // Une réception déjà inscrite par le Bureau peut rendre possible
              // un retrait en attente. Deux réceptions restent exclusives.
              const received=table==='stock' && v===other && !row.from && row.to && !row.lineId
              const append=!a && (received||table==='lines'||(table==='stock' && row.from && !row.to))
              const keys=append?additions:locked
              keys.add('référence:'+(table==='customItems'?row.id:row.ref))
              locked.add(table+':'+id)
            }
            if(table==='clients')locked.add('client:'+id)
          }
        }
      }
      const priorNotes=new Set((original.notices||[]).map(n=>n.id))
      for(const n of v.notices||[])if(n.params?.change&&!priorNotes.has(n.id)){
        locked.add('rectification:'+n.page+':'+n.params.source)
        locked.add('bon:'+n.params.order)
        for(const user of n.params.beneficiary.split(','))locked.add('temps:'+user)
      }
      return {locked,additions}
    }
    const theirs=touched(other), ours=touched(local)
    for(const k of ours.locked)if(theirs.locked.has(k)||theirs.additions.has(k))collision(k)
    for(const k of ours.additions)if(theirs.locked.has(k))collision(k)
    const out={...other}
    for(const key of new Set([...Object.keys(original),...Object.keys(local)])){
      if(key==='revision' || same(original[key],local[key])) continue
      if(same(original[key],other[key]) || same(other[key],local[key])){
        if(local[key]===undefined) delete out[key]
        else out[key]=local[key]
        continue
      }
      const maps=[original,local,other].map(v=>{
        const rows=v[key]??[]
        if(!Array.isArray(rows)||rows.some(x=>!x.id))collision(key)
        const m=new Map(rows.map(r=>[r.id,r]))
        if(m.size!==rows.length)collision(key)
        return m
      })
      const [before,ours,theirs]=maps
      const result=new Map(theirs)
      const insert=[]
      for(const id of new Set([...ours.keys(),...before.keys()])){
        const b=before.get(id),a=ours.get(id),c=theirs.get(id)
        if(same(a,b)||same(a,c))continue
        // La réponse du Bureau et les photos de l'auteur sont indépendantes.
        // Deux éditions concurrentes des photos ou de la réponse restent en conflit.
        if(key==='equipmentRequests'&&b&&a&&c&&!same(b,c)){
          const photos=x=>x.photos?.length>(b.photos?.length||0)&&same(x,{...b,photos:x.photos})&&
            same(x.photos.slice(0,b.photos?.length||0),b.photos||[])
          const reply=x=>!!x.response&&x.response!==b.response&&same(x,{...b,response:x.response})
          if(photos(a)&&reply(c)){result.set(id,{...c,photos:a.photos});continue}
          if(photos(c)&&reply(a)){result.set(id,{...c,response:a.response});continue}
        }
        if(!same(b,c))collision(key)
        if(!a)result.delete(id)
        else if(!b)insert.push(a)
        else result.set(id,a)
      }
      out[key]=['notices','audit'].includes(key)?insert.concat([...result.values()]):[...result.values(),...insert]
    }
    // Deux bureaux peuvent saisir le même texte. Un second avis sans
    // changement de réponse serait refusé. Le reçu du même avis reste valable.
    if(local.notices?.length && other.equipmentRequests?.length){
      const connus=new Set((original.notices||[]).map(n=>n.id))
      for(const n of other.notices||[])connus.add(n.id)
      const nouvelles=new Set()
      for(const n of local.notices){
        if(n.page==='quotes'&&n.params?.equipment&&n.to?.length&&!connus.has(n.id))
          nouvelles.add(n.params.equipment)
      }
      if(nouvelles.size){
        const avant=new Map((original.equipmentRequests||[]).map(r=>[r.id,r.response]))
        for(const r of other.equipmentRequests){
          if(nouvelles.has(r.id)&&avant.get(r.id)!==r.response)collision('equipmentRequests')
        }
      }
    }
    // Un collègue peut avoir émis la soumission sous un autre identifiant.
    // Garder les deux versions pour résolution locale avant de tenter un envoi.
    const closed=new Set((other.equipmentOffers||[]).filter(d=>d.status==='final').map(d=>d.requestId))
    if(closed.size){
      const before=new Map((original.equipmentOffers||[]).map(d=>[d.id,d]))
      const received=new Map(other.equipmentOffers.map(d=>[d.id,d]))
      for(const d of local.equipmentOffers||[]){
        if(closed.has(d.requestId)&&!same(d,before.get(d.id))&&!same(d,received.get(d.id)))collision('equipmentOffers')
      }
    }
    // Deux premiers enregistrements hors ligne peuvent avoir des identifiants différents.
    for(const [collection,field] of [['signedMail','reportId'],['equipmentOffers','requestId']]){
      const pairs=new Set()
      for(const d of out[collection]||[]){
        const pair=JSON.stringify([d.by,d[field]])
        if(pairs.has(pair))collision(collection)
        pairs.add(pair)
      }
    }
    // Deux visites distinctes peuvent devenir incompatibles uniquement à la
    // fusion. Appliquer les mêmes bornes que le calendrier du serveur.
    const agenda=new Map()
    const known=[local,other].map(d=>new Map((d.visits||[]).map(v=>[v.id,v])))
    const schedule=v=>[v.date,v.start,v.end,v.orderId,v.userIds,v.vehicleIds]
    for(const v of out.visits||[]){
      if(out.orders.some(o=>o.id===v.orderId&&o.status==='cancelled'))continue
      const start=Date.parse(v.date+'T'+v.start+':00Z')
      const end=Date.parse(v.date+'T'+v.end+':00Z')+(v.end<v.start?86400000:0)
      if(!(start<end))collision('visits')
      for(const key of [...v.userIds.map(u=>'user/'+u),...v.vehicleIds.map(a=>'vehicle/'+a)]){
        if(!agenda.has(key))agenda.set(key,[])
        agenda.get(key).push({start,end,v})
      }
    }
    for(const slots of agenda.values()){
      slots.sort((a,b)=>a.start-b.start)
      // Seule une combinaison déjà vue ensemble peut traverser la fusion.
      // Deux appareils ayant réservé séparément le même créneau doivent le revoir.
      for(let i=0;i<slots.length;i++)for(let j=i+1;j<slots.length&&slots[j].start<slots[i].end;j++){
        const a=slots[i].v,b=slots[j].v
        if(a.orderId===b.orderId||!a.userIds.some(u=>b.userIds.includes(u))||
          !known.some(view=>[a,b].every(v=>view.has(v.id)&&same(schedule(view.get(v.id)),schedule(v)))))collision('visits')
      }
    }
    // Un retrait de la même pièce sur deux bons peut passer seulement si
    // chaque emplacement le permet. Le Worker revérifie le registre complet.
    const balances=new Map()
    for(const m of out.stock||[]){
      const key='référence:'+m.ref
      if(!ours.additions.has(key)||!theirs.additions.has(key))continue
      for(const [location,delta] of [[m.from,-m.qty],[m.to,m.qty]])if(location){
        const item=location+'|'+m.ref
        const value=(balances.get(item)||0)+delta
        if(!Number.isSafeInteger(value)||value<0)collision(key)
        balances.set(item,value)
      }
    }
    return out
  }
  if(!O){if(typeof module!=='undefined')module.exports={merge};return}

  let scope,running=false,again=false,timer,state='starting',wait=0,detail=''
  let tabs,tabChanged=false
  const active=()=>!!scope || globalThis.CDQOneQualification?.team===true
  const remoteState=()=>O.remoteState?.()||O.remote()
  const labels={starting:'Connexion',pending:'En attente',synced:'À jour',editing:'Saisie en cours',
    offline:'Hors ligne',retrying:'Nouvel essai prévu',conflict:'Conflit',blocked:'À vérifier',denied:'Accès refusé'}
  const recheck='Un rapport d’étalonnage a changé ou sa publication reste à confirmer. Vérifie le rapport avec le Bureau.'
  const upgrade='Mise à jour de l’équipe requise. Ta saisie reste sur cet appareil. Réessaie dès que le Bureau confirme la mise à jour.'
  const problem=e=>e?.code==='ONE_SERVICE_UNAVAILABLE'&&O.sync.serviceMessage?.(e.feature)?
    O.sync.serviceMessage(e.feature)+' La copie locale reste en attente. Réessayez après rétablissement du service.':
    e?.code==='ONE_TEAM_UPGRADE_REQUIRED'?upgrade:
    e?.code==='ONE_CALIBRATION_RECHECK'?recheck:({
    401:'Session expirée. Reconnecte-toi depuis Étalonnage.',
    403:'Accès refusé. Vérifie le compte, son rôle et l’affectation auprès du bureau.',
    409:'Deux personnes ont modifié la même fiche. Tes saisies restent sur cet appareil.',
    413:'Le dossier dépasse la taille permise. Garde la copie locale et consulte le bureau.',
    422:'Le dossier doit être vérifié avant la transmission. Ta copie locale est conservée.',
    426:'La synchronisation des heures requiert une version compatible. Ta copie locale est conservée.'
  }[e?.status]||'Serveur inaccessible. Les saisies enregistrées restent sur cet appareil.')
  const status=()=>state
  const when=()=>new Date().toISOString()
  // Une alerte est indépendante du bon et ne peut jamais en tenir lieu.
  let alerts=[],truncated=false,unavailable=false,reported='',reporting=''
  function readAlerts(response){
    if(scope?.role!=='bureau')return
    const list=response.deliveryAlerts
    if(unavailable===!!response.deliveryAlertsUnavailable && truncated===!!response.deliveryAlertsTruncated &&
       same(alerts,list))return
    unavailable=!!response.deliveryAlertsUnavailable
    if(Array.isArray(list)){
      alerts=list.filter(x=>typeof x?.actor==='string' && typeof x.orderId==='string' &&
        ['blocked','conflict'].includes(x.reason) && Number.isSafeInteger(x.at))
      truncated=!!response.deliveryAlertsTruncated
    }
    paint()
  }
  function deliveryBox(){
    if(scope?.role!=='bureau')return ''
    O.after(paint)
    return '<section id="team-delivery" aria-live="polite" hidden></section>'
  }
  function paintAlerts(){
    const box=document.querySelector('#team-delivery')
    if(!box || scope?.role!=='bureau')return
    box.hidden=!alerts.length && !unavailable
    if(box.hidden){box.replaceChildren();return}
    const key=JSON.stringify([alerts,truncated,unavailable])
    if(box.dataset.shown===key && box.firstChild)return
    box.dataset.shown=key
    const list=alerts.map(x=>{
      const order=O.order(x.orderId)
      const user=O.db().users.find(u=>u.id===x.actor)
      const stamp=new Date(x.at*1000).toLocaleString('fr-CA',{timeZone:'America/Toronto',dateStyle:'medium',timeStyle:'short'})
      const label=x.reason==='conflict'?'Conflit à vérifier':'Envoi bloqué'
      return '<div class="row"><strong>'+O.esc(user?.name||x.actor)+'</strong>'+
        (order?O.link(order.number,'order',{order:order.id},'small','bon'):'')+
        '<span>'+label+' · '+O.esc(stamp)+'</span></div>'
    }).join('')
    box.innerHTML='<div class="card stack"><h2 class="warn">Envois Terrain à vérifier</h2>'+
      (unavailable?'<p>Actualisation des alertes indisponible. Vérifie la connexion.</p>':'')+
      (alerts.length?'<p>Le Bureau a reçu un signalement. La réception du travail reste à confirmer avec le technicien.</p>':'')+
      list+(truncated?'<p>Seuls les 100 premiers signalements sont affichés.</p>':'')+'</div>'
  }
  function affectedOrder(original,local){
    if(!original||!local)return ''
    const ids=new Set()
    for(const k of ['orders','visits','hours','lines','attachments','daySheets','reports']){
      const before=new Map((original[k]||[]).map(x=>[x.id,x]))
      for(const r of local[k]||[]){
        if(!same(before.get(r.id),r)){
          const id=k==='orders'?r.id:r.orderId
          if(id)ids.add(id)
        }
        before.delete(r.id)
      }
      for(const r of before.values())if(k==='orders'||r.orderId)ids.add(k==='orders'?r.id:r.orderId)
      if(ids.size>1)return ''
    }
    return ids.size===1?[...ids][0]:''
  }
  async function reportBlock(){
    if(scope?.role!=='terrain'||!['conflict','blocked'].includes(state)||reporting)return
    const reason=state, m=O.remote(), id=m.pending?.requestId
    if(!id||id===reported)return
    const prefix=detail.startsWith(upgrade)?upgrade+' ':detail.startsWith(recheck)?recheck+' ':''
    reporting=id
    try{
      const row=await O.storage.read('document')
      if(row?.remote?.pending?.requestId!==id)return
      await O.sync.signal(scope,id,reason,affectedOrder(m.original,row.data))
      reported=id
      if(state===reason && O.remote().pending?.requestId===id){
        detail=prefix+'Alerte transmise au Bureau.'+(prefix.startsWith(upgrade)?'':' Le travail reste sur cet appareil. Après correction, utilise « Réessayer maintenant ».')
        paint()
      }
    }catch{
      // Sans reçu, réessayer au prochain contrôle de connexion de la file.
      if(state===reason){
        detail=prefix+'Envoi bloqué. Alerte au Bureau non confirmée. Conserve la copie locale.'
        paint()
      }
    }finally{reporting=''}
  }
  function paint(){
    if(!active())return
    paintAlerts()
    O.paintRequest?.()
    O.paintReview?.()
    const suffix=alerts.length?' · '+alerts.length+(truncated?'+':'')+(alerts.length===1?' alerte':' alertes'):unavailable?' · Avis indisponibles':''
    const label=labels[state]+suffix
    const mast=document.querySelector('#mast')
    if(!mast)return
    const local=mast.querySelector('.local')
    if(local){
      local.innerHTML='<i></i>'+label
      local.title=detail
      local.querySelector('i').style.background=state==='synced'&&!suffix?'#51d8ae':'#ff976c'
    }
    const mobile=mast.querySelector('.mobile-mode')
    if(mobile){
      mobile.href='#queue'
      mobile.textContent=label
      mobile.hidden=state==='synced'&&!suffix
      mobile.title=detail
      mobile.setAttribute('aria-label','Sauvegardes · '+label)
    }
    const line=document.querySelector('#team-state')
    if(line){
      line.textContent=label+(detail?' · '+detail:'')
      document.querySelector('#team-resolve').hidden=!['blocked','conflict','denied'].includes(state)
      const retry=document.querySelector('#team-refresh');if(retry)retry.hidden=!['blocked','conflict'].includes(state)
      document.querySelector('#team-base').textContent='Version reçue · '+remoteState().base
    }
  }
  function show(s,message=''){state=s;detail=message;paint()}
  async function database(){
    scope=await O.sync.teamScope()
    const key='cdq-one-integrated-v1:'+JSON.stringify([scope.space,scope.actor,scope.role])
    if(O.followTeam && typeof BroadcastChannel==='function'){
      try{
        tabs?.close()
        tabs=new BroadcastChannel(key)
        tabs.onmessage=checkTabs
      }catch{tabs=null}
    }
    return key
  }
  // La notification ne contient aucune fiche. Seule la base du profil
  // courant fait autorité, même si le message est ancien ou dupliqué.
  function announce(){
    try{tabs?.postMessage(1)}catch{}
  }
  function checkTabs(){
    tabChanged=true
    if(state==='starting'||state==='denied')return
    if(running)again=true
    else schedule(40)
  }
  function combine(base,local,row){
    if(!same(row.remote.scope,scope))throw Object.assign(Error(),{status:403})
    account(row.data)
    const merged=merge(base,local,row.data)
    account(merged)
    return merged
  }
  function follow(row){
    if(!O.followTeam)return false
    const current=remoteState()
    if(current.serial===row.remote.serial)return false
    if(row.remote.serial<current.serial){again=true;return true}
    if(!same(row.remote.scope,scope))throw Object.assign(Error(),{status:403})
    if(O.followTeam(current.serial,row)){
      show('pending')
      // La fenêtre qui a écrit le brouillon a déjà programmé son envoi.
      // Lui laisser le premier tour, puis prendre le relais si elle se ferme.
      again=!row.remote.pending
    }else{
      tabChanged=true
      if(!paused())show('editing',unchangedText)
    }
    return true
  }
  function account(d, expected){
    if(!scope || (arguments.length>1 && !same(expected,scope)))
      throw Object.assign(Error('Profil d’équipe non confirmé.'),{status:403})
    const u=d.users.find(x=>x.id===scope.actor && x.active!==false && x.role===scope.role)
    if(!u)throw Object.assign(Error('Compte indisponible.'),{status:403})
    return u
  }
  const operation=(base,value)=>({base,requestId:O.uid('team'),value:copy(value)})
  function clean(base,value,serial=0){
    return {projection:'soumissions',base,scope,serial,original:copy(value),dirty:false,at:when()}
  }
  async function initial(existing,seed){
    if(existing){
      if(!same(existing.remote.scope,scope))throw Object.assign(Error(),{status:403})
      account(existing.data)
      // Au redémarrage, ne jamais afficher une affectation retirée si le
      // serveur est joignable. Une panne de réseau ne détruit pas la file.
      try{
        // Un client plus ancien n’a pas reçu les demandes détaillées.
        // Relire même si la révision est inchangée, sans remplacer une file locale.
        const prior=existing.remote
        const refresh=prior.projection!=='soumissions'&&!prior.dirty&&!prior.pending
        const r=await O.sync.exchange(scope,null,refresh?undefined:prior.base)
        if(r.unchanged && existing.remote.base>0)await O.sync.confirmedFiles?.(scope,existing.remote.original)
        if(!r.unchanged && (r.rev>prior.base || refresh&&r.rev===prior.base&&r.rev>0) && !prior.dirty && !prior.pending){
          return {refresh:true,previous:existing,data:r.value,remote:clean(r.rev,r.value,existing.remote.serial+1)}
        }
      }catch(e){if(e.status!==503)throw e}
      return existing
    }
    const r=await O.sync.exchange(scope)
    if(r.rev)return {data:r.value,remote:clean(r.rev,r.value)}
    // Seul le serveur peut initialiser un espace autorisé.
    throw Object.assign(Error('Espace non initialisé.'),{status:403})
  }
  function stage(next,meta){
    return {...meta,dirty:true,serial:meta.serial+1,pending:meta.pending||operation(meta.base,next)}
  }
  function editing(){
    return !!document.querySelector('#content [data-team-edit],#content [data-dirty],dialog[open]') ||
      !!O.settings?.dirty?.()
  }
  const unchangedText='Une mise à jour attend la fin de la saisie.'
  const paused=()=>['blocked','conflict','denied'].includes(state)
  // Une réception peut être suivie d'autres remises de la même équipe.
  // Accélérer brièvement la relecture au Bureau, puis revenir au rythme de repos.
  let burstUntil=0
  // Le panneau One se ferme aussi pendant la consultation du sélecteur.
  // Ses échéances et alertes restent actives tant que la page est visible.
  const pageHidden=()=>document.documentElement?.ownerDocument?.hidden??document.hidden
  const queued=m=>m.pending||m.dirty||m.reload
  function idleInBackground(){
    // Sans canal entre onglets, conserver la relève par lecture locale.
    return pageHidden()&&!tabChanged&&(!O.followTeam||tabs)&&!queued(remoteState())
  }
  function schedule(ms=1900){
    clearTimeout(timer)
    if(idleInBackground())return
    timer=setTimeout(cycle,ms)
  }
  function wake(){
    if(!active()||paused())return
    show('pending')
    if(running)again=true
    else schedule(50)
  }
  async function rebase(r,m,local){
    // Au changement de format, une même révision peut montrer davantage
    // de lignes. Une ancienne copie ne doit pas effacer ces nouvelles lignes.
    const extension=m.projection!=='soumissions' && r.rev===m.base && !!r.value
    if(!r.rev || r.rev<m.base || r.rev===m.base&&!extension || !m.original)throw Object.assign(Error(),{status:409})
    if(editing()){show('editing',unchangedText);return}
    let next
    try{
      next=merge(m.original,local,r.value)
      O.sync.validate(next)
      account(next)
    }catch{throw Object.assign(Error(),{status:409})}
    const meta=clean(r.rev,r.value)
    const changed=!same(next,r.value)
    if(changed){
      next.revision=local.revision+1
      meta.pending=operation(r.rev,next)
      // Garder le lien avec un éventuel signalement, mais jamais réutiliser
      // le même identifiant pour une nouvelle version du document.
      if(scope.role==='terrain' && m.pending){
        const ticket=m.pending.requestId.split('_retry_')[0]
        const id=ticket+'_retry_'+meta.pending.requestId
        if(id.length<=128)meta.pending.requestId=id
      }
      meta.dirty=true
    }
    if(await O.acceptTeam(m.serial,meta,next,'rebase')){
      show(changed?'pending':'synced')
    }
    again=true
  }
  async function tick(){
    let m=remoteState()
    if(m.pending){
      m=O.remote()
      if(m.projection!=='soumissions'){
        // Un premier lancement hors réseau a pu garder la vue 30.47.
        // Si le serveur a avancé, laisser le chemin habituel vérifier
        // le reçu de l'opération avant toute nouvelle tentative.
        const full=await O.sync.exchange(scope)
        if(remoteState().serial!==m.serial){again=true;return}
        if(!full.rev||full.rev<m.base||!full.value)throw Object.assign(Error(),{status:409})
        if(full.rev===m.base&&!same(m.original,full.value)){
          const row=await O.storage.read('document')
          if(follow(row))return
          if(row.remote.serial===m.serial)await rebase(full,m,row.data)
          else again=true
          return
        }
      }
      let ack
      try{ack=await O.sync.exchange(scope,m.pending,undefined,m.original)}
      catch(e){
        if(e.status!==409)throw e
        const r=await O.sync.exchange(scope)
        const row=await O.storage.read('document')
        if(follow(row))return
        if(m.serial===row.remote.serial)await rebase(r,m,row.data)
        else again=true
        return
      }
      const row=await O.storage.read('document')
      const current=row.remote
      if(follow(row))return
      if(current.pending?.requestId!==m.pending.requestId){again=true;return}
      const updated=clean(ack.rev,m.pending.value)
      if(row.data.revision!==m.pending.value.revision){
        updated.dirty=true
        updated.pending=operation(ack.rev,row.data)
      }
      // Relire la projection, qui peut différer du document envoyé.
      updated.reload=true
      if(await O.acceptTeam(current.serial,updated,null,false,row))show('pending')
      again=true
      return
    }
    const r=await O.sync.exchange(scope,null,m.reload||O.ancienneVue?.()?undefined:m.base)
    readAlerts(r)
    if(remoteState().serial!==m.serial){again=true;return}
    if(r.unchanged){if(state!=='synced')show('synced');return}
    if(!r.rev||r.rev<m.base)throw Object.assign(Error(),{status:409})
    const match=same({...O.remote().original,revision:r.value.revision},r.value)
    if(!match && editing()){show('editing',unchangedText);return}
    if(!await O.acceptTeam(m.serial,clean(r.rev,r.value),match?null:r.value)){
      if(editing())show('editing',unchangedText)
      else again=true
      return
    }
    if(scope.role==='bureau' && !m.reload && r.rev>m.base)burstUntil=Date.now()+4000
    show('synced')
  }
  function lock(){
    if(lifetime.signal.aborted || !document.querySelector('#shell'))return
    // Ne pas dévoiler le cache de l'ancien compte au prochain utilisateur.
    // La file persiste dans l'espace de l'identité originale.
    document.querySelector('#shell').hidden=true
    document.querySelector('#toast').hidden=true
    for(const d of document.querySelectorAll('dialog[open]'))d.close()
    const gate=document.createElement('section')
    gate.className='card stack'
    gate.id='team-locked'
    gate.innerHTML='<h2>Session interrompue</h2><p>Reconnecte-toi à ton compte. Les modifications déjà enregistrées sont conservées sur cet appareil.</p>'+
      '<button class="btn" id="team-login">Réessayer</button>'+
      ''
    document.body.append(gate)
    gate.querySelector('#team-login').onclick=()=>location.reload()
    action("revoked")
  }
  async function cycle(){
    if(running||state==='denied')return
    running=true;again=false
    try{
      if(O.followTeam && (tabChanged||!tabs)){
        tabChanged=false
        const row=await O.storage.read('document')
        if(document.querySelector('#team-collisions'))await listDrafts()
        if(follow(row)){
          // Continuer la vérification de session même pendant une saisie.
          if(tabChanged&&!again)await O.sync.exchange(scope,null,row.remote.base)
          wait=0
          return
        }
        if(pageHidden()&&!queued(row.remote)){wait=0;return}
      }
      if(paused()){
        readAlerts(await O.sync.exchange(scope,null,remoteState().base))
        await reportBlock()
      }
      else await tick()
      wait=0
    }catch(e){
      // Une sonde non confirmée ou un service occupé ne prouve pas une panne réseau.
      const offline=typeof navigator!=='undefined'&&navigator.onLine===false
      let flag=e.status===409?'conflict':e.status===401||e.status===403?'denied':
        e.status===422||e.status===413||e.status===426?'blocked':offline?'offline':'retrying'
      if(e.status===403 && remoteState().pending && !paused()){
        try{
          // Un refus d'une opération ne signifie pas toujours une révocation.
          await O.sync.exchange(scope,null,remoteState().base)
          flag='blocked'
        }catch{}
      }
      if(!paused() || flag==='denied'){
        const message=flag==='retrying'?
          (e.status===429?'Le service CDQ est occupé. ':'La synchronisation a été interrompue. ')+
          'Les saisies enregistrées restent sur cet appareil.':problem(e)
        show(flag,message)
      }
      if(flag==='denied')lock()
      else if(paused())await reportBlock()
      wait=Math.min(30000,Math.max(450,wait*2))
    }finally{
      running=false
      if(state!=='denied')schedule(again?25:(wait||(Date.now()<burstUntil?350:1900)))
    }
  }
  function start(){
    const mark=e=>{
      const t=e.target
      if(t.closest('#team-settings,#cat-new,#op-edit,[data-team-filter]'))return
      if(t.closest('#content') && t.matches('input:not([type=search]),textarea,select,canvas'))
        t.dataset.teamEdit='1'
    }
    for(const ev of ['input','change'])document.addEventListener(ev,mark,true)
    addEventListener('online',wake)
    addEventListener('pageshow',()=>{if(!running&&!paused())schedule(25)})
    document.addEventListener('visibilitychange',()=>{
      if(!pageHidden())checkTabs()
      else if(idleInBackground())clearTimeout(timer)
    })
    wake()
  }
  async function resolve(){
    if(running||!paused())return
    if(!await O.confirmAsk('Reprendre la version de l’équipe ?',
      'La saisie locale restera dans une copie de récupération sur cet appareil. Elle ne sera plus envoyée automatiquement.'))return
    if(running||!paused())return
    running=true
    try{
      const m=O.remote(),r=await O.sync.exchange(scope)
      if(!r.rev || r.rev<m.base)throw Object.assign(Error(),{status:409})
      if(await O.acceptTeam(m.serial,clean(r.rev,r.value),r.value,true)){
        show('synced');schedule()
      }
    }catch(e){show('blocked',problem(e))}
    finally{running=false;if(state!=='denied')schedule()}
  }
  // Le profil Terrain et la WebView ne doivent pas recevoir de copie JSON.
  // Conserver les données de récupération sur leur appareil d’origine.
  function officeExport(){
    return scope?.role==='bureau' && !O.androidHost && state!=='denied' &&
      O.current().name==='queue' && same(O.remote().scope,scope) && O.office()
  }
  async function exportRecovery(button,read,name,revision){
    if(!button.isConnected || button.disabled || !officeExport())return
    button.disabled=true
    try{
      const row=await read()
      if(!row)return O.toast('Aucune copie de récupération sur cet appareil.')
      if(!button.isConnected || !officeExport() || !same(row.remote?.scope,scope) ||
         (revision!==undefined && row.data.revision!==revision))throw Error()
      account(row.data)
      const file=await O.sync.pack(row.data)
      if(!button.isConnected || !officeExport())return
      // Une copie locale peut précéder un conflit. Vérifier la session au
      // serveur en lecture seule, sans accepter ni écraser aucune version.
      const latest=await O.sync.exchange(scope,null,O.remote().base)
      if(!latest.rev || !button.isConnected || !officeExport())throw Error()
      await O.download(name,file)
    }catch{
      O.toast('Copie indisponible. Vérifie la connexion et le compte du Bureau.','error')
    }finally{button.disabled=false}
  }
  // Seule la vue persistée d'un membre du Bureau peut être exportée ici.
  // Une sauvegarde contient les dossiers, jamais la session ni la file.
  async function exportOffice(button){
    const status=document.querySelector('#team-export-status')
    const allowed=()=>button.isConnected && officeExport() && state==='synced'
    if(!allowed())return O.toast('Attends la confirmation de la synchronisation du Bureau.','error')
    button.disabled=true
    status.textContent='Préparation de la sauvegarde…'
    try{
      const row=await O.storage.read('document')
      const m=row.remote
      if(m.dirty || m.pending || m.reload || !m.base || !same(m.scope,scope))
        throw Error('La synchronisation est en cours. Réessaie après confirmation.')
      account(row.data)
      const file=await O.sync.pack(row.data)
      // Confirmer auprès du serveur que la session et la version sont encore valides.
      const latest=await O.sync.exchange(scope,null,m.base)
      if(!allowed() || !latest.unchanged || O.db().revision!==row.data.revision)
        throw Error('Le dossier a changé. Actualise le Bureau et réessaie.')
      await O.download('CDQ-One-Bureau-'+O.today()+'-v'+m.base+'.json',file)
      status.textContent='Téléchargement demandé pour la version '+m.base+'. Vérifie le fichier dans tes téléchargements.'
    }catch(e){
      status.textContent=e.status===413?'Sauvegarde trop volumineuse. Le dossier du Bureau reste intact.':
        (e.status?problem(e):e.message)
      O.toast(status.textContent,'error')
    }finally{button.disabled=false}
  }
  async function listDrafts(){
    const box=document.querySelector('#team-collisions')
    if(!box||!officeExport())return
    try{
      const copies=await O.storage.drafts()
      if(!box.isConnected||!officeExport())return
      box.hidden=!copies.length
      if(!copies.length)return
      box.replaceChildren()
      const title=document.createElement('h3')
      title.textContent='Saisies en conflit et copies antérieures'
      const hint=document.createElement('p')
      hint.textContent='Ces copies locales ne sont pas envoyées. Exporte chaque version pour les comparer.'
      box.append(title,hint)
      for(const [i,info] of copies.entries()){
        const label=info.at?new Date(info.at).toLocaleString('fr-CA',{timeZone:'America/Toronto'}):'Copie antérieure'
        const button=document.createElement('button')
        button.type='button'
        button.className='btn'
        button.dataset.localCopy=info.id
        button.innerHTML=O.icon('download')
        const prior=info.kind==='replacement'
        button.append((prior?'Exporter la copie ':'Exporter la saisie ')+(copies.length-i)+' · '+label+' · r'+info.revision)
        button.onclick=()=>exportRecovery(button,()=>O.storage.readDraft(info.id),
          (prior?'CDQ-One-copie-':'CDQ-One-conflit-')+O.today()+'-'+(info.id||'ancien')+'.json',info.revision)
        box.append(button)
      }
    }catch{
      box.hidden=false
      box.textContent='Lecture des saisies en conflit impossible. Réessaie en ouvrant les sauvegardes.'
    }
  }
  function panel(local){
    const bureau=officeExport()
    O.after(()=>{
      paint()
      if(bureau){
        listDrafts()
        const button=document.querySelector('#team-export')
        button.onclick=()=>exportOffice(button)
        const copyButton=document.querySelector('#team-copy')
        copyButton.onclick=()=>exportRecovery(copyButton,()=>O.storage.read('previous'),
          'CDQ-One-copie-'+O.today()+'.json')
      }
      const userAction=(name,fn)=>document.querySelector('#team-'+name).onclick=async()=>{
        try{await fn()}catch(e){O.toast(problem(e),'error')}
      }
      userAction('refresh',()=>{if(!running && state!=='denied'){show('pending');schedule(0)}})
      userAction('resolve',resolve)
    })
    return '<div class="stack">'+deliveryBox()+'<section class="card stack"><h2>Échanges de l’équipe</h2>'+
      '<strong id="team-state" role="status"></strong><span class="muted" id="team-base"></span>'+
      '<p>La synchronisation reprend automatiquement au retour du réseau. En cas de conflit, la reprise conserve la version locale dans une copie de récupération.</p>'+
      '<div class="row"><button type="button" class="btn" id="team-refresh" hidden>'+O.icon('refresh')+'Réessayer maintenant</button>'+
      '<button type="button" class="btn" id="team-resolve" hidden>Reprendre la version de l’équipe</button></div></section>'+
      local+(bureau?'<section class="card stack"><h2>Sauvegarde du Bureau</h2>'+
      '<p>Une copie de la dernière version synchronisée avec les rapports, les signatures, les factures et les pièces jointes. Conserve ce fichier lisible en clair dans un emplacement privé.</p>'+
      '<div class="row"><button type="button" class="btn" id="team-export">'+O.icon('download')+'Exporter le dossier complet</button></div>'+
      '<span class="muted" id="team-export-status" role="status">Pour le relire, utilise un Bureau local sans connexion à l’équipe.</span></section>'+
      '<section class="card stack"><h2>Récupération locale</h2>'+
      '<p>Une copie contient les données du dossier en clair. Conserve-la dans un endroit privé.</p>'+
      '<button type="button" class="btn" id="team-copy">'+O.icon('download')+'Exporter la dernière copie de récupération</button>'+
      '<div class="stack" id="team-collisions" hidden></div></section>':'')+'</div>'
  }
  O.team=Object.freeze({get active(){return active()},database,initial,account,start,stage,wake,status,problem,editing,paint,panel,deliveryBox,combine,announce,checkTabs})
})()

;
// CDQ One · sauvegarde locale et échange explicite en environnement d'essai.
;(() => {
  'use strict'
  const O = window.One
  const {db,office,button,link,after,confirmAsk,sync,storage,remote,esc,save,toast,redraw,icon}=O
  const slots = new Map([['previous','Avant le dernier remplacement'],['conflict','Modification concurrente']])
  const count = (n,label)=>n+' '+label+(n>1?'s':'')
  const summary = d=>[count(d.orders.length,'bon'),count(d.visits.length,'visite'),
    count(d.reports.length,'rapport'),count(d.attachments.length,'fichier')].join(' · ')
  const last = date=>date && Number.isFinite(Date.parse(date)) ? new Date(date).toLocaleString('fr-CA',
    {timeZone:'America/Toronto',dateStyle:'medium',timeStyle:'short'}) : ''
  const card = (title,ic,content)=>'<section class="card stack"><div class="row">'+icon(ic,35)+
    '<h2>'+title+'</h2></div>'+content+'</section>'
  const text = msg=>'<div class="muted">'+esc(msg)+'</div>'
  const row = body=>'<div class="row">'+body+'</div>'
  const required = (revision=db().revision)=>{
    if (O.team.active || !office() || O.current().name!=='queue') throw Error('Ouvre les sauvegardes en mode Bureau.')
    if (db().revision!==revision) throw Error('Le dossier a changé. Relis la version actuelle.')
  }
  const sameSpace = (m,s)=>{
    if (m.scope && m.scope.space!==s.space)
      throw Error('La session a changé d’espace. Conserve les données dans leur espace d’origine.')
  }

  async function listCopies(target) {
    try {
      const html=[]
      for (const [slot,title] of slots) {
        const record=await storage.read(slot)
        if (!record) continue
        const d=sync.validate(record.data)
        html.push('<div class="stack"><strong>'+title+'</strong>'+text(summary(d))+
          text('Révision '+d.revision+' · '+last(d.audit[0]?.at))+
          row(button('Restaurer','qRestore',{slot},'small','history')+
            button('Exporter la copie','qExport',{slot},'small','download'))+'</div>')
      }
      if (target?.isConnected && office())
        target.innerHTML=html.join('') || text('Aucun remplacement ni conflit local enregistré.')
    } catch {
      if (target?.isConnected) target.textContent='Lecture des copies impossible. Le dossier actuel reste intact.'
    }
  }

  function transfer(meta) {
    if (!sync.enabled()) return card('Mode local','offline',
      text('Aucune connexion à un serveur. Utilise le fichier de sauvegarde pour déplacer les essais entre les appareils.'))
    const pending=meta.pending
    const info=pending?'Envoi en attente · révision locale '+pending.value.revision :
      meta.dirty?'Modifications locales à transmettre.':
      meta.base?'Dernier échange confirmé · version '+meta.base:'Aucun échange confirmé.'
    let controls=''
    if (pending || !meta.base || meta.dirty)
      controls+=button(pending?'Reprendre l’envoi':'Transmettre','qSend',{},'','send')
    controls+=button('Consulter la version distante','qPull',{},'','refresh')
    return card('Espace de qualification','share',
      '<strong class="'+(pending?'warn':'accent')+'">'+esc(info)+'</strong>'+
      (meta.at?text(last(meta.at)):'')+
      (pending?text('La reprise utilise la copie initiale. Les modifications suivantes restent sur cet appareil.'):'')+
      row(controls)+text('Échange manuel du dossier complet, limité à 8 Mio. Aucun envoi au client.'))
  }

  O.route('queue','Sauvegardes','offline',()=>{
    const d=db()
    const local=card('Sur cet appareil','save',
      '<div class="split"><span class="badge">Révision '+d.revision+'</span><span class="good">Mémoire locale</span></div>'+
      text(last(d.audit[0]?.at) || 'Dossier d’essai initial')+
      (office()?text(summary(d)):text('Tes modifications enregistrées restent disponibles après la fermeture de l’application.')))
    if (O.team.active) return O.team.panel(local)
    if (!office()) return '<div class="stack">'+local+card('Transfert du dossier','protect',
      text('L’exportation et la restauration de tout le dossier sont réservées au bureau.')+
      row(link('Choisir le profil d’essai','settings',{},'','users')))+'</div>'
    after(()=>{
      listCopies(document.getElementById('one-copies'))
      const input=document.getElementById('one-backup')
      const selected=document.getElementById('one-backup-status')
      const submit=document.querySelector('[data-act="qImport"]')
      const onChange=()=>{
        const file=input.files?.[0]
        selected.textContent=file ? file.name : 'Aucun fichier sélectionné.'
        submit.disabled=!file
      }
      input.addEventListener('change',onChange)
      onChange()
    })
    const archive=card('Fichier de sauvegarde','download',
      text('Les bons, les signatures et les pièces jointes sont inclus. Le fichier JSON est lisible en clair. Conserve-le dans un emplacement privé.')+
      row(button(O.androidHost?'Consulter et copier le dossier':'Exporter le dossier','qExport',{},'','download'))+
      '<input id="one-backup" type="file" accept=".json,application/json" hidden>'+
      row(button('Choisir une sauvegarde','qChoose',{},'','folder'))+
      '<p class="muted" role="status" id="one-backup-status"></p>'+
      row(button('Vérifier et importer','qImport',{},'','import'))+
      text('Une importation remplace le dossier local après confirmation. Les données des appareils ne sont pas fusionnées.'))
    const copies=card('Copies de récupération','history',
      '<div class="stack" id="one-copies" aria-live="polite">Lecture des copies…</div>')
    const log=d.audit.length ? card('Dernières modifications','list',d.audit.slice(0,6).map(e=>
      '<div><strong>'+esc(e.label)+'</strong>'+text(e.by+' · '+last(e.at))+'</div>').join('')):''
    return '<div class="stack"><div class="grid2">'+local+transfer(remote())+'</div>'+
      '<div class="grid2">'+archive+copies+'</div>'+log+'</div>'
  })

  O.act('qChoose',()=>{
    required()
    document.getElementById('one-backup').click()
  })

  async function saved(slot) {
    if (!slots.has(slot)) throw Error('Copie de récupération inconnue.')
    const record=await storage.read(slot)
    if (!record) throw Error('Cette copie n’est plus disponible.')
    return sync.validate(record.data)
  }

  O.act('qExport',async el=>{
    required()
    const d=el.dataset.slot ? await saved(el.dataset.slot) : db()
    const file=await sync.pack(d)
    required()
    O.download('CDQ-One-essai-'+O.today()+'-r'+d.revision+'.json',file)
    if(!O.androidHost) toast('Téléchargement demandé. Vérifie le fichier dans tes téléchargements.')
  })

  async function replace(value,label,meta,rev) {
    required(rev)
    const details=summary(value)+'. La version actuelle deviendra la copie de récupération. '+
      'La copie précédente sera remplacée.'+
      (remote().pending?' L’envoi en attente ne sera pas repris automatiquement.':'')
    if (!await confirmAsk(label+' ?',details)) return
    required(rev)
    // L'ancien dossier et l'import sont enregistrés dans la même transaction locale.
    await save(label,{replace:value,remote:meta})
    await storage.load()
    redraw()
    toast('Dossier local remplacé. La version précédente a été conservée.')
  }

  O.act('qRestore',async el=>{
    required()
    const rev=db().revision, slot=el.dataset.slot
    const d=await saved(slot)
    await replace(d,'Restaurer « '+slots.get(slot)+' »',{base:0,dirty:true},rev)
  })

  O.act('qImport',async()=>{
    required()
    const rev=db().revision
    const file=document.getElementById('one-backup')?.files?.[0]
    if (!file) throw Error('Choisis le fichier JSON de sauvegarde.')
    const value=await sync.open(file)
    await replace(value,'Importer la révision '+value.revision,{base:0,dirty:true},rev)
  })

  O.act('qPull',async()=>{
    required()
    const rev=db().revision
    const scope=await sync.scope()
    sameSpace(remote(),scope)
    const d=await sync.pull(scope)
    required(rev)
    if (!d.rev) return toast('Aucun dossier dans cet espace de qualification.')
    if (d.rev<remote().base) throw Error('La version distante est antérieure à la dernière version reçue.')
    if (d.rev===remote().base && !remote().dirty && !remote().pending)
      return toast('Cette version est déjà sur ton appareil.')
    await replace(d.value,'Charger la version distante '+d.rev,{base:d.rev,scope,at:new Date().toISOString()},rev)
  })

  O.act('qSend',async()=>{
    required()
    const rev=db().revision, meta=remote()
    const scope=await sync.scope()
    sameSpace(meta,scope)
    required(rev)
    if (!meta.pending) {
      if (!meta.dirty && meta.base) return toast('Aucune nouvelle modification locale.')
      if (new Blob([JSON.stringify(db())]).size>8*1024*1024-256)
        throw Error('Le dossier dépasse la limite de transfert de 8 Mio. Exporte le fichier local.')
      if (!await confirmAsk('Transmettre le dossier d’essai ?',summary(db())+' · Espace '+scope.space)) return
      required(rev)
      // Une reprise conserve à la fois l'identifiant et la version exacte de la requête.
      meta.scope=scope
      meta.pending={value:db(),requestId:O.uid('sync'),base:meta.base,scope}
      await save('Préparation du transfert privé',{remote:meta})
      redraw()
    }
    const p=meta.pending
    const ack=await sync.push(p.value,p)
    required()
    if (remote().pending?.requestId!==p.requestId) throw Error('Le dossier a changé pendant l’envoi.')
    const dirty=db().revision!==p.value.revision+1
    await save('Confirmation du transfert privé',{remote:{base:ack.rev,dirty,scope,at:new Date().toISOString()}})
    redraw()
    toast(dirty?'Envoi confirmé. Il reste des modifications locales.':'Envoi confirmé · version '+ack.rev)
  })
})()

;
// Le relevé commercial privé ne fait pas partie du paquet.
globalThis.CDQPrices = Object.freeze([]);

;
// CDQ One • Relevé immuable, prix datés et préparation commerciale.
// Les lignes d’un bon gardent leur propre libellé, leur unité et leur prix.
;(() => {
  'use strict'
  const source = window.CDQPrices
  const baseRefs = new Map(source.map(p => [p.id, p]))
  const items = () => source.concat(arr('customItems'))
  // Les imports et la synchronisation remplacent le dossier en mémoire.
  // Le registre Zoho reste immuable, même après restauration d'une copie.
  const refItem = id => baseRefs.get(id) || byId('customItems',id)
  const custom = p => !baseRefs.has(p.id)
  const publicRef = p => custom(p) ? p.sku : p.id
  const check = (ok, msg) => { if (!ok) throw Error(msg) }
  const piece = p => p.id.startsWith('P')
  const contract = p => p.family.startsWith('ALCOA ') ? p.family.slice(6) : ''
  const allowed = (p, c) => !contract(p) || !!c && contract(p) === c.account
  const fold = x => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toLowerCase().replace(/œ/g,'oe').replace(/[^a-z0-9]+/g,' ').trim()
  const terms = p => fold([p.id,p.sku,p.name,p.detail,p.family].join(' '))
  function matches(p, query) {
    const words = terms(p)
    return fold(query).split(' ').every(t => words.includes(t) || words.replace(/ /g, '').includes(t))
  }
  function decimal(value, max = 99999, zero = false, whole = false) {
    const s = String(value ?? '').trim().replace(',', '.')
    check(/^\d+(\.\d{1,3})?$/.test(s) && Number(s) <= max && (zero || Number(s) > 0),
      'Montant ou quantité invalide. Trois décimales au maximum.')
    check(!whole || Number.isInteger(Number(s)), 'Une quantité entière est requise pour cette unité.')
    return Number(s)
  }
  const milli = n => Math.round(n * 1000)
  const portion = (a,b) => (milli(a) - milli(b)) / 1000
  // Arrondi au cent sur le cumul de chaque ligne. Plusieurs tranches
  // donnent exactement le même solde que la facturation en une seule fois.
  function cents(price, qty) {
    return Number((BigInt(milli(price)) * BigInt(milli(qty)) + 5000n) / 10000n)
  }
  function amount(line, qty, already = 0) {
    check(Number.isFinite(line.price) && line.price >= 0 && milli(qty) > 0 &&
       milli(already) >= 0 && milli(already) + milli(qty) <= milli(line.qty), 'Le solde de cette ligne a changé.')
    return cents(line.price, already + qty) - cents(line.price, already)
  }
  const total = lines => lines.reduce((n,l) => n + cents(l.price,l.qty), 0)
  function tariff(p, history, client, date) {
    check(p,'Cette référence ne figure plus au catalogue.')
    if (custom(p) && p.from>date) return {...p,upcoming:true}
    const valid = history.filter(v => v.ref === p.id && v.from <= date && (!v.clientId || v.clientId === client?.id))
    const latest = rows => rows.reduce((a,b) => !a || a.from <= b.from ? b : a, null)
    const v = latest(valid.filter(v => v.clientId)) || latest(valid)
    if (v) return {...p, sku:v.sku, name:v.name, unit:v.unit, price:v.price, note:'', version:v.id, from:v.from, custom:v.clientId}
    return custom(p) ? {...p,version:p.id} : p
  }
  function restriction(p) {
    if (p.upcoming) return 'Fiche disponible à partir du '+fmtDate(p.from)+'.'
    if (p.note) return p.note
    if (!p.unit) return 'Unité à préciser au bureau.'
    if (!p.sku || p.sku.toUpperCase() === 'SKU') return 'Code manquant ou générique.'
    if (!p.price && !p.version) return 'Prix à zéro dans Zoho. Le bureau doit confirmer le tarif ou la gratuité.'
    return ''
  }
  const O = window.One
  const {route,act,db,save,go,button,link,esc:e,icon,uid,today,toast,confirmAsk,money,fmtDate,who,office,notify} = O
  const arr = name => db()[name] || []
  const byId = (name,id) => arr(name).find(r => r.id === id)
  const add = (name,row) => (db()[name] ||= []).push(row)
  const orders = () => arr('orders').filter(o => O.canSee(o.id))
  const visits = o => arr('visits').filter(v => v.orderId === o.id).sort((a,b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
  const editable = (o,v) => !!o && o.kind!=='calibration' && !!v && o.status === 'open' && v.orderId === o.id &&
    (office() || v.userIds.includes(who().id)) && !O.signed(o.id,v.id)
  const ctx = p => {
    const o = orders().find(r => r.id === p.order)
    const c = o && O.client(o.clientId)
    const v = o && visits(o).find(r => r.id === p.visit)
    const q = o && arr('quotes').find(r => r.orderId === o.id && r.id === p.quote)
    const date = v?.date || q?.date || today()
    return {o,c,v,q,date}
  }
  const audit = () => ({at:new Date().toISOString(),by:who().id})
  const priceFor = (ref,c,date) => tariff(refItem(ref),arr('tariffs'),c,date)
  const orderLines = (o,v) => arr('lines').filter(l => l.orderId === o.id && (!v || l.visitId === v.id))
  const orderQuotes = o => arr('quotes').filter(q => q.orderId === o.id)
  const invoices = o => arr('invoices').filter(i => i.orderId === o.id)
  const hasCharge = (o,v,p) => orderLines(o,v).find(l => l.ref === p.id)
  const stock = (ref,loc) => arr('stock').reduce((n,m) => m.ref !== ref ? n :
    n + (m.to === loc ? m.qty : 0) - (m.from === loc ? m.qty : 0), 0)
  const places = () => [{id:'shop',name:'Atelier'},...arr('vehicles').filter(v=>v.active!==false)]
  const place = id => (id === 'shop' ? 'Atelier' : byId('vehicles',id)?.name) || 'Hors stock'
  const plain = s => String(s || '').trim()
  const param = () => O.current().params
  const field = key => document.getElementById('cat-'+key)
  const value = key => plain(field(key)?.value)
  const choose = (val,label,picked) => '<option value="'+e(val)+'"'+(val===picked?' selected':'')+'>'+e(label)+'</option>'
  const input = (id,label,v='',meta='') => '<label class="field">'+e(label)+'<input id="cat-'+id+'" value="'+e(String(v))+'" '+meta+'></label>'
  const select = (id,label,opts) => '<label class="field">'+e(label)+'<select id="cat-'+id+'">'+opts+'</select></label>'
  const box = body => '<section class="card stack cat-box">'+body+'</section>'
  const row = body => '<div class="row">'+body+'</div>'
  const split = (a,b) => '<div class="split">'+a+b+'</div>'
  const h = t => '<h2>'+e(t)+'</h2>'
  const sub = t => '<div class="muted cat-sub">'+e(t)+'</div>'
  const badge = (t,css='') => '<span class="badge '+css+'">'+e(t)+'</span>'
  const warn = text => '<p class="cat-note warn">'+e(text)+'</p>'
  const grid = x => '<div class="grid2">'+x+'</div>'
  const empty = t => '<div class="empty">'+e(t)+'</div>'
  const wrap = x => '<div class="stack cat-wrap">'+x+'</div>'
  const note = (id,label) => '<label class="cat-check"><input type="checkbox" id="cat-'+id+'">'+e(label)+'</label>'
  const blocked = () => box(h('Accès indisponible')+sub('Vérifiez le bon, le profil et la visite.')+link('Mes bons','orders',{},'','bon'))
  const due = n => money(n/100)
  const fmt = n => String(n).replace('.',',')
  const rawPrice = new Intl.NumberFormat('fr-CA',{minimumFractionDigits:2,maximumFractionDigits:3})
  const rate = p => rawPrice.format(p.price) + (p.unit ? ' / '+p.unit : '')
  const valuation = p => !piece(p) || p.version ? money(p.price)+(p.unit ? ' / '+p.unit : '') : rate(p)
  const visitTag = v => fmtDate(v.date)+' · '+v.start
  const visitLink = (o,v) => link('Bon '+o.number,'order',{order:o.id,...(v?{visit:v.id}:{})},'small','bon')
  const recipient = o => [...new Set(visits(o).flatMap(v=>v.userIds))]
  function chooseOrder(routeName,os) {
    return box(h('Choisir un bon')+(os.length ? os.map(o =>
      link(o.number+' · '+(O.client(o.clientId)?.name||'')+' · '+o.title,routeName,{order:o.id},'cat-nav','bon')).join('') :
      empty('Aucun bon accessible.')+link('Créer un bon','newOrder',{},'','add')))
  }
  // Les quantités prévues et le motif sont réservés à la consultation interne.
  function visitQuantities(l) {
    if (l.version!=='visite-v1') return ''
    if(l.extra&&l.unit==='km'&&O.visit(l.visitId)?.roadPlan?.basis==='office-out-x2')
      return sub('Km depuis le bureau CDQ · '+fmt(l.qty)+' km')
    const actual=l.adjustment?.originalQty??l.qty
    return sub('Prévu · '+fmt(l.plannedQty)+' '+l.unit+' · '+(l.ref.startsWith('P')?'Remis':'Réalisé')+
      ' · '+fmt(actual)+' '+l.unit)+(l.reason?sub('Motif · '+l.reason):'')
  }
  function listLine(l,extra='',showMoney=true) {
    return '<div class="cat-line">'+split('<div><strong>'+e(l.name)+'</strong>'+sub([l.ugs||'UGS à confirmer',l.detail].filter(Boolean).join(' · '))+'</div>',
      badge(fmt(l.qty)+' '+l.unit))+(showMoney && office()?split(sub(valuation({...l,id:l.ref})),
      '<b class="amount">'+e(due(cents(l.price,l.qty)))+'</b>'):'')+visitQuantities(l)+extra+'</div>'
  }
  // Les références de visite viennent de la session, pas du catalogue autonome.
  // Une session expirée laisse les anciens libellés lisibles, sans autoriser une préparation.
  const visitCard = l=>visibleReferences().find(p=>p.id===l.ref&&p.sku===l.ugs&&
    p.unit===l.unit&&p.name===l.name&&p.detail===l.detail)
  const lineGroup = l=>{
    const card=l.version==='visite-v1'?visitCard(l):refItem(l.ref)
    return card?grouping(card):''
  }
  const combo = (o,l) => {
    const p = ['CDQ-CAL-FLAT','CDQ-CAL-EXTRA'].includes(l.ref) && o.kind==='calibration' ? {id:l.ref,sku:l.ugs,family:'Étalonnage',unit:l.unit} : l.version==='visite-v1'?visitCard(l):refItem(l.ref)
    if(l.version==='visite-v1' && (!p||!rateFor(p)||office()&&!(l.price>0)||
      !(l.plannedQty>0&&l.qty>0)||l.qty!==l.plannedQty&&!plain(l.reason)))return false
    const v = O.visit(l.visitId)
    return !!(p && v && v.orderId === o.id && v.date === l.date && allowed(p,O.client(o.clientId)) &&
      l.clientId === o.clientId && (!restriction(p) || l.version) && l.unit && l.ugs && Number.isFinite(l.price) && l.price >= 0 && (l.price || l.version || l.adjustment))
  }
  O.charges = (orderId,visitId) => {
    const o = orders().find(o=>o.id===orderId)
    if (!o) return {total:0,lines:[],pending:0}
    const lines = orderLines(o).filter(l=>!visitId||l.visitId===visitId)
      .map(l=>({...l,total:cents(l.price,l.qty)/100}))
    return {total:total(lines)/100,lines,pending:lines.filter(l=>!combo(o,l) || !l.version).length}
  }

  // Catalogue. Recherche locale et accents tolérés, lecture préalable sans
  // création de mouvement d’inventaire ou d’écriture de facturation.
  let filter = {}
  const filterKey = (p,o,q,v) => [who().id,office(),o?.id,q?.id,v?.id,p.stock].join('|')
  function canBrowse(p,c,o) {
    if (o) return allowed(p,c)
    if (office() || !contract(p)) return true
    return orders().some(o=>allowed(p,O.client(o.clientId)))
  }
  // Ces références restent en mémoire dans la session qui les a obtenues.
  // Elles ne sont jamais ajoutées à CDQPrices, aux données chiffrables ou à la file.
  let currentRef=null
  function receiveReferences(session){
    if(!Array.isArray(session?.references) || session.references.length>1000 ||
       !['terrain','bureau'].includes(session.role) || !session.actor || !session.space ||
       !(session.expiresAt>Date.now())) {currentRef=null;return}
    if(currentRef?.lease===session.references && currentRef.actor===session.actor &&
       currentRef.space===session.space && currentRef.role===session.role &&
       currentRef.expiresAt===session.expiresAt&&currentRef.rates===session.charges3065)return
    const {actor,space,role,expiresAt}=session
    const rows=[], keys=new Set()
    for(const p of session.references){
      if(!p || !/^[PS]\d{3}$/.test(p.id) || keys.has(p.id) ||
        Object.keys(p).length!==6 ||
        !['id','name','family','detail','unit','sku'].every(k=>typeof p[k]==='string' && p[k].length<=1000) ||
        !p.name.trim() || !p.family.trim() || !p.sku.trim() ||
        (role==='terrain' && /^ALCOA\b/i.test(p.family))) {currentRef=null;return}
      keys.add(p.id)
      rows.push(Object.freeze({id:p.id,name:p.name,family:p.family,sku:p.sku,detail:p.detail,unit:p.unit}))
    }
    currentRef={actor,space,role,expiresAt,rows,lease:session.references,rates:session.charges3065}
  }
  Object.defineProperty(window,'cdqOneReferences3028',{value:receiveReferences})
  function visibleReferences(){
    const m=currentRef, s=O.remoteScope?O.remoteScope():O.remote()?.scope
    if (!s || !m || m.expiresAt<=Date.now() || m.actor!==s.actor || m.role!==s.role ||
        m.space!==s.space || who()?.id!==s.actor || office()!==(s.role==='bureau')) return []
    return m.rows
  }

  // Cette capacité vient de la session authentifiée et expire avec elle.
  // Le Terrain ne reçoit que les identifiants des tarifs admissibles.
  const sessionRate=card=>{
    const rate=currentRef?.rates?.[card.id]
    if(!card.unit)return false
    return office() ? Number.isFinite(rate)&&rate>0&&Number.isSafeInteger(milli(rate))&&
      Math.abs(rate*1000-milli(rate))<1e-6&&rate : rate===true
  }
  O.commerceReady=()=>visibleReferences().some(sessionRate)
  const rateFor=card=>visibleReferences().length&&sessionRate(card)
  const unavailableRates=()=>O.sync?.serviceMessage?.('charges3065')||
    'Le service de tarification des bons est indisponible pour cette session.'
  const requireRates=()=>check(O.commerceReady(),unavailableRates())
  const rateWarning=()=>O.commerceReady()?'':warn(unavailableRates()+' Les lignes enregistrées restent en consultation.')
  O.roadCost=(price,km)=>cents(price,km)/100
  O.roadRates=()=>office()?visibleReferences().filter(p=>p.family==='Déplacements'&&p.unit==='km'&&rateFor(p))
    .map(p=>({id:p.id,sku:p.sku,name:p.name,price:rateFor(p)})):[]
  const canChange=(o,v)=>o&&v&&o.status==='open'&&v.orderId===o.id&&O.canSee(o.id)&&
    (office()||v.userIds.includes(who().id))&&!O.signed(o.id,v.id)&&!invoices(o).length
  function receiptGap(o,v,line){
    const m=v.delivery
    if(!m?.receipts?.length||line.version!=='visite-v1'||line.stock||!line.ref?.startsWith('P'))return
    const key=s=>s.trim().normalize('NFC').toUpperCase()
    const names=[line.ugs,line.name].filter(Boolean).map(key)
    const items=m.items.map((x,i)=>names.includes(key(x.name))?i:-1).filter(i=>i>=0)
    if(items.length!==1)return
    const i=items[0],qty=m.receipts.reduce((n,r)=>n+r.delivered[i],0)
    if(qty!==line.qty)return {qty,reference:m.reference}
  }
  O.deliveryGaps=(o,v)=>{
    if(!v?.delivery?.receipts?.length||!canChange(o,v))return ''
    return orderLines(o,v).map(line=>{
      const gap=receiptGap(o,v,line)
      if(!gap)return ''
      return warn((line.ugs||line.name)+' · '+fmt(line.qty)+' au bon, '+fmt(gap.qty)+' sur les reçus. Vérifie la quantité avant signature.')+
        link('Vérifier la quantité · '+(line.ugs||line.name),'catalog',{order:o.id,visit:v.id,ref:line.ref},'small','rename')
    }).join('')
  }
  act('useReceipt',el=>{
    const p=param(),{o,v}=ctx(p)
    check(el.isConnected&&canChange(o,v),'Rouvre la visite pour vérifier la remise.')
    const line=orderLines(o,v).find(l=>l.ref===p.ref),gap=line&&receiptGap(o,v,line)
    check(gap&&gap.qty>0&&gap.qty===Number(el.dataset.qty),'Les reçus ont changé. Rouvre la ligne.')
    field('actualQty').value=String(gap.qty)
    if(!value('qtyReason'))field('qtyReason').value='Quantité remise · '+gap.reference
    for(const name of ['actualQty','qtyReason'])field(name).dispatchEvent(new Event('input',{bubbles:true}))
    field('qtyReason').focus()
  })
  function visitLineEditor(card,o,v){
    if(!canChange(o,v)||!card.unit)return sub(!card.unit?'Unité à valider par le Bureau.':'Choisis une visite ouverte pour ajouter cette référence.')
    const active=rateFor(card)
    const matches=orderLines(o,v).filter(l=>l.ref===card.id)
    const [saved]=matches
    if(matches.length>1||saved&&(saved.version!=='visite-v1'||saved.stock||!visitCard(saved)))return sub('Cette ligne existante doit être vérifiée au Bureau.')
    const gap=saved&&receiptGap(o,v,saved)
    const rate=saved?.price??active
    return '<div class="stack" data-line-editor>'+
      (!active?warn('Consultation seulement. '+(O.commerceReady()?'Aucun tarif confirmé pour cette référence.':unavailableRates())+
        ' La saisie reste en brouillon sur cet appareil.'):
       office()?sub('Tarif convenu · '+money(rate)+' / '+card.unit):sub('Le tarif est appliqué par le Bureau.'))+
      (saved?sub('Quantité initiale · '+fmt(saved.plannedQty)+' '+card.unit):'')+
      (gap&&active?(gap.qty?button('Reprendre la quantité remise · '+fmt(gap.qty),'useReceipt',{qty:gap.qty},'small','list'):
        warn('Aucune unité remise. Si cette ligne ne doit pas être facturée, indique le motif puis retire-la.')):'')+
      input('actualQty',saved?(piece(card)?'Quantité remise':'Quantité réalisée'):'Quantité prévue',saved?.qty??1,'inputmode="decimal" maxlength="10"')+
      (saved?input('qtyReason','Motif si quantité différente ou retrait',saved.reason||'','maxlength="240"'):'')+
      (active?row(button(saved?'Enregistrer la quantité':'Ajouter au bon','jobLine',{},'primary','save')+
       (saved?button('Retirer','jobLine',{remove:'1'},'danger','delete'):'')):'')+'</div>'
  }
  act('jobLine',async el=>{
    const p=param(),{o,v,c}=ctx(p)
    const card=visibleReferences().find(r=>r.id===p.ref)
    requireRates()
    check(el.isConnected&&card&&canChange(o,v)&&canBrowse(card,c,o),'Rouvre la visite et vérifie ton accès.')
    check(rateFor(card),'Aucun tarif confirmé pour cette référence. La saisie reste en brouillon.')
    const matches=orderLines(o,v).filter(l=>l.ref===card.id),remove=el.dataset.remove==='1'
    const [saved]=matches
    check(matches.length<=1&&(!saved||saved.version==='visite-v1'&&!saved.stock&&visitCard(saved)),
      'Ligne verrouillée ou en double. Vérifie cette référence au Bureau.')
    const qty=remove?0:decimal(value('actualQty'),99999,false,['pcs','unité','chaque'].includes(card.unit))
    const reason=value('qtyReason')
    check(reason.length<=240,'Limite le motif à 240 caractères.')
    check(!saved||qty===saved.plannedQty||reason,'Indique pourquoi la quantité change ou pourquoi tu retires la ligne.')
    if(remove){
      const prior=JSON.stringify(saved),actor=who().id
      if(!saved||!await confirmAsk('Retirer du bon ?',card.name+' · '+reason))return
      check(el.isConnected&&who().id===actor&&O.order(o.id)===o&&O.visit(v.id)===v&&
        canChange(o,v)&&orderLines(o,v).includes(saved)&&JSON.stringify(saved)===prior&&
        visitCard(saved)&&rateFor(card),'La visite a changé.')
      db().lines=db().lines.filter(l=>l!==saved)
    }else if(saved)Object.assign(saved,{qty,reason,...audit()})
    else add('lines',{id:uid('ln'),orderId:o.id,visitId:v.id,clientId:o.clientId,date:v.date,ref:card.id,
      name:card.name,detail:card.detail,ugs:card.sku,unit:card.unit,qty,plannedQty:qty,reason:'',
      price:office()?rateFor(card):0,version:'visite-v1',...audit()})
    await save(o.number+' · '+card.sku+' · '+(remove?'Retrait':fmt(qty)+' '+card.unit)+(reason?' · '+reason:''),{form:el.closest('[data-line-editor]')})
    go('lines',{order:o.id,visit:v.id})
    toast('Lignes du bon enregistrées sur cet appareil.')
  })
  function catalog(args) {
    const {o,v,c,q,date} = ctx(args)
    if ((args.quote&&args.visit) || (args.order&&!o) || (args.visit&&!v) || (args.quote&&(!q||!office()))) return blocked()
    const back = q ? link('Soumission','quotes',{order:o.id,quote:q.id},'small','opportunities') :
      v ? link('Lignes du bon','lines',{order:o.id,visit:v.id},'small','list') :
      o ? visitLink(o,v) : args.stock ? link('Stock','inventory',{},'small','inventory') : ''
    const scope = q ? {order:o.id,quote:q.id} : v ? {order:o.id,visit:v.id} :
      o ? {order:o.id} : args.stock ? {stock:'1'} : {}
    const heading = o ? split('<div>'+h(c.name)+sub([o.number,q?'Estimation':v?visitTag(v):'Choisir une visite',c.account].filter(Boolean).join(' · '))+'</div>',back) : back
    const onglets = !o && !q && !v ? '<div class="tabs">'+link('Catalogue','catalog',{},'small primary','catalogue')+link('Stock','inventory',{},'small','inventory')+'</div>' : ''
    const visible = visibleReferences()
    const titles=visible.filter(i=>canBrowse(i,c,o)&&(!args.stock||piece(i)))
    if(args.ref) {
      const card=titles.find(p=>p.id===args.ref)
      if (card) return wrap(heading+box(link('Revenir aux résultats','catalog',scope,'small ghost','back')+
        row(icon(piece(card)?'inventory':'catalogue',44)+h(card.name))+
        sub(card.sku+' · '+card.family)+sub(card.detail)+(card.unit?badge(card.unit):'')+
        (o&&v&&!q?visitLineEditor(card,o,v):sub('Consulte cette référence depuis une visite pour l’ajouter au bon.'))))
    }
    if (args.ref) {
      const item=refItem(args.ref)
      if (!item || !canBrowse(item,c,o)) return rateWarning()+blocked()
      return wrap(heading+itemDetails(priceFor(args.ref,c,date),{o,v,c,q,date,scope},args))
    }
    const key = filterKey(args,o,q,v)
    if (filter.key !== key) filter={key,query:'',kind:args.stock?'P':'',family:'',state:'',page:0}
    const list = items().filter(i => canBrowse(i,c,o) && (!args.stock || piece(i)))
      .map(i => tariff(i,arr('tariffs'),c,date)).concat(titles.filter(i=>!refItem(i.id)))
    const families = [...new Set(list.map(i=>i.family))].sort((a,b)=>a.localeCompare(b,'fr'))
    const menu = entries => entries.map(([value,label,selected])=>choose(value,label,selected)).join('')
    const fields = input('query','Nom, modèle, UGS ou description',filter.query,
      'type="search" autocomplete="off" placeholder="Ex. 108MAUN, trolley, 02-5026"')+
      '<details class="cat-categories"'+(window.innerWidth>600||filter.family||filter.kind||filter.state?' open':'')+'><summary>Type et famille</summary><div class="cat-filters">'+(!args.stock?select('kind','Type',menu([['','Tous'],['P','Pièces',filter.kind],['S','Services',filter.kind]])):'')+
      select('family','Famille',choose('','Toutes')+families.map(f=>choose(f,f,filter.family)).join(''))+
      ''+'</div></details>'
    O.after(()=>{
      function refresh() {
        const rows=list.filter(p=>(!filter.kind||p.id[0]===filter.kind) && (!filter.family||p.family===filter.family)
          && (filter.state==='review' ? !!p.note : filter.state==='check' ? !p.note && !!restriction(p) :
            filter.state==='usable' ? !restriction(p) : filter.state==='custom' ? custom(p) : true) && matches(p,filter.query))
        const pageSize=18
        filter.page=Math.max(0,Math.min(filter.page,Math.ceil(rows.length/pageSize)-1))
        const start=filter.page*pageSize
        field('count').textContent=rows.length+' résultat'+(rows.length!==1?'s':'')+(rows.length>pageSize?' · '+(start+1)+' à '+Math.min(start+pageSize,rows.length):'')
        field('items').innerHTML=rows.length?rows.slice(start,start+pageSize).map(p=> {
          const consult=titles.includes(p), fail=restriction(p)
          const card='<div class="cat-result-top">'+icon(piece(p)?'inventory':'catalogue',34)+
            '<div><strong>'+e(p.name)+'</strong>'+sub([consult?p.id:custom(p)?'CDQ':p.id,p.sku||'Sans UGS',p.family].join(' · '))+'</div></div>'+
            (p.detail?'<div class="cat-desc">'+e(p.detail)+'</div>':'')+
            '<div class="cat-result-bottom">'+badge(consult?(v&&rateFor(p)?'Disponible':'Consultation'):p.upcoming?'À venir':fail?(p.note?'À vérifier':'À préciser'):(p.version?'Confirmé':'Relevé'),consult?'accent':fail?'warn':p.version?'good':'accent')+
            (!consult&&office()?'<b class="amount">'+e(valuation(p))+'</b>':'')+'</div>'
          return '<button type="button" class="cat-result" data-act="catView" data-ref="'+e(p.id)+'">'+card+'</button>'
        }).join(''):empty('Aucun résultat pour ces critères.')
        field('pager').innerHTML=(start?button('Précédent','catPage',{dir:'-1'},'small','back'):'')+
          (start+pageSize<rows.length?button('Suivant','catPage',{dir:'1'},'small'):'')
      }
      for (const k of ['query','kind','family','state']) field(k)?.addEventListener(k==='query'?'input':'change',event=>{
        // La recherche est mémorisée dans filter. Une sélection de filtre ne
        // constitue pas une saisie de données et ne retarde pas la relève.
        delete event.target.dataset.teamEdit
        filter[k]=value(k)
        if (k==='kind') {filter.family='';field('family').value=''}
        if (k==='family' && field('kind')) {filter.kind='';field('kind').value=''}
        filter.page=0; refresh()
      })
      refresh()
    })
    return wrap(heading+onglets+box(fields+split('<strong role="status" id="cat-count"></strong>',
      row(button('Effacer','catReset',{},'small ghost','refresh')+
        (office()&&source.length?link(args.stock?'Nouvelle pièce':'Nouvelle fiche','newItem',scope,'small','add'):'')))+
      sub(visible.length?(O.commerceReady()?(v?'Choisis une référence pour cette visite.':'Ajoute les pièces et services depuis un bon de travail.'):'Consultation seulement. '+unavailableRates()):unavailableRates()))+
      '<div id="cat-items" class="cat-results"></div><div class="row" id="cat-pager"></div>')
  }
  route('catalog','Pièces et services','catalogue',catalog)
  act('catReset',()=>{filter={};O.redraw()})
  act('catPage',el=>{filter.page+=Number(el.dataset.dir);O.redraw();field('count')?.scrollIntoView({block:'start'})})
  act('catView',el=>go('catalog',{...param(),ref:el.dataset.ref}))
  const skuKey = s => plain(s).normalize('NFC').toUpperCase().replace(/\s+/g,'')
  function checkSku(sku,except) {
    const key=skuKey(sku)
    check(key && key!=='SKU' && sku.length<=110 && /[\p{L}\p{N}]/u.test(key),'Précisez une UGS valide.')
    check(!items().some(p=>p.id!==except && skuKey(p.sku)===key) &&
      !arr('tariffs').some(t=>t.ref!==except && skuKey(t.sku)===key),
      'UGS déjà utilisée par une autre fiche. Ouvrez la fiche existante pour modifier son tarif.')
  }
  function checkDate(day) {
    check(/^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) &&
      new Date(day).toISOString().slice(0,10)===day,'Indiquez une date d’effet valide.')
  }
  const familiesOf = kind => [...new Set(source.filter(p=>p.id[0]===kind && !contract(p))
    .map(p=>p.family))].sort((a,b)=>a.localeCompare(b,'fr'))
  const unitsOf = (kind,family) => kind==='P' ? ['pcs'] :
    [...new Set(source.filter(p=>p.family===family&&p.unit).map(p=>p.unit))]
  const defaults={P:'Divers',S:'Autres services'}
  const newScope = p => p.stock ? {stock:'1'} : p.order ? {order:p.order,visit:p.visit,quote:p.quote} : {}
  const dirtyItem = () => document.querySelector?.('#cat-new[data-dirty],#cat-request[data-dirty],#cat-offer[data-dirty],#cat-reply[data-dirty]')
  const previousGuard=O.guard
  O.guard=()=>{
    if(previousGuard?.()===false) return false
    const form=dirtyItem()
    if(!form||form.dataset.draftReady) return true
    if(!window.confirm('Quitter sans enregistrer cette fiche ?')) return false
    return true
  }
  window.addEventListener?.('beforeunload',event=>{
    if(dirtyItem()) {event.preventDefault();event.returnValue=''}
  })
  route('newItem','Nouvelle fiche','catalogue',args=>{
    if(!office()) return blocked()
    const scope=newScope(args)
    const kind=select('kind','Type',choose('P','Pièce')+(args.stock?'':choose('S','Service')))
    O.after(()=>{
      const form=field('new')
      const unitOptions=()=>{
        field('unit').innerHTML=unitsOf(value('kind'),value('family')).map(u=>choose(u,u)).join('')
        field('hint').textContent=value('kind')==='P' ?
          'Pour recevoir la pièce, ouvrez ensuite « Voir le stock ».' :
          value('family')==='Déplacements' ? 'Le choix « unité » correspond à un forfait de déplacement.' :
          'Les services ne créent aucun mouvement de stock.'
      }
      const familyOptions=()=>{
        const k=value('kind')
        field('family').innerHTML=familiesOf(k).map(f=>choose(f,f,defaults[k])).join('')
        unitOptions()
      }
      field('kind').onchange=familyOptions
      field('family').onchange=unitOptions
      form.oninput=event=>{
        form.dataset.dirty='1'
        if(event.target!==field('validated')) field('validated').checked=false
      }
      familyOptions()
    })
    return wrap('<div id="cat-new" class="stack">'+
      split(link('Retour au catalogue','catalog',scope,'small ghost','back'),badge('Bureau'))+
      grid(box(row(icon('catalogue',35)+h('Identification'))+
        grid(kind+select('family','Famille',''))+
        input('name','Désignation','','maxlength="160" autocomplete="off"')+
        input('sku','UGS unique','','maxlength="110" spellcheck="false" autocomplete="off"')+
        input('detail','Description courte (facultative)','','maxlength="500"')+
        sub('Le nom, le code et la description faciliteront la recherche sur le terrain.'))+
        box(row(icon('price',35)+h('Tarif général'))+
          grid(input('price','Prix unitaire en CAD','','inputmode="decimal" placeholder="0,000"')+
            select('unit','Unité',''))+
          input('from','Date d’effet',today(),'type="date"')+
          '<p id="cat-hint" class="muted cat-sub" role="status"></p>'+
          note('validated','J’ai vérifié l’UGS, l’unité, le prix et la date d’effet, y compris toute gratuité.')+
          button('Créer la fiche','catCreate',{},'','save')))+
      '</div>')
  })
  act('catCreate',async()=>{
    check(office() && O.current().name==='newItem','Création réservée au bureau.')
    const kind=value('kind'),family=value('family'),unit=value('unit'),from=value('from')
    const sku=value('sku'),name=value('name'),detail=value('detail')
    check((kind==='P'||(kind==='S'&&!param().stock)) && familiesOf(kind).includes(family) &&
      unitsOf(kind,family).includes(unit),'Vérifiez le type, la famille et l’unité.')
    check(name && name.length<=160 && detail.length<=500,'Indiquez la désignation de la fiche.')
    checkSku(sku)
    checkDate(from)
    const price=decimal(value('price'),999999,true)
    check(field('validated').checked,'Confirmez les renseignements avant de créer la fiche.')
    const scope=newScope(param()),form=field('new'),rev=db().revision
    if(!await confirmAsk('Créer '+name+' ?',sku+' · '+money(price)+' / '+unit+' dès le '+fmtDate(from)+
      '. La fiche sera visible dans le catalogue de l’équipe.')) return
    check(form.isConnected && office() && rev===db().revision,'Le dossier a changé. Vérifiez la fiche.')
    const id=uid(kind+'CDQ')
    add('customItems',{id,family,name,detail,sku,price,unit,from,...audit()})
    await save('Nouvelle fiche · '+sku)
    delete form.dataset.dirty
    filter={}
    toast('Fiche enregistrée.')
    go('catalog',{...scope,ref:id})
  })
  const countUnit = u => ['pcs','unité','chaque'].includes(u)
  const relevantHours = (p,t,o,v) => p.unit==='km' ? (officeRoadBasis3079(db(),o,v)?.qty??t.km) :
    p.unit!=='h' ? null : (p.family==='Déplacements' ? t.travel : t.minutes-t.travel-(t.internal||0))/60
  const grouping = p => p.family==='Déplacements' ? (p.unit==='h'?'route':p.unit==='km'?'km':'forfait') :
    p.unit==='h' && ['Impartition','Main-d’œuvre'].includes(p.family)?'travail':''
  const isDraft = (o,q) => office() && q && ['asked','draft'].includes(q.status) && o.status!=='closed'
  const pickStock = (p,old) => select('source','Provenance',
    choose('','Hors stock',old)+places().map(l=>choose(l.id,l.name+' · '+stock(p.id,l.id)+' disponible(s)',old)).join(''))
  function itemDetails(p,{o,v,c,q,date,scope},args) {
    const history=arr('tariffs').filter(t=>t.ref===p.id && (!t.clientId || !c || t.clientId===c.id))
    const previous = q ? q.lines.find(l=>l.ref===p.id) : v && hasCharge(o,v,p)
    const fail=restriction(p)
    const panel=box(split(badge(p.family+' · '+(custom(p)?'CDQ':p.id)),link('Revenir aux résultats','catalog',scope,'small ghost','back'))+
      row(icon(piece(p)?'inventory':'catalogue',44)+h(p.name))+sub(p.detail)+
      split(sub(p.sku?'UGS '+p.sku:'UGS absente'),office()?'<strong class="amount">'+e(valuation(p))+'</strong>':badge(p.unit||'Unité à vérifier'))+
      (p.version?sub('Confirmé en CAD dès le '+fmtDate(p.from)+(p.custom?' pour ce client':'')):custom(p)?sub('Créée au bureau'):
        sub('Relevé Zoho · photo '+p.photos+(office()&&piece(p)?' · devise à confirmer':'')))+
      (fail?warn(fail):'')+
      (piece(p)?link('Voir le stock','inventory',{ref:p.id},'small','inventory'):''))
    let form=''
    if (v || q) {
      if (!(q ? isDraft(o,q) : editable(o,v))) form=box(sub('Cette intervention est en lecture seule.'))
      else if (previous) form=box(h('Ligne déjà présente')+sub('Le prix enregistré sur la ligne est conservé.')+
        listLine(previous)+row(input('qty','Quantité totale',previous.qty,'inputmode="decimal"')+
          button('Modifier la quantité','catSet',{id:previous.id},'','save')+
          button('Retirer','catRemove',{id:previous.id},'danger','delete')))
      else if (!fail) {
        const expected = v && relevantHours(p,O.totals(o.id,v.id),o,v)
        const fromOffice=p.unit==='km'&&v&&officeRoadBasis3079(db(),o,v)
        const suggest = expected>0 ? button('Reprendre '+fmt(+expected.toFixed(3))+' '+p.unit+(fromOffice?' depuis le bureau CDQ':' réels'),'catActual',{},'small','time'):''
        form=box(h(q?'Ajouter à la soumission':'Ajouter à la visite')+
          input('qty','Quantité en '+p.unit,countUnit(p.unit)?1:'','inputmode="decimal" placeholder="0"')+suggest+
          (suggest?sub('Total de la visite. Vérifiez la répartition entre les différents taux.'):'')+
          (piece(p)&&!q?pickStock(p,''):'')+
          (p.family==='Déplacements'?sub('Le kilométrage est compté une seule fois par trajet et par véhicule.'):'')+
          button(q?'Ajouter au devis':'Ajouter au bon','catAdd',{},'','add'))
      }
    } else if (!args.stock && !fail) {
      const list=orders().filter(b=>b.status==='open' && allowed(p,O.client(b.clientId)))
        .flatMap(b=>visits(b).filter(x=>editable(b,x)).map(x=>[x,b]))
      form=list.length?box(h('Utiliser sur un bon')+
        select('pick','Visite',choose('','Sélectionner une visite')+list.map(([x,b])=>choose(x.id,b.number+' · '+O.client(b.clientId).name+' · '+visitTag(x))).join(''))+
        button('Saisir la quantité','catPick',{},'','bon')):box(sub('Aucune visite modifiable pour ce produit.')+link('Voir les bons','orders',{},'small','bon'))
    }
    const admin = office()?box('<details><summary>Tarifs et historique · '+history.length+'</summary><div class="stack">'+
      sub('Les changements ne modifient ni les bons ni les soumissions déjà enregistrés.')+
      history.slice().reverse().map(t=>'<div class="cat-line"><b>'+e(fmtDate(t.from)+' · '+money(t.price)+' / '+t.unit)+'</b>'+
      sub((t.clientId?O.client(t.clientId)?.name:'Tarif général')+' · '+t.sku+' · '+t.reason)+'</div>').join('')+
      sub('Source · '+refItem(p.id).name+' · '+(refItem(p.id).sku||'UGS absente')+' · '+rate(refItem(p.id)))+
      input('name','Désignation',p.name,'maxlength="160"')+
      input('sku','UGS exacte',p.sku,'maxlength="110"')+
      grid(input('price','Prix en CAD',p.price,'inputmode="decimal"')+
        select('unit','Unité',choose('','Préciser')+(piece(p)?['pcs']:['unité','chaque','h','km','pcs']).map(u=>choose(u,u,p.unit)).join('')))+
      input('from','Date d’effet',date,'type="date"')+
      select('account','Portée',choose('','Tarif général'+(contract(p)?' · '+contract(p):''))+
        arr('clients').filter(a=>allowed(p,a)).map(a=>choose(a.id,a.name+' · '+(a.site||''),c?.id)).join(''))+
      input('reason','Référence de l’entente ou motif','','maxlength="220"')+
      note('validated','J’ai vérifié la référence, les unités, le montant et la date d’effet, y compris toute gratuité.')+
      button('Enregistrer le tarif','catRate',{},'','save')+'</div></details>'):''
    return grid('<div class="stack">'+panel+admin+'</div>'+form)
  }
  act('catPick',()=>{
    const v=O.visit(value('pick'))
    check(v && editable(O.order(v.orderId),v),'Sélectionnez une visite.')
    go('catalog',{order:v.orderId,visit:v.id,ref:param().ref})
  })
  act('catRate',async()=>{
    const p=refItem(param().ref)
    check(office()&&p,'Accès réservé au bureau.')
    const from=value('from'),reason=value('reason'),name=value('name'),sku=value('sku'),unit=value('unit'),clientId=value('account')
    const price=decimal(value('price'),999999,true)
    check(name&&sku&&sku.toUpperCase()!=='SKU'&&unit&&from&&reason&&field('validated').checked,'Complétez et confirmez les données du tarif.')
    check(!clientId || (O.client(clientId) && allowed(p,O.client(clientId))),'Entente incompatible avec le site.')
    check(!p.unit || p.unit===unit,'La modification d’une unité déjà définie exige une référence distincte.')
    checkDate(from)
    check(!custom(p) || from>=p.from,'Le tarif ne peut précéder la date d’effet de la fiche.')
    checkSku(sku,p.id)
    if (!await confirmAsk('Confirmer ce tarif de '+money(price)+' ?','Date d’effet du '+fmtDate(from)+'. Les anciennes lignes seront conservées.')) return
    add('tariffs',{id:uid('tar'),ref:p.id,name,sku,unit,price,from,clientId,reason,...audit()})
    await save('Tarif confirmé · '+p.id)
    toast('Tarif enregistré.')
    O.redraw()
  })
  act('catActual',()=>{
    const {v,o,c,date}=ctx(param())
    check(editable(o,v),'Visite verrouillée.')
    const qty=relevantHours(priceFor(param().ref,c,date),O.totals(o.id,v.id),o,v)
    check(qty>0,'Aucune quantité réelle enregistrée.')
    field('qty').value=fmt(+qty.toFixed(3))
  })
  function lineEditor() {
    const p=param()
    const {o,c,q,v,date}=ctx(p)
    check(o && (p.quote ? isDraft(o,q) : editable(o,v)),'La visite ou la soumission ne peut plus être modifiée.')
    const card=priceFor(p.ref,c,date)
    check(allowed(card,c),'Entente incompatible avec cette compagnie.')
    const lines=q?q.lines:db().lines
    const line=lines.find(l=>l.ref===card.id && (q || (l.orderId===o.id && l.visitId===v.id)))
    const done=()=>q?go('quotes',{order:o.id,quote:q.id}):go('lines',{order:o.id,visit:v.id})
    return {o,c,q,v,date,card,lines,line,done}
  }
  function moveStock(ref,qty,from,to,reason,lineId='') {
    check(qty>0 && Number.isInteger(qty) && (from || to) && from!==to,'Vérifiez les emplacements et la quantité.')
    check(!from || stock(ref,from)>=qty,'Stock insuffisant à cet emplacement.')
    add('stock',{id:uid('mov'),ref,qty,from,to,reason,lineId,...audit()})
  }
  function verifyCoverage(o,v,card,qty,editing) {
    const group=grouping(card)
    if (!group) return
    const others=orderLines(o,v).filter(l=>l.id!==editing).map(l=>({...l,group:lineGroup(l)}))
    check(!others.some(l=>l.group==='forfait'&&['route','km'].includes(group) || group==='forfait'&&['route','km'].includes(l.group)),
      'Le transport est déjà couvert sur cette visite. Retirez la ligne incompatible.')
    const used=others.filter(l=>l.group===group).reduce((n,l)=>n+milli(l.qty),0)
    const actual=relevantHours(card,O.totals(o.id,v.id),o,v)
    if (group==='forfait') check(qty===1,'Un seul forfait par visite.')
    else check(used+milli(qty)<=milli(actual),'Saisissez d’abord les heures ou trajets réels. Le cumul dépasse le temps ou les kilomètres disponibles.')
  }
  act('catAdd',async()=>{
    const {o,q,v,date,card,lines,line,done}=lineEditor()
    check(!line,'Déjà ajouté. Modifiez la quantité existante.')
    check(!restriction(card),'La fiche doit être confirmée au bureau.')
    const qty=decimal(value('qty'),99999,false,countUnit(card.unit))
    const source=!q && piece(card) ? value('source') : ''
    check(!source||places().some(l=>l.id===source),'Emplacement indisponible.')
    if (!q) verifyCoverage(o,v,card,qty)
    const next = {id:uid('ln'),orderId:o.id,clientId:o.clientId,visitId:v?.id||'',ref:card.id,
      name:card.name,detail:card.detail,ugs:card.sku,qty,unit:card.unit,price:card.price,date,
      version:card.version||'',stock:source,...audit()}
    if(source) moveStock(card.id,qty,source,'',o.number,next.id)
    lines.push(next)
    if(q) q.status='draft'
    await save('Ajout '+card.id+' · '+o.number)
    done()
  })
  for (const remove of [true,false]) act(remove?'catRemove':'catSet',async el=>{
    const {o,line,q,v,lines,done}=lineEditor()
    check(line && line.id===el.dataset.id,'Ligne introuvable ou déjà retirée.')
    const qty=remove?0:decimal(value('qty'),99999,false,countUnit(line.unit))
    if(remove && !await confirmAsk('Retirer cette ligne ?',line.name)) return
    if (!q && !remove) verifyCoverage(o,v,refItem(line.ref),qty,line.id)
    const delta=qty-line.qty
    if(line.stock && delta) moveStock(line.ref,Math.abs(delta),delta>0?line.stock:'',delta<0?line.stock:'',o.number,line.id)
    if(remove) lines.splice(lines.indexOf(line),1)
    else line.qty=qty
    if(q) q.status='draft'
    await save((remove?'Retrait ':'Quantité ')+line.ref+' · '+o.number)
    done()
  })
  route('lines','Pièces et services','catalogue',p=>{
    if(!p.order) return chooseOrder('lines',orders())
    const {o,c,v}=ctx(p)
    if(!o || (p.visit&&!v)) return blocked()
    const list=v?[v]:visits(o)
    const contents=list.map(x=>{
      const lines=orderLines(o,x)
      const canEdit=canChange(o,x)
      const scope={order:o.id,visit:x.id}
      return box(split(h(visitTag(x)),badge(canEdit?'Modifiable':'Verrouillée'))+
        (lines.map(l=>listLine(l,canEdit&&l.version==='visite-v1'?link('Modifier','catalog',{...scope,ref:l.ref},'small','rename'):'')).join('') ||
          empty('Aucune ligne pour cette visite.'))+
        O.deliveryGaps(o,x)+
        (canEdit?link('Ajouter une pièce ou un service','catalog',scope,'','add'):'')+
        (o.kind==='calibration'?sub('La livraison ne modifie pas le nombre de balances étalonnées. Pour une réparation imprévue, crée un appel de service distinct.'):'')+
        row(link('Travaux','work',scope,'small','note')+link('Continuer au rapport','report',scope,'small','report')+link('Heures','time',scope,'small','time')+link('Trajets','trips',scope,'small','move')))
    }).join('')
    return wrap(split(h(c.name),visitLink(o,v))+rateWarning()+
      row((v?link('Toutes les visites','lines',{order:o.id},'small','list'):'')+
        link('Soumissions','quotes',{order:o.id,...(v&&(office()||v.userIds.includes(who().id))?{visit:v.id}:{})},'small','opportunities')+
        (office()?link('Facturation','invoices',{order:o.id},'small','invoices'):''))+
      (contents?'<div class="grid2">'+contents+'</div>':empty('Planifiez une visite depuis le bon pour ajouter des lignes.')))
  })

  // Vue du stock physique. Un même véhicule peut être affecté à plusieurs
  // personnes, mais chaque mouvement compte une seule fois, par véhicule.
  O.vehicleStock=id=>{
    if(!office()||!id)return ''
    const vehicle=byId('vehicles',id)
    if(!vehicle||vehicle.active===false)return ''
    const counts=new Map()
    for(const m of arr('stock')){
      if(m.to!==id&&m.from!==id)continue
      const delta=(m.to===id?m.qty:0)-(m.from===id?m.qty:0)
      counts.set(m.ref,(counts.get(m.ref)||0)+delta)
    }
    const refs=new Map(visibleReferences().map(p=>[p.id,p]))
    const rows=[...counts].filter(([,qty])=>qty!==0).map(([id,qty])=>{
      const part=refItem(id)||refs.get(id)
      const label=part?[part.sku||id,part.name].join(' · '):id
      return split(sub(label),'<b>'+e(String(qty))+' pcs</b>')
    })
    return '<h3>'+e('Inventaire · '+vehicle.name)+'</h3>'+
      (rows.join('')||sub('Aucune pièce enregistrée dans ce véhicule.'))+
      sub('Les pièces restent dans le véhicule, même si le conducteur change.')
  }
  route('inventory','Pièces et services','inventory',p=>{
    if(!p.ref){
      const known=[...new Set(arr('stock').map(m=>m.ref))].map(id=>refItem(id)).filter(Boolean)
      return wrap('<div class="tabs">'+link('Catalogue','catalog',{},'small','catalogue')+link('Stock','inventory',{},'small primary','inventory')+'</div>'+box(h('Stock par emplacement')+sub('Seules les pièces avec mouvements sont affichées. Les quantités du relevé de prix ne sont pas des stocks.')+
        row(link('Rechercher une pièce','catalog',{stock:'1'},'','search')+
          (office()?link('Nouvelle pièce','newItem',{stock:'1'},'','add'):'')))+
        (known.length?'<div class="grid2">'+known.map(i=>box(split(h(i.name),badge(publicRef(i)))+
          places().map(l=>split(sub(l.name),'<b>'+stock(i.id,l.id)+'</b>')).join('')+
          link('Mouvements','inventory',{ref:i.id},'small','history'))).join('')+'</div>':empty('Aucun mouvement enregistré.')))
    }
    const item=refItem(p.ref)
    if (!item || !piece(item)) return blocked()
    const locations=places(), card=priceFor(item.id,null,today())
    const choices=locations.map(l=>choose(l.id,l.name)).join('')
    const reason = restriction(card)
    const head=box(split(h(card.name),badge(custom(card)?'CDQ':card.id))+sub([card.sku,card.detail].filter(Boolean).join(' · '))+
      locations.map(l=>split(sub(l.name),'<b>'+stock(card.id,l.id)+' pcs</b>')).join('')+
      row(link('Stock','inventory',{},'small','inventory')+link('Fiche complète','catalog',{ref:card.id},'small','catalogue')))
    const editor=reason?warn(reason):office()?box(h('Enregistrer un mouvement')+
      grid(select('from','Départ',choose('','Entrée externe')+choices)+select('to','Destination',choices+choose('','Sortie externe')))+
      input('qty','Quantité',1,'inputmode="numeric"')+input('reason','Motif ou référence','','maxlength="160"')+
      button('Confirmer le mouvement','catStock',{},'','move')):''
    const journal=arr('stock').filter(m=>m.ref===item.id).reverse().map(m=>
      '<div class="cat-line">'+split('<strong>'+e(place(m.from)+' → '+place(m.to))+'</strong>',badge(m.qty+' pcs'))+
      sub([new Date(m.at).toLocaleString('fr-CA'),byId('users',m.by)?.name,m.reason].join(' · '))+'</div>').join('')
    return wrap(grid('<div class="stack">'+head+editor+'</div>'+box(h('Historique')+(journal||empty('Aucun mouvement enregistré.')))))
  })
  act('catStock',async()=>{
    const p=refItem(param().ref), reason=value('reason')
    check(office()&&p&&piece(p)&&!restriction(priceFor(p.id,null,today())),'Vérification du bureau nécessaire.')
    const from=value('from'),to=value('to')
    check(reason && [from,to].every(id=>!id||places().some(v=>v.id===id)),'Précisez le motif et les emplacements.')
    const qty=decimal(value('qty'),99999,false,true)
    check(from!==to,'Sélectionnez des emplacements différents.')
    if(!await confirmAsk('Confirmer le mouvement de '+qty+' pcs ?',place(from)+' → '+place(to))) return
    moveStock(p.id,qty,from,to,reason)
    await save('Mouvement · '+p.id)
    toast('Mouvement enregistré.')
    O.redraw()
  })

  // Une demande vit sans bon. Un prospect reste attaché à sa demande et ne
  // devient jamais automatiquement un client, un dossier ou une balance.
  // Sur PC, « primary » indique un choix courant. Les actions prennent la
  // couleur normale du bouton jusqu'au survol ou à l'appui.
  const quoteAction = typeof platform !== 'undefined' && platform==='pc' ? '' : 'primary'
  const kinds={scale:'Balance neuve',installation:'Installation',repair:'Réparation',calibration:'Étalonnage',parts:'Pièces',service:'Service',other:'Autre projet'}
  const category=r=>kinds[r.kind||'scale']
  const identity=r=>r.prospect||O.effectiveContact(O.client(r.clientId))
  const specFields={
    contact:'Personne à joindre',email:'Courriel',phone:'Téléphone',type:'Objet de la demande',
    usage:'Travaux demandés',options:'Pièces et accessoires demandés',wanted:'Date souhaitée',
    load:'Produits à peser',dimensions:'Dimensions du plateau et unité',capacity:'Capacité maximale et unité',
    division:'Division',environment:'Environnement de travail',legal:'Usage légal pour le commerce',notes:'Notes pour le Bureau'
  }
  const requestRows=()=>arr('equipmentRequests').filter(x=>(office()||x.by===who().id)&&identity(x))
  // L’avis de création est immuable et transmis avec la demande. Une
  // réponse ultérieure ne change pas le bon d’origine.
  const supportsOrderRequests=()=>!O.team?.active||O.sync?.orderRequestsAllowed?.(O.remoteScope?.()||O.remote?.()?.scope)
  const supportsRequestVisits=()=>supportsOrderRequests()&&(!O.team?.active||O.sync?.requestVisitsAllowed?.(O.remoteScope?.()||O.remote?.()?.scope))
  const requestOrigin=r=>arr('notices').find(n=>n.page==='quotes'&&n.params?.equipment===r.id&&n.params.order&&!n.to.length)?.params
  const assignedVisit=(job,id)=>job&&id&&arr('visits').find(v=>v.orderId===job.id&&v.id===id&&(office()||v.userIds.includes(who().id)))
  function requestOrder(r){
    const origin=requestOrigin(r),o=origin&&O.order(origin.order)
    return o&&o.clientId===r.clientId&&O.canSee(o.id)?o:null
  }
  const offers=r=>office()?arr('equipmentOffers').filter(x=>x.requestId===r.id):[]
  const myOffer=r=>offers(r).find(o=>o.by===who().id)
  const finished=r=>offers(r).find(o=>o.status==='final')
  const requestState=r=>finished(r)?'Finalisée':offers(r).length?'En préparation':r.response?'Réponse du Bureau':office()?'À traiter':'Demandée'
  const requestLink=r=>'<div class="cat-line">'+split(link(identity(r).name+' · '+(r.spec.type||category(r)),'quotes',
    {equipment:r.id},'small','price'),badge(requestState(r)))+sub(category(r)+' · '+fmtDate(r.date))+'</div>'
  O.quoteInbox=()=>{
    if(!office())return ''
    const pending=requestRows().filter(r=>!finished(r)).reverse()
    return box(split(h('Soumissions à traiter · '+pending.length),link('Toutes les demandes','quotes',{},'small','price'))+
      pending.slice(0,4).map(requestLink).join(''))
  }
  function requestList(){
    const list=requestRows().reverse().sort((a,b)=>Number(!!finished(a))-Number(!!finished(b)))
    return box(split(h(office()?'Demandes du terrain':'Mes demandes'),link('Nouvelle demande','quotes',{equipment:'new'},quoteAction,'add'))+
      (list.length?list.map(requestLink).join(''):sub('Une soumission peut être demandée sans numéro de bon.')))
  }
  const teamConfirmed=()=>{
    const m=O.remoteState()
    return O.team.active&&O.team.status()==='synced'&&!m.pending&&!m.reload&&!m.dirty
  }
  O.paintRequest=()=>{
    const status=field('receipt')
    if(!status)return
    const ok=teamConfirmed()
    status.textContent=ok?(office()?'Version synchronisée avec l’équipe.':'Demande déposée au Bureau.') :
      ['blocked','conflict','denied'].includes(O.team.status())?'Transmission à vérifier dans Sauvegardes. La copie locale est conservée.':
        'Enregistré sur cet appareil. Confirmation de l’équipe en attente.'
    const exportButton=field('clientPDF')
    if(exportButton)exportButton.disabled=!ok
  }
  const memo=(key,label,initial='')=>'<label class="field">'+e(label)+'<textarea id="cat-'+key+'" maxlength="500" rows="3">'+e(initial)+'</textarea></label>'
  const qButton=(id,label)=>'<button type="button" class="btn small" id="cat-'+id+'">'+e(label)+'</button>'
  let lead=null
  O.fromLead=info=>{
    lead={id:uid('projet'),actor:who().id,company:plain(info.company).slice(0,180),contact:plain(info.contact).slice(0,180),
      title:plain(info.title).slice(0,180),client:O.client(info.client)?.id||''}
    go('quotes',{equipment:'new',lead:lead.id})
  }
  // Les compléments restent internes à la demande. Aucune pièce du rapport,
  // nouvelle demande ou opportunité n'est créée par l'ajout de photos.
  const supportsRequestPhotos=()=>O.team?.active&&O.sync?.requestPhotosAllowed?.(O.remoteScope?.()||O.remote?.()?.scope)
  function requestPhotos(r){
    const rows=[r.file,...(r.photos||[])].filter(f=>f&&O.validFile(f))
    const gallery=rows.map((f,i)=>'<img style="max-width:100%" alt="Photo de la demande '+(i+1)+'" src="'+e(f.data)+'">').join('')
    if(office()||r.by!==who().id)return gallery
    O.after(()=>{
      const form=field('photos'),input=field('morePhotos')
      if(!form||!input)return
      form.captureDraft=()=>({files:Array.from(input.files||[])})
      form.afterRestore=extra=>{
        if(!extra?.files?.length)return
        const dt=new DataTransfer()
        for(const f of extra.files)dt.items.add(f)
        input.files=dt.files
      }
    })
    return gallery+'<div id="cat-photos" class="stack" data-id="'+e(r.id)+'">'+
      (supportsRequestPhotos()?'':warn(O.sync.serviceMessage('requestPhotos')))+
      '<label class="field">Photos complémentaires<input type="file" multiple accept="image/jpeg,image/png" id="cat-morePhotos"></label>'+
      sub('Pour le Bureau seulement. Maximum de 2 Mo par image après conversion et de 3 Mo pour toutes tes demandes.')+
      button('Ajouter les photos à cette demande','equipAsk',{id:r.id},'small','send')+'</div>'
  }
  async function addRequestPhotos(el){
    const form=field('photos'),input=field('morePhotos'),actor=who().id
    const r=requestRows().find(x=>x.id===el.dataset.id)
    const available=()=>el.isConnected&&form?.contains(el)&&form.dataset.id===r?.id&&
      !office()&&actor===who().id&&r?.by===actor&&requestRows().includes(r)
    check(available()&&!form.inert,'Rouvre ta demande pour ajouter des photos.')
    check(supportsRequestPhotos(),O.sync.serviceMessage('requestPhotos'))
    const files=Array.from(input?.files||[])
    check(files.length,'Choisis une ou plusieurs photos.')
    const current=()=>available()&&field('morePhotos')===input&&input.files.length===files.length&&
      files.every((f,i)=>input.files[i]===f)
    const previous=r.photos||[],seen=new Set([r.file,...previous].filter(Boolean).map(f=>f.data))
    const added=[]
    let bytes=0
    form.inert=true
    try{
      for(const f of files){
        check(['image/jpeg','image/png'].includes(f.type),'Choisis des photos JPEG ou PNG.')
        const image=await O.readFile(f,'','')
        check(current()&&image.type==='image/jpeg','La sélection a changé. Rouvre ta demande et vérifie les photos.')
        if(seen.has(image.data))continue
        bytes+=image.size
        check(bytes<=3*1024*1024,'Photos de demandes trop volumineuses. Limite de 3 Mo par auteur.')
        added.push(image);seen.add(image.data)
      }
      check(added.length,'Ces photos figurent déjà dans la demande.')
      check(supportsRequestPhotos(),O.sync.serviceMessage('requestPhotos'))
      const rows=arr('equipmentRequests').map(x=>x===r?{...r,photos:previous.concat(added)}:x)
      const next={...db(),equipmentRequests:rows}
      O.sync.validate(next)
      check(O.sync.localFits(next),'Espace insuffisant pour ces photos. Réduis la sélection.')
      db().equipmentRequests=rows
      notify('Photos complémentaires · '+category(r),'quotes',{equipment:r.id,photos:added.map(f=>f.id)},[])
      await save('Photos complémentaires · '+category(r),{form})
    }finally{form.inert=false}
    if(el.isConnected&&actor===who().id)go('quotes',{equipment:r.id})
  }
  function requestForm(p){
    if(p.equipment!=='new'){
      const r=requestRows().find(x=>x.id===p.equipment)
      if(!r)return blocked()
      const client=identity(r),job=requestOrder(r),visit=assignedVisit(job,requestOrigin(r)?.visit)
      O.after(()=>O.paintRequest())
      return wrap(row((job?visitLink(job,visit):'')+link('Soumissions','quotes',job?{order:job.id,...(visit?{visit:visit.id}:{})}:{},'small','back')+link('Sauvegardes','queue',{},'small','save'))+
        '<div id="cat-receipt" class="muted" role="status"></div>'+grid(box(h(client.name)+
        (visit?sub('Visite · '+visitTag(visit)):'')+sub([client.site,client.address].filter(Boolean).join(' · '))+
        split(badge(category(r)),badge(requestState(r)))+
        sub(fmtDate(r.date)+' · '+(byId('users',r.by)?.name||'Équipe')+' · Quantité '+r.qty)+
        Object.entries(specFields).filter(([k])=>r.spec[k]).map(([k,label])=>'<div><b>'+e(label)+'</b><p style="white-space:pre-wrap">'+e(r.spec[k])+'</p></div>').join('')+
        requestPhotos(r)+
        (r.response?box(h('Réponse du Bureau')+sub(r.response)):''))+
        (office()?box(h('Suivi du Bureau')+(r.by===who().id?'':input('reply','Message au technicien, sans prix',r.response||'','maxlength="1000"')+
          button('Transmettre la réponse','equipReply',{id:r.id},'small','send'))+
          (O.opportunities?.requestActions?.(r)||'')+
          offerForm(r)):'')))
    }
    const job=O.order(p.order),visit=assignedVisit(job,p.visit)
    if((p.visit&&!visit)||(p.order&&(!job||!O.canSee(job.id))))return blocked()
    const origin=office()&&p.op?arr('opportunities').find(x=>x.id===p.op):null
    const from=p.lead&&p.lead===lead?.id&&who().id===lead?.actor?lead:null
    const key=job?.clientId||p.client||origin?.clientId||from?.client
    const c=key&&O.effectiveContact(O.client(key))
    if(key&&!c)return blocked()
    const company=[c?.name,c?.site,c?.address].filter(Boolean).join(' · ')
    const scale=p.kind==='scale'
    O.after(()=>{
      const form=field('request'),kind=field('kind')
      const toggle=()=>{field('scale').hidden=kind.value!=='scale'}
      kind.onchange=toggle;toggle()
      form.captureDraft=()=>({client:form.dataset.client,photo:field('photo').files?.[0]})
      form.afterRestore=extra=>{
        toggle()
        if(extra?.photo){
          const dt=new DataTransfer();dt.items.add(extra.photo);field('photo').files=dt.files
        }
        if(!c&&extra?.client){
          const site=O.client(extra.client)
          if(!site)throw Error('Vérifie l’établissement avant de transmettre la demande.')
          form.dataset.client=site.id
          for(const k of ['searchSite','site','address'])field(k).readOnly=true
          field('changeSite').hidden=false;field('match').textContent='Établissement sélectionné.'
        }
      }
      form.addEventListener('input',()=>{form.dataset.dirty='1'})
      if(c)return
      const search=field('searchSite'),hits=field('sites'),match=field('match')
      const all=arr('clients').map(O.effectiveContact)
      function results(){
        const text=plain(search.value),words=fold(text).split(' ').filter(Boolean)
        const rows=words.length?all.filter(x=>{
          const desc=fold([x.name,x.site,x.address].join(' '))
          return words.every(w=>desc.includes(w))
        }):[]
        hits.replaceChildren()
        for(const item of rows.slice(0,15)){
          const pick=document.createElement('button')
          pick.type='button';pick.className='btn small'
          pick.textContent=[item.name,item.site,item.address].filter(Boolean).join(' · ')
          pick.onclick=()=>{
            form.dataset.client=item.id
            search.value=item.name;search.readOnly=true
            field('site').value=item.site||'';field('address').value=item.address||''
            for(const k of ['contact','email','phone'])field('rq-'+k).value=item[k]||''
            field('site').readOnly=field('address').readOnly=true
            hits.replaceChildren();field('changeSite').hidden=false
            match.textContent='Établissement sélectionné.'
            form.dataset.dirty='1';form.saveDraft?.()
          }
          hits.append(pick)
        }
        match.textContent=!text?'Cherche un établissement ou saisis le nom d’une nouvelle compagnie.':
          rows.length?'Choisis le bon établissement ou continue avec le nom saisi.':
          'Aucun établissement trouvé. Tu peux continuer avec « '+text+' » sans créer de dossier client.'
      }
      field('changeSite').onclick=()=>{
        form.dataset.client=''
        search.readOnly=field('site').readOnly=field('address').readOnly=false
        for(const k of ['searchSite','site','address','rq-contact','rq-email','rq-phone'])field(k).value=''
        results();field('changeSite').hidden=true;search.focus();form.saveDraft?.()
      }
      field('changeSite').hidden=true
      search.oninput=results;results()
    })
    const clientBlock=c?sub(company):
      input('searchSite','Compagnie ou établissement',from?.company||'','type="search" autocomplete="off" maxlength="180" required')+
      '<div class="muted" id="cat-match" role="status"></div><div id="cat-sites" class="stack"></div>'+
      qButton('changeSite','Changer d’établissement')+
      grid(input('site','Site ou usine','','maxlength="180"')+input('address','Adresse des travaux','','maxlength="180"'))
    return wrap(link('Toutes les demandes','quotes',{},'small','back')+
      (job?row(visitLink(job,visit))+(visit?sub('Visite · '+visitTag(visit)):'')+
        (!supportsOrderRequests()?warn('Ce serveur conserve le numéro du bon dans le message au Bureau, sans lien direct.'):
          visit&&!supportsRequestVisits()?warn('La date et l’heure de la visite seront indiquées dans le message sans lien direct vers cette visite.'):''):'')+
      '<div class="stack" id="cat-request" data-visit="'+e(visit?.id||'')+'" data-order="'+e(job?.id||'')+'" data-client="'+e(c?.id||'')+'">'+
      box(h('Nouvelle demande de soumission')+clientBlock+
        grid(input('rq-contact',specFields.contact,c?.contact||from?.contact||'','maxlength="180"')+
        input('rq-phone','Téléphone',c?.phone||'','type="tel" maxlength="80"'))+
        input('rq-email','Courriel du client',c?.email||'','type="email" maxlength="254"'))+
      box(h('Besoin du client')+grid(select('kind','Type de demande',
        choose('','Choisir un type','')+Object.entries(kinds).map(([k,label])=>choose(k,label,scale?'scale':'')).join(''))+
        input('qty','Quantité','1','type="number" min="1" max="9999" step="1"'))+
        input('rq-type',specFields.type,origin?.title||from?.title||job?.title||'','required maxlength="180" placeholder="Ex. Installation d’une balance sur le quai"')+
        memo('rq-usage',specFields.usage)+memo('rq-options',specFields.options)+
        '<div class="stack" id="cat-scale" hidden>'+grid(['load','dimensions','capacity','division','environment','legal'].map(k=>
          input('rq-'+k,specFields[k],'','maxlength="500"')).join(''))+'</div>'+
        input('rq-wanted',specFields.wanted,'','type="date"')+memo('rq-notes',specFields.notes)+
        '<label class="field">Photo facultative<input type="file" accept="image/jpeg,image/png" id="cat-photo"></label>'+
        sub('Le Bureau reçoit la demande après synchronisation. Les prix sont préparés au Bureau.')+
        button('Transmettre au Bureau','equipAsk',{},quoteAction,'send'))+'</div>')
  }
  act('equipAsk',async el=>{
    if(el.dataset.id)return addRequestPhotos(el)
    const form=field('request'),actor=who().id
    check(form?.contains(el)&&el.isConnected,'Rouvre la demande.')
    const clientId=form.dataset.client,c=clientId&&O.client(clientId)
    const orderId=form.dataset.order,job=orderId&&O.order(orderId)
    const visitId=form.dataset.visit,visit=assignedVisit(job,visitId)
    const validOrder=()=>form.dataset.order===orderId&&form.dataset.visit===visitId&&
      (!visitId||visit&&visit===assignedVisit(job,visitId))&&
      (!orderId||job&&job===O.order(orderId)&&job.clientId===clientId&&O.canSee(orderId)&&!['closed','cancelled'].includes(job.status))
    check(validOrder(),'Rouvre un bon actif pour ce client avant de transmettre la demande.')
    const prospect=!clientId?{name:value('searchSite'),site:value('site'),address:value('address')}:null
    check(c||prospect?.name,'Saisis une compagnie ou choisis un établissement.')
    const kind=value('kind'),qty=Number(value('qty'))
    check(Object.hasOwn(kinds,kind),'Choisis le type de demande.')
    check(Number.isInteger(qty)&&qty>=1&&qty<=9999&&field('rq-email').reportValidity(),'Vérifie la quantité et le courriel.')
    const spec=Object.fromEntries(Object.keys(specFields).map(k=>[k,value('rq-'+k)]))
    if(kind!=='scale')for(const k of ['dimensions','capacity','division','environment','legal','load'])spec[k]=''
    check(spec.type,'Précise l’objet de la demande.')
    const source=()=>JSON.stringify([form.dataset.client,...['searchSite','site','address','kind','qty'].map(value),
      ...Object.keys(specFields).map(k=>value('rq-'+k))])
    const initial=source(),f=field('photo').files?.[0]
    if(prospect&&arr('clients').some(x=>fold(x.name)===fold(prospect.name)))
      check(await confirmAsk('Compagnie du même nom','Continuer sans relier cette demande à un dossier existant ?'),'Sélectionne un établissement dans la liste.')
    const r={id:uid('need'),clientId,kind,...(prospect?{prospect}:{}),qty,spec,date:today(),...audit()}
    if(f){r.file=await O.readFile(f,'','');check(r.file.type==='image/jpeg','Choisis une photo.')}
    if(!el.isConnected||actor!==who().id)return
    check(validOrder()&&initial===source()&&f===field('photo').files?.[0]&&(!clientId||O.client(clientId)===c),
      'La saisie a changé pendant la préparation. Vérifie les renseignements et transmets la demande de nouveau.')
    check(!requestRows().some(x=>x.clientId===clientId&&x.by===actor&&x.date===r.date&&x.qty===qty&&
      (x.kind||'scale')===kind&&JSON.stringify(x.prospect)===JSON.stringify(prospect||undefined)&&
      !x.response&&(!job||!requestOrder(x)||requestOrder(x).id===job.id)&&
      (!visit||!requestOrigin(x)?.visit||requestOrigin(x).visit===visit.id)&&Object.keys(spec).every(k=>x.spec[k]===spec[k])),'Une demande identique est déjà ouverte aujourd’hui.')
    const next={...db(),equipmentRequests:[...arr('equipmentRequests'),r]}
    O.sync.validate(next)
    if(r.file)check(O.sync.localFits(next),'Espace insuffisant pour cette photo. Réduis la photo.')
    db().equipmentRequests=next.equipmentRequests
    const origin=job&&supportsOrderRequests()?{order:job.id,...(visit&&supportsRequestVisits()?{visit:visit.id}:{})}:{}
    notify((job?job.number+' · ':'')+(visit?visitTag(visit)+' · ':'')+(c||prospect).name+' · '+category(r)+' · '+spec.type,'quotes',{equipment:r.id,...origin},[])
    form.inert=true
    try{await save('Demande de soumission · '+(c||prospect).name,{form})}
    finally{form.inert=false}
    if(!el.isConnected||actor!==who().id)return
    delete form.dataset.dirty;lead=null
    go('quotes',{equipment:r.id})
  })
  act('equipReply',async el=>{
    const r=requestRows().find(x=>x.id===el.dataset.id),reply=value('reply')
    check(office()&&r&&r.by!==who().id&&reply&&reply!==r.response,'Vérifie la réponse à transmettre.')
    check(!field('offer')?.dataset.dirty,'Enregistre le brouillon avant de répondre au technicien.')
    check(!r.response||O.reponseConfirmee(r.id,r.response),'Attends la confirmation de la réponse précédente avant de la modifier.')
    r.response=reply
    notify('Réponse du Bureau · '+category(r),'quotes',{equipment:r.id},[r.by])
    const input=field('reply')
    // Une réponse et la préparation en cours partagent le même affichage.
    const panel=input.closest?.('.cat-box')||input
    panel.inert=true
    try{await save('Réponse · '+category(r))}
    finally{panel.inert=false}
    if(el.isConnected){delete field('reply').dataset.dirty;O.redraw()}
  })

  const offerHost=()=>typeof view==='undefined'?window:view
  const offerFields=()=>Array.from({length:10},(_,i)=>value('offer'+i))
  const parseProduct=raw=>{
    const bits=raw.split('|').map(v=>v.trim())
    check(bits.length===3&&bits[0]&&bits[0].length<=190,'Vérifie la description de chaque ligne.')
    const qty=decimal(bits[1]),price=decimal(bits[2],999999,true)
    return {description:bits[0],qty,price,amount:cents(price,qty)}
  }
  function calculateOffer(d){
    const lines=d.products.split(/\r?\n/).map(parseProduct)
    check(lines.length<=60,'Limite de 60 lignes par soumission.')
    const subtotal=lines.reduce((n,l)=>n+l.amount,0)
    const tax=k=>Number((BigInt(subtotal)*BigInt(milli(decimal(d[k],100,true)))+50000n)/100000n)
    const tps=tax('tps'),tvq=tax('tvq')
    return {lines,subtotal,tps,tvq}
  }
  const totalsText=({subtotal,tps,tvq})=>'Sous-total '+due(subtotal)+' · TPS '+due(tps)+' · TVQ '+due(tvq)+' · Total '+due(subtotal+tps+tvq)
  function offerData(){
    if(field('legacy'))return {fields:offerFields(),products:field('legacy').value,tps:value('tps'),tvq:value('tvq'),recipient:value('recipient')}
    const lines=Array.from(field('lines').children,item=>{
      const parts=Array.from(item.querySelectorAll('input'),f=>f.value.trim())
      check(parts.length===3&&parts.every(s=>!/[|\r\n]/.test(s)),'Retire le caractère | de la description.')
      return parts.join(' | ')
    })
    check(lines.length,'Ajoute une pièce ou un service.')
    const products=lines.join('\n')
    check(products.length<=3000,'Raccourcis les descriptions pour enregistrer cette soumission.')
    return {fields:offerFields(),products,tps:value('tps'),tvq:value('tvq'),recipient:value('recipient')}
  }
  function offerForm(r){
    const draft=myOffer(r),final=finished(r),client=identity(r),scale=category(r)===kinds.scale
    O.after(()=>{
      const f=field('reply')
      if(!f)return
      f.onchange=f.oninput=()=>{
        if(value('reply')===(r.response||'')){
          delete f.dataset.dirty;delete f.dataset.teamEdit
        }else f.dataset.dirty='1'
      }
    })
    if(final){
      O.after(()=>O.paintRequest())
      return box(h('Soumission '+final.fields[0])+sub('Finalisée le '+fmtDate(final.issuedOn)+' · '+final.document.representant)+
        sub(final.document.name+' · '+(final.recipient||'Adresse non indiquée'))+
        sub(totalsText(calculateOffer(final)))+
        '<button type="button" id="cat-clientPDF" class="btn '+quoteAction+'" disabled data-act="offerPreview" data-id="'+e(r.id)+'">Télécharger le PDF client</button>'+
        '<div id="cat-share"></div>'+sub('Le fichier est disponible après confirmation de l’équipe. Aucun courriel automatique.'))
    }
    const specs=draft?.fields||['S-'+today().replace(/-/g,'')+'-'+r.id.slice(-7).toUpperCase(),'','','',r.spec.dimensions,r.spec.capacity,r.spec.division]
    const email=r.spec.email||client.email||''
    const legacy=draft?.products&&(!draft.products.trim()||draft.products.split(/\r?\n/).length>60||
      draft.products.split(/\r?\n/).some(raw=>raw.split('|').length!==3))
    O.after(()=>{
      const form=field('offer'),lines=field('lines'),search=field('catalogQuery')
      const update=()=>{
        const diffs=[]
        if(scale)for(const [n,key,title] of [[4,'dimensions','Plateau'],[5,'capacity','Capacité'],[6,'division','Division']]){
          const wanted=plain(r.spec[key]),offered=value('offer'+n)
          if(wanted&&fold(wanted)!==fold('À déterminer')&&fold(wanted)!==fold(offered))
            diffs.push(title+' demandé · '+wanted+' → '+(offered||'non précisé'))
        }
        if(email!==value('recipient'))diffs.push('Vérifie le nouveau destinataire.')
        field('diff').textContent=diffs.length?'Écarts à vérifier · '+diffs.join(' / '):''
        for(const item of lines.children){
          const output=item.querySelector('output')
          try{output.textContent=due(parseProduct(Array.from(item.querySelectorAll('input'),f=>f.value).join('|')).amount)}
          catch{output.textContent='À compléter'}
        }
        try{field('totals').textContent=totalsText(calculateOffer(offerData()))}
        catch{field('totals').textContent='Complète les lignes et les taux de taxes. Indique 0 pour une taxe non applicable.'}
      }
      let seq=0
      const append=(description='',qty='1',price='')=>{
        if(lines.children.length>=60)return toast('Limite de 60 lignes.','error')
        const key='article-'+(++seq),item=document.createElement('div')
        item.className='cat-line stack'
        item.innerHTML=input(key,'Pièce ou service',description,'maxlength="190"')+
          grid(input(key+'q','Quantité',qty,'inputmode="decimal" maxlength="12"')+
            input(key+'p','Prix unitaire ($ CA)',price,'inputmode="decimal" maxlength="12"'))+
          split('<output></output>',qButton(key+'del','Retirer la ligne'))
        item.querySelector('button').onclick=()=>{item.remove();form.dataset.dirty='1';update()}
        lines.append(item)
      }
      if(legacy){
        field('legacy').oninput=()=>{form.dataset.dirty='1'}
        field('addProduct').hidden=search.parentElement.hidden=true
      }else if(draft?.products){
        for(const raw of draft.products.split(/\r?\n/)){
          const parts=raw.split('|').map(x=>x.trim())
          if(parts.length===3)append(...parts)
          else append(raw,'','')
        }
      }else append(plain(r.spec.type||category(r)).slice(0,190),String(r.qty),'')
      field('addProduct').onclick=()=>{append();form.dataset.dirty='1';update()}
      search.oninput=()=>{
        const out=field('catalogHits');out.replaceChildren()
        if(!office()||!fold(search.value))return
        const products=new Map([...visibleReferences(),...items()].map(p=>[p.id,p]))
        for(const item of [...products.values()].filter(x=>allowed(x,client)&&matches(x,search.value)).slice(0,8)){
          const card=refItem(item.id)?priceFor(item.id,client,today()):item
          const verified=Number.isFinite(card.price)&&!restriction(card)
          const pick=document.createElement('button')
          pick.className='btn small';pick.type='button'
          pick.textContent=[card.sku,card.name,card.unit,verified?due(cents(card.price,1)):'Prix à saisir'].filter(Boolean).join(' · ')
          pick.onclick=()=>{
            if(!office()||!form.isConnected||form.dataset.author!==who().id)return
            append([card.sku,card.name,card.unit].filter(Boolean).join(' · ').replace(/\|/g,'/').slice(0,190),'1',verified?fmt(card.price):'')
            form.dataset.dirty='1';search.value='';out.replaceChildren();update()
          }
          out.append(pick)
        }
        if(!out.children.length)out.textContent='Aucun résultat. Ajoute une ligne manuellement.'
      }
      form.addEventListener('input',ev=>{if(ev.target!==search){form.dataset.dirty='1';update()}})
      update()
    })
    const labels=['Numéro','Valide jusqu’au','Marque','Modèle','Plateau','Capacité','Division','Garantie','Livraison','Conditions']
    return '<div class="stack" id="cat-offer" data-author="'+e(who().id)+'" data-revision="'+(draft?.revision||0)+'">'+
      h('Préparer la soumission')+sub('Tarifs réservés au Bureau. Vérifie les montants avant de finaliser.')+
      input('recipient','Courriel du client',draft?.recipient??email,'type="email" maxlength="254"')+
      grid(labels.map((s,i)=>!scale&&i>=2&&i<=6?'':input('offer'+i,s,specs[i]||'',i===1?'type="date"':'maxlength="180"')).join(''))+
      '<div id="cat-diff" role="status"></div><div id="cat-lines" class="stack"></div>'+
      (legacy?'<label class="field">Ancien brouillon à compléter. Une ligne par article (description | quantité | prix).<textarea id="cat-legacy" rows="7" maxlength="3000">'+e(draft.products)+'</textarea></label>':'')+
      qButton('addProduct','Ajouter une ligne')+input('catalogQuery','Chercher dans le catalogue','','type="search"')+
      '<div class="stack" id="cat-catalogHits"></div>'+
      grid(input('tps','TPS (%)',draft?.tps||'','inputmode="decimal" maxlength="12"')+input('tvq','TVQ (%)',draft?.tvq||'','inputmode="decimal" maxlength="12"'))+
      '<strong id="cat-totals" role="status"></strong>'+row(button('Enregistrer le brouillon','offerSave',{id:r.id},'small','save')+
        button('Aperçu PDF','offerPreview',{id:r.id},'small','pdf'))+
      button('Finaliser la soumission','offerSave',{id:r.id,final:'1'},quoteAction,'save')+
      '<div id="cat-saved" role="status">'+(draft?'Brouillon enregistré · version '+draft.revision:'')+'</div></div>'
  }
  function offerContext(el){
    const r=requestRows().find(x=>x.id===el.dataset.id),form=field('offer')
    check(office()&&r&&!finished(r)&&el.isConnected&&form?.contains(el)&&form.dataset.author===who().id&&
      Number(form.dataset.revision)===(myOffer(r)?.revision||0),'Le brouillon a changé. Rouvre la demande.')
    check(field('recipient').reportValidity()&&(!value('recipient')||/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/u.test(value('recipient'))),'Vérifie le courriel du client.')
    return r
  }
  function paper(r){
    const c=identity(r)
    return {name:c.name,site:c.site||'',address:c.address||'',representant:who().name}
  }
  async function quotePdf(r,d,finale){
    const [numero,validite]=d.fields,date=d.issuedOn||today(),client=d.document||paper(r)
    check(numero&&validite&&validite>=date,'Vérifie le numéro et la date de validité.')
    const prices=calculateOffer(d)
    check(prices.subtotal>0,'Vérifie le prix des pièces et des services.')
    const french=iso=>new Date(iso+'T12:00:00Z').toLocaleDateString('fr-CA',{dateStyle:'long',timeZone:'America/Toronto'})
    return produireSoumissionCDQ({host:offerHost(),numero,validite:french(validite),date:french(date),client,contact:r.spec.contact,telephone:r.spec.phone,
      courriel:d.recipient,categorie:category(r),objet:r.spec.type||category(r),specs:d.fields,
      type:'',commerce:r.spec.legal,representant:client.representant,...prices,finale})
  }
  act('offerSave',async el=>{
    const r=offerContext(el),prior=myOffer(r),form=field('offer'),final=el.dataset.final==='1'
    const values=offerData()
    const draft={id:prior?.id||uid('offer'),requestId:r.id,clientId:r.clientId,...audit(),
      revision:(prior?.revision||0)+1,...values,status:final?'final':'draft'}
    for(const v of [draft.tps,draft.tvq])if(v)decimal(v,100,true)
    if(final){
      check(!field('reply')?.dataset.dirty,'Transmets ou retire la réponse en cours avant de finaliser.')
      Object.assign(draft,{issuedOn:today(),document:paper(r)})
      await quotePdf(r,draft,true)
      if(!await confirmAsk('Finaliser la soumission '+draft.fields[0]+' ?',draft.document.name+' · '+totalsText(calculateOffer(draft))+
        '. Les prix et les conditions seront figés. Tu pourras télécharger le PDF après synchronisation.'))return
      check(!field('reply')?.dataset.dirty,'Transmets ou retire la réponse en cours avant de finaliser.')
      check(offerContext(el)===r&&JSON.stringify(offerData())===JSON.stringify(values)&&
        JSON.stringify(paper(r))===JSON.stringify(draft.document)&&draft.issuedOn===today(),'La demande a changé. Vérifie-la de nouveau.')
    }
    const rows=arr('equipmentOffers').filter(x=>x.id!==draft.id).concat(draft)
    O.sync.validate({...db(),equipmentOffers:rows})
    db().equipmentOffers=rows
    // La réponse est à côté du formulaire et disparaît aussi au redessin.
    const panel=form.closest?.('.cat-box')||form
    if(final)panel.inert=true
    try{await save((final?'Soumission finalisée · ':'Brouillon de soumission · ')+category(r))}
    finally{if(final)panel.inert=false}
    if(!form.isConnected||who().id!==draft.by)return
    form.dataset.revision=String(draft.revision)
    if(JSON.stringify(offerData())===JSON.stringify(values)){
      delete form.dataset.dirty
      for(const node of form.querySelectorAll('[data-team-edit]'))delete node.dataset.teamEdit
    }
    if(final){O.redraw();return}
    field('saved').textContent='Brouillon enregistré · version '+draft.revision+(form.dataset.dirty?' · modifications à enregistrer':'')
  })
  act('offerPreview',async el=>{
    const actor=who().id
    const r=requestRows().find(x=>x.id===el.dataset.id)
    check(office()&&r&&el.isConnected,'Rouvre la soumission au Bureau.')
    const final=finished(r)
    if(final)check(el===field('clientPDF')&&teamConfirmed(),'Attends la confirmation de l’équipe.')
    else offerContext(el)
    const d=final||offerData(),pdf=await quotePdf(r,d,!!final)
    const current=()=>el.isConnected&&office()&&who().id===actor&&requestRows().includes(r)&&
      finished(r)===final&&(!final||teamConfirmed())
    if(!current())return
    const name=(final?'Soumission-':'Apercu-')+d.fields[0].replace(/[^a-z0-9_-]+/gi,'-')+'.pdf'
    const blob=new Blob([pdf],{type:'application/pdf'}),host=offerHost()
    if(final&&host.File&&host.navigator?.canShare&&host.navigator.share){
      const files=[new host.File([blob],name,{type:blob.type})]
      if(host.navigator.canShare({files})){
        field('share').innerHTML=qButton('sendFile','Partager le PDF')
        field('sendFile').onclick=async()=>{
          if(!current())return
          try{await host.navigator.share({files})}
          catch(err){if(err.name!=='AbortError')toast('Utilise le PDF téléchargé pour le joindre au courriel.','error')}
        }
      }
    }
    await O.exportQuote(name,blob,current)
  })

  // Nouveau document autonome. Le logo est celui des rapports CDQ, les anciens
  // modèles de soumission et les rapports d’étalonnage restent intacts.
  async function produireSoumissionCDQ({host,numero,validite,date,client,contact,telephone,courriel,categorie,objet,specs,representant,lines,subtotal,tps,tvq,finale,type,commerce}){
    const requireValue=(ok,message)=>{if(!ok)throw Error(message)}
    const clean=v=>String(v??'').normalize('NFC').replace(/\r\n?/g,'\n').replace(/[\u202f\u00a0\t ]+/g,' ').trim()
    const isCent=n=>Number.isSafeInteger(n)&&n>=0
    const decimalOk=(v,max)=>typeof v==='number'&&v>=0&&v<=max&&Math.abs(v-Math.round(v*1000)/1000)<1e-9
    requireValue(Array.isArray(lines)&&lines.length>0&&lines.length<=60,'Indique de 1 à 60 lignes de soumission.')
    requireValue(Array.isArray(specs)&&specs.length===10&&clean(numero)&&clean(date)&&clean(validite)&&clean(client?.name)&&clean(categorie),
      'Vérifie le numéro, les dates, le client et la catégorie de la soumission.')
    for(const [i,l] of lines.entries()){
      requireValue(clean(l?.description)&&decimalOk(l.qty,99999)&&l.qty>0&&decimalOk(l.price,999999)&&isCent(l.amount)&&
        BigInt(l.amount)===(BigInt(Math.round(l.qty*1000))*BigInt(Math.round(l.price*1000))+5000n)/10000n,
        'Vérifie la description, la quantité et le prix de la ligne '+(i+1)+'.')
    }
    requireValue([subtotal,tps,tvq,subtotal+tps+tvq].every(isCent)&&tps<=subtotal&&tvq<=subtotal&&subtotal===lines.reduce((sum,l)=>sum+l.amount,0),
      'Le sous-total ou les taxes de la soumission sont incohérents.')
    const lib=await host.cdqPreparePdfLibV2684()
    const logoURL=new URL('./assets/report-brand-v2864/logo.svg',host.document.baseURI)
    const response=await host.fetch(logoURL,{credentials:'omit',redirect:'error'})
    requireValue(response.ok,'Logo CDQ indisponible. Vérifie les fichiers de l’application.')
    const bytes=await response.arrayBuffer()
    const hash=await host.crypto.subtle.digest('SHA-256',bytes)
    requireValue(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')===
      'ba14febb9333fee4df5fec4c81306c39b20a7186d9febccbb830f9b471b32d2b','Le logo CDQ ne correspond pas au modèle des rapports.')
    const paths=[...new TextDecoder().decode(bytes).matchAll(/<path [^>]*fill="(#[a-fA-F0-9]{6})" d="([^"]+)"/g)]
    requireValue(paths.length===7,'Le logo CDQ est incomplet.')
    const pdf=await lib.PDFDocument.create()
    pdf.setTitle('Soumission '+clean(numero))
    pdf.setAuthor('Balance Centre-du-Québec')
    const [normal,bold,italic]=await Promise.all(['Helvetica','HelveticaBold','TimesRomanItalic'].map(f=>pdf.embedFont(lib.StandardFonts[f])))
    const rgb=hex=>lib.rgb(...hex.slice(1).match(/../g).map(b=>parseInt(b,16)/255))
    const ink=rgb('#051c34'),navy=rgb('#03162c'),blue=rgb('#0066df'),muted=rgb('#435c74'),red=rgb('#ef102d')
    const white=rgb('#ffffff'),ice=rgb('#eef5fc'),pale=rgb('#f6f9fc'),line=rgb('#ceddeb'),sky=rgb('#99d9ff')
    const tooLong=label=>'Le champ « '+label+' » est trop long pour une présentation lisible. Raccourcis-le avant de créer le PDF.'
    // Mesurer aussi sans crénage. Les opérateurs texte du PDF peuvent espacer
    // les lettres davantage que la largeur calculée sur une paire de glyphes.
    const metrics=new Map()
    function width(text,font,size,label='texte'){
      if(!metrics.has(font))metrics.set(font,new Map())
      const cache=metrics.get(font)
      let units=0
      for(const ch of text){
        try{
          if(!cache.has(ch))cache.set(ch,font.widthOfTextAtSize(ch,1000))
          units+=cache.get(ch)
        }catch{throw Error('Le caractère « '+ch+' » du champ « '+label+' » ne peut pas être imprimé. Remplace-le avant de créer le PDF.')}
      }
      return units*size/1000
    }
    function wrap(input,max,font,size,label){
      const result=[]
      for(const para of clean(input).split('\n')){
        let current=''
        for(const word of para.trim().split(' ')){
          if(current&&width(current+' '+word,font,size,label)>max){result.push(current);current=''}
          if(current)current+=' '
          for(const ch of word){
            if(width(current+ch,font,size,label)>max){result.push(current);current=''}
            current+=ch
          }
        }
        result.push(current)
      }
      return result
    }
    const format=(n,digits=2)=>n.toFixed(digits).replace(/\B(?=(\d{3})+\.)/g,' ').replace('.',',')
    const money=c=>format(c/100)+' $'
    const qty=n=>format(n,3).replace(/,?0+$/,'')
    const price=n=>format(n,3).replace(/(,\d\d)0$/,'$1')
    const W=612,H=792,L=28,R=584,B=738
    let page,y
    const block=(x,top,w,h,color)=>page.drawRectangle({x,y:H-top-h,width:w,height:h,color})
    const rule=(x,top,w,color=line)=>block(x,top,w,.7,color)
    function text(value,x,base,size,font=normal,color=ink,right=false){
      if(!value)return
      const left=right?x-width(value,font,size):x
      page.drawText(value,{x:left,y:H-base,size,font,color})
    }
    const rows=(list,x,base,size,font=normal,color=ink,step=13)=>list.forEach((t,i)=>text(t,x,base+i*step,size,font,color))
    const info=[['Nº DE SOUMISSION',numero,40,179],['DATE',date,251,130],['VALIDE JUSQU’AU',validite,408,164]]
      .map(([label,v,x,w])=>({label,x,values:wrap(v,w,bold,11,label)}))
    const metaRows=Math.max(...info.map(f=>f.values.length))
    const category=wrap(categorie,238,bold,11,'Catégorie')
    requireValue(category.length<=2,tooLong('Catégorie'))
    requireValue(metaRows<=3,tooLong('Numéro ou dates'))
    function header(){
      // Les pages peuvent provenir d’une autre fenêtre que la bibliothèque.
      page=pdf.addPage()
      page.setSize(W,H)
      block(0,0,W,84,navy)
      block(0,83,W,3,red)
      block(0,81,W,2,blue)
      for(const [,fill,d] of paths){
        const ops=lib.drawSvgPath(d,{x:L,y:H-12,scale:108/615,color:rgb(fill),borderWidth:0})
        // Le dessin CDQ emploie la règle de remplissage paire-impaire.
        page.pushOperators(...ops.map(op=>op.name==='f'?lib.PDFOperator.of('f*'):op))
      }
      block(153,18,.8,46,rgb('#274866'))
      text('SOUMISSION',171,39,23,bold,white)
      rows(category,172,56,11,bold,sky,13)
      text('2365, rue Canadien',R,25,9.5,normal,white,true)
      text('Drummondville, QC  J2C 7W1',R,40,9.5,normal,white,true)
      text('(819) 857-0555',R,58,11,bold,sky,true)
      const height=30+metaRows*13
      block(L,101,R-L,height,ice)
      block(L,101,3,height,blue)
      for(const f of info){
        text(f.label,f.x,116,8,bold,muted)
        rows(f.values,f.x,132,11,bold)
      }
      y=101+height+19
    }
    function fieldPair(first,second){
      const baselines=[first,second].map((fields,col)=>{
        let base=y
        for(const [label,value] of fields){
          if(!clean(value))continue
          const name=label==='CLIENT'
          const size=name?13:10.5,font=name?bold:normal
          const parts=wrap(value,col===0?270:255,font,size,label)
          if(label)text(label,col===0?L:324,base,8.5,bold,blue)
          if(label)base+=16
          rows(parts,col===0?L:324,base,size,font,ink,name?16:14)
          base+=parts.length*(name?16:14)
        }
        return base
      })
      y=Math.max(...baselines)+2
    }
    header()
    const contentTop=y
    const site=clean(client.site)
    const clientInfo=[['CLIENT',client.name],['',client.address]]
    if(site&&![clean(client.name),clean(client.address)].includes(site))clientInfo.push(['','Site : '+site])
    const links=[contact,telephone,courriel].filter(v=>clean(v))
    fieldPair(clientInfo,links.map((v,i)=>[i?'':'CONTACT',v]))
    if(clean(objet)){
      const subject=wrap(objet,492,bold,11,'Objet')
      rule(L,y,R-L)
      text('OBJET',L,y+18,8.5,bold,blue)
      rows(subject,92,y+18,11,bold,ink,14)
      y+=18+subject.length*14
    }
    const details=['Marque','Modèle','Plateau','Capacité','Division'].map((label,i)=>[label,clean(specs[i+2])]).filter(([,v])=>v)
    if(clean(type)&&clean(type)!==clean(categorie))details.unshift(['Type',clean(type)])
    if(clean(commerce))details.push(['Usage légal pour le commerce',clean(commerce)])
    if(details.length){
      const pairs=details.map(([label,v])=>label+' : '+v)
      const cols=Math.min(3,pairs.length),cell=(R-L)/cols
      for(let i=0;i<pairs.length;i+=cols){
        const chunks=pairs.slice(i,i+cols).map(t=>wrap(t,cell-16,normal,10,'Caractéristiques'))
        const height=Math.max(...chunks.map(v=>v.length))*12+9
        block(L,y,R-L,height,pale)
        chunks.forEach((v,k)=>rows(v,L+8+k*cell,y+13,10,normal,ink,12))
        y+=height
      }
      y+=12
    }
    const entries=lines.map((l,i)=>{
      const parts=wrap(l.description,259,normal,10.5,'Description '+(i+1))
      return {parts,h:Math.max(27,parts.length*13+12),numbers:[qty(l.qty),price(l.price),format(l.amount/100)]}
    })
    const notes=['Garantie','Livraison','Conditions'].map((k,i)=>[k,clean(specs[i+7])]).filter(([,v])=>v)
      .map(([k,v])=>[k,wrap(v,286,normal,10,k)])
    const prepared=wrap(representant,196,bold,11,'Représentant')
    const noteHeight=notes.reduce((h,[,v])=>h+v.length*13+22,0)
    const acceptanceHeight=Math.max(74,prepared.length*14+38)
    const endHeight=16+Math.max(104,noteHeight)+17+acceptanceHeight
    requireValue(endHeight<480,tooLong('Conditions ou représentant'))
    const table=()=>{
      block(L,y,R-L,25,ink)
      text('DESCRIPTION',L+9,y+16,8.5,bold,white)
      for(const [label,x] of [['QTÉ',369],['PRIX UNITAIRE',470],['MONTANT (CAD)',R-9]])text(label,x,y+16,8.5,bold,white,true)
      y+=25
    }
    const continuation=wrap(client.name,R-L-100,bold,11,'Client')
    requireValue(continuation.length<=4,tooLong('Client'))
    const repeat=()=>{
      header()
      rows(continuation,L,y,11,bold)
      text('SUITE',R,y,8,bold,blue,true)
      y+=continuation.length*13+4
    }
    requireValue(y+25+entries[0].h<=B,tooLong('Identification, objet ou caractéristiques'))
    const continuedTop=contentTop+continuation.length*13+4+25
    table()
    for(const [i,item] of entries.entries()){
      // Si possible, conserver les deux derniers articles avec les totaux.
      const remaining=entries.length-i
      const tail=item.h+(remaining===2?entries[i+1].h:0)+endHeight
      if(y+item.h>B||(i>0&&remaining<=2&&y+tail>B&&continuedTop+tail<=B)){
        repeat()
        table()
      }
      requireValue(y+item.h<=B,tooLong('Description '+(i+1)))
      if(i%2===0)block(L,y,R-L,item.h,pale)
      rows(item.parts,L+9,y+17,10.5)
      for(const [j,x] of [369,470,R-9].entries()){
        const font=j===2?bold:normal
        requireValue(width(item.numbers[j],font,10.5)<[66,93,98][j],tooLong('Montant ou quantité'))
        text(item.numbers[j],x,y+17,10.5,font,ink,true)
      }
      y+=item.h
      rule(L,y,R-L)
    }
    if(y+endHeight>B)repeat()
    requireValue(y+endHeight<=B,tooLong('Conditions ou représentant'))
    y+=16
    let cursor=y
    for(const [label,values] of notes){
      text(label.toUpperCase(),L,cursor+9,8.5,bold,blue)
      rows(values,L,cursor+23,10)
      cursor+=22+values.length*13
    }
    const totals=[['Sous-total',subtotal],['TPS',tps],['TVQ',tvq],['Total (CAD)',subtotal+tps+tvq]]
    totals.forEach(([label,value],i)=>{
      const last=i===3
      const size=last?12:10.5
      const valueText=money(value)
      requireValue(width(valueText,bold,size)<142,tooLong('Total'))
      block(339,y+i*24,R-339,last?32:24,last?blue:ice)
      text(label,351,y+i*24+(last?21:16),size,last?bold:normal,last?white:ink)
      text(valueText,R-10,y+i*24+(last?21:16),size,bold,last?white:ink,true)
    })
    y=Math.max(650,y+Math.max(104,noteHeight)+17)
    if(y+acceptanceHeight>B)y=B-acceptanceHeight
    rule(L,y,R-L)
    text('SOUMISSION PRÉPARÉE PAR',L,y+17,8.5,bold,blue)
    rows(prepared,L,y+39,11,bold,ink,14)
    text('ACCEPTATION DU CLIENT',256,y+17,8.5,bold,blue)
    rule(256,y+50,204,muted)
    rule(479,y+50,105,muted)
    text('Signature du client',256,y+63,9,normal,muted)
    text('Date',479,y+63,9,normal,muted)
    const pages=pdf.getPages()
    for(const [i,p] of pages.entries()){
      page=p
      rule(L,754,190,red)
      rule(394,754,190,red)
      const slogan='La qualité, un souci partagé'
      text(slogan,(W-width(slogan,italic,12))/2,758,12,italic,ink)
      if(finale!==true)text('APERÇU INTERNE',L,775,8.5,bold,red)
      text('Page '+(i+1)+' / '+pages.length,R,775,8.5,normal,muted,true)
    }
    return await pdf.save()
  }

  const quoteLabel = {asked:'Demandée',draft:'En préparation',accepted:'Acceptée',declined:'Refusée'}
  route('quotes','Soumissions','price',p=>{
    if(p.equipment)return requestForm(p)
    const {o,c,q}=ctx(p)
    const selected=assignedVisit(o,p.visit)
    if(p.visit&&!selected)return blocked()
    if (!p.order) {
      const visible=orders()
      const list=visible.flatMap(b=>orderQuotes(b).map(t=>({...t,b}))).reverse()
      return wrap(requestList()+grid(box(h('Suivi des demandes')+(list.map(t=>'<div class="cat-line">'+split(
        link(t.b.number+' · '+t.title,'quotes',{order:t.b.id,quote:t.id},'small','opportunities'),badge(quoteLabel[t.status]))+
        sub(O.client(t.b.clientId)?.name+' · '+fmtDate(t.date))+'</div>').join('')||empty('Aucune demande.')))+
        chooseOrder('quotes',visible.filter(b=>b.status!=='closed'))))
    }
    if(!o||(p.quote&&!q)) return blocked()
    const scope={order:o.id}
    const edit = q && isDraft(o,q)
    const nav=split(h(c.name),visitLink(o,selected))
    const tabs=orderQuotes(o).slice().reverse().map(t=>
      link(t.title+' · '+quoteLabel[t.status],'quotes',{order:o.id,quote:t.id},t.id===q?.id?'small primary':'small','opportunities')).join('')
    if(!q) {
      const linked=requestRows().filter(r=>requestOrder(r)?.id===o.id).reverse().map(requestLink).join('')
      const list=box(h('Soumissions du bon')+(linked||tabs?linked+tabs:empty('Aucune demande pour ce bon.')))
      if(['closed','cancelled'].includes(o.status))return wrap(nav+list)
      const ask=link('Demander une soumission','quotes',{order:o.id,equipment:'new',...(selected?{visit:selected.id}:{})},quoteAction,'add')
      // Le formulaire court de l’ancienne version ne reparaît sur Terrain
      // que pour récupérer une saisie antérieure sur ce bon.
      const legacy='<div class="stack" data-quote-short>'+
        h(office()?'Soumission interne au bon':'Ancienne demande en brouillon')+
        input('title','Objet de la demande','','maxlength="130"')+
        input('message','Précisions','','maxlength="500"')+button('Créer la demande','catAsk',{},'','send')+'</div>'
      return wrap(nav+grid(list+box(ask+(office()?legacy:
        '<div hidden data-legacy-quote>'+legacy+'</div>'))))
    }
    const show=office() || q.status==='accepted'
    const lines=show && q.lines.map(l=>listLine(l,edit?link('Modifier','catalog',{...p,ref:l.ref},'small','rename'):'')).join('')
    return wrap(nav+row(tabs+link('Toutes les demandes','quotes',scope,'small','list'))+
      grid(box(split(h(q.title),badge(quoteLabel[q.status]))+sub(fmtDate(q.date)+' · '+q.message)+
        (lines||empty(show?'Aucune ligne.':'En attente du bureau.'))+
        (edit?link('Chiffrer une ligne','catalog',p,'','catalogue'):'')+
        (office()?split('<b>Estimation avant taxes</b>','<b class="amount">'+e(due(total(q.lines)))+'</b>'):'')+
        sub('Une estimation ne déclenche ni mouvement de stock ni facturation.'))+
        (edit?box(h('Réponse du client')+sub('Consignez seulement une décision déjà reçue. Aucun envoi externe.')+
          input('decision','Référence ou motif','','maxlength="180"')+
          note('validated','J’ai confirmé les montants en CAD, les conditions et les dates d’effet.')+
          row((q.lines.length?button('Acceptée','catDecision',{state:'accepted'},'','save'):'')+
            button('Refusée','catDecision',{state:'declined'},'','cancel'))):
          box(h('Suivi')+sub(q.decision||quoteLabel[q.status])+
            link('Pièces et services réels','lines',scope,'small','list')))))
  })
  act('catAsk',async()=>{
    const {o}=ctx(param()),title=value('title')
    check(o&&o.status!=='closed'&&title,'Indiquez un objet sur un bon actif.')
    check(!orderQuotes(o).some(q=>['asked','draft'].includes(q.status)&&fold(q.title)===fold(title)),'Une demande portant ce nom est déjà ouverte.')
    const q={id:uid('sq'),orderId:o.id,clientId:o.clientId,title,message:value('message'),status:'asked',date:today(),lines:[],...audit()}
    add('quotes',q)
    const dest={order:o.id,quote:q.id}
    notify(o.number+' · Soumission demandée · '+title,'quotes',dest,[])
    await save('Demande de soumission · '+o.number,{form:document.querySelector('[data-quote-short]')})
    go('quotes',dest)
  })
  act('catDecision',async el=>{
    const {o,q,c}=ctx(param()),decision=value('decision'),status=el.dataset.state
    check(o&&isDraft(o,q)&&decision&&['accepted','declined'].includes(status),'Précisez la référence ou le motif de la décision.')
    if(status==='accepted') check(q.lines.length && field('validated').checked && q.clientId===c.id &&
      q.lines.every(l=>allowed(refItem(l.ref),c)),'Validez les lignes, la devise et l’entente applicable.')
    if(!await confirmAsk('Confirmer la décision du client ?',quoteLabel[status]+' · '+q.title)) return
    Object.assign(q,{decision,status,recorded:audit()})
    const recipients=[...new Set([q.by,...recipient(o)])]
    notify(o.number+' · Soumission '+quoteLabel[status].toLowerCase(),'quotes',{order:o.id,quote:q.id},recipients)
    await save('Décision sur la soumission · '+o.number)
    O.redraw()
  })

  // Les compléments commerciaux restent hors du rapport signé et n’écrasent
  // jamais les heures réelles, les tarifs d’origine ou les quantités facturées.
  const extras = o => arr('billingLines').filter(l=>l.orderId===o.id)
  const originalRows = o => orderLines(o).concat(extras(o))
  const billable = o => originalRows(o).map(l=>{
    const adjustment=(o.adjustments||[]).slice().reverse().find(a=>a.lineId===l.id)
    if (!adjustment || adjustment.originalQty!==l.qty || adjustment.originalPrice!==l.price) return l
    return {...l,price:adjustment.price,qty:adjustment.qty,adjustment}
  })
  const sourceRows = (o,v) => billable(o).filter(l=>l.visitId===v.id)
  // Reprendre les quantités préparées, jamais les sommes encaissées. Les identifiants
  // et les montants d’origine doivent concorder avant d’afficher un solde chiffré.
  function balance(o,contract,sent){
    const previous=sent.flatMap(i=>i.lines)
    const projected=O.calibrations?.supplement?.(o,contract,previous)
    const lines=billable(o)
    if(projected)lines.push(projected)
    const index=new Map(lines.map(l=>[l.id,l]))
    const used=new Map()
    let mismatch=index.size!==lines.length||sent.some(i=>i.clientId&&i.clientId!==o.clientId)
    for(const p of previous){
      const line=index.get(p.id)
      if(!line||line.projected&&p.ref!==line.ref||
        ['ref','visitId','unit','price'].some(k=>p[k]!=null&&p[k]!==line[k])){
        mismatch=true
        continue
      }
      const prior=used.get(p.id)||{qty:0,amount:0}
      prior.qty+=milli(p.qty)
      prior.amount+=p.amount
      used.set(p.id,prior)
    }
    const rows=lines.map(l=>{
      const prior=used.get(l.id),qty=(prior?.qty||0)/1000
      if(prior&&(!Number.isFinite(l.price)||prior.amount!==cents(l.price,qty)))mismatch=true
      return {...l,used:qty,left:portion(l.qty,qty)}
    })
    return {rows,mismatch,projected:!!projected}
  }
  const dollars=n=>due(n)
  const stat=(label,value)=>split('<span>'+e(label)+'</span>','<strong class="amount">'+value+'</strong>')
  function review(o){
    const sent=invoices(o), contract=O.calibrations?.settlement(o)
    const {rows,mismatch,projected}=balance(o,contract,sent)
    const unique=new Set()
    const duplicates=rows.some(l=>{
      if(l.version!=='visite-v1')return false
      const key=JSON.stringify([l.visitId,l.ref])
      if(unique.has(key))return true
      unique.add(key)
      return false
    })
    const unpriced=rows.filter(l=>l.left>0&&!combo(o,l))
    const excessive=rows.some(l=>l.left<0)
    const supplements=rows.filter(l=>l.ref==='CDQ-CAL-EXTRA')
    const flat=rows.filter(l=>l.ref==='CDQ-CAL-FLAT')
    const incomplete=contract&&!contract.blocked&&(flat.length!==1||flat[0].qty!==1||
      supplements.length!==(contract.extras?1:0)||supplements.some(l=>
        l.qty!==contract.extras||l.price!==contract.unit||l.visitId!==flat[0].visitId||l.unit!=='chaque'))
    const changes=changedExtras(o)
    const kmChanged=o.kind==='service'&&visits(o).some(v=>officeChanged(o,v))
    const uncertain=kmChanged||changes.length||duplicates||mismatch||excessive||unpriced.length||contract?.blocked||incomplete
    const centsOpen=o.noBill?0:uncertain?null:rows.filter(l=>l.left>0).reduce((n,l)=>n+amount(l,l.left,l.used),0)
    const po=O.siteInstructions?.(O.client(o.clientId))?.poRequired
    const pending=O.remote()?.dirty||O.remote()?.pending
    const poList=[o.po,...visits(o).map(v=>v.work?.po),
      ...arr('reports').filter(r=>r.orderId===o.id&&r.status==='signed').flatMap(r=>(r.snapshot?.days||[]).map(d=>d.po))]
    const numbers=[...new Set(poList.map(v=>String(v??'').trim().replace(/\s+/g,' ').toUpperCase()).filter(Boolean))]
    const missingParts=arr('partRequests').filter(r=>r.orderId===o.id&&!r.identification)
    const confirmedParts=arr('partRequests').filter(r=>r.orderId===o.id&&r.identification&&
      !rows.some(l=>l.partRequestId===r.id))
    const concerns=[missingParts.length?missingParts.length+' pièce(s) à identifier avant facturation':'',
      confirmedParts.length?confirmedParts.length+' pièce(s) identifiée(s) à rapprocher avec un tarif validé':'',
      po===true&&!numbers.length?'PO obligatoire à confirmer':'',
      po==null&&!numbers.length&&!o.noBill&&o.status!=='closed'?'Exigence de PO à confirmer pour ce site':'',
      numbers.length>1?'Plusieurs PO sur le même bon. Confirmer la commande.':'',
      duplicates?'Une référence est en double sur la même visite. Vérifie les lignes du bon.':'',
      kmChanged&&!changes.length?officeWarning:'',
      changes.length?'Heures ou kilomètres corrigés. Vérifiez les compléments avant de préparer la facture.':'',
      mismatch?'Préparation antérieure à rapprocher avec les lignes du bon':'',
      incomplete?'Supplément à rapprocher avec le décompte final':'',
      contract?.blocked?'Décompte, forfait ou tarif des suppléments à vérifier':'',
      unpriced.length?unpriced.length+' ligne(s) à chiffrer':'',
      excessive?'Quantité déjà préparée trop élevée':'',
      !rows.length?'Aucune ligne de facture':'',
      pending?'Synchronisation en attente':''].filter(Boolean)
    const prepared=sent.reduce((n,i)=>n+i.cents,0),received=sent.reduce((n,i)=>n+i.received,0)
    const issuedTotal=sent.reduce((n,i)=>n+(i.issued?.total||0),0)
    const toIssue=sent.filter(i=>!i.issued).reduce((n,i)=>n+i.cents-i.received,0)
    return {rows,projected,centsOpen,concerns,changes,contract,numbers,po,prepared,received,unpaid:prepared-received,issuedTotal,toIssue}
  }
  const remaining=n=>n===null?'À vérifier':dollars(n)
  // La série et le reçu sont sur la visite. Le motif financier reste au Bureau.
  const canLinkDelivery=()=>O.sync?.deliveryLinksAllowed?.(O.remoteScope?.()||O.remote?.()?.scope)
  const savedLinks=o=>invoices(o).find(i=>i.deliveryLinks)?.deliveryLinks
  const deliveryKey=(r,idx)=>'remise-'+r.visit+'-'+idx
  const matchesDelivery=(o,r)=>arr('lines').filter(l=>l.orderId===o.id&&l.visitId===r.visit&&
    l.ref.startsWith('P')&&l.qty===r.qty)
  function deliveryReview(o,confirm=false){
    if(!office())return ''
    const rows=remittances(db(),o.id)
    if(!rows.length)return ''
    const saved=savedLinks(o),edit=confirm&&canLinkDelivery()&&!saved&&!param().bill
    return box(h('Livraisons à vérifier')+rows.map((r,idx)=>{
      const item=O.visit(r.visit).delivery.items[r.item],key=deliveryKey(r,idx)
      const choices=matchesDelivery(o,r),prior=saved?.[idx]
      const serials=(O.visit(r.visit).deliverySerials||[]).filter(x=>x.item===r.item).flatMap(x=>x.values)
      const selected=choices.filter(l=>[l.name,l.ugs].includes(item.name))
      const suggested=selected.length===1?'line:'+selected[0].id:''
      const linked=prior&&choices.find(l=>l.id===prior.lineId)
      return '<strong>'+e('Commande de livraison · '+r.reference)+'</strong>'+
        sub(visitTag(O.visit(r.visit))+' · Remis · '+fmt(r.qty)+' × '+item.name)+
        (serials.length?sub('Séries · '+serials.join(', ')):'')+
        (edit?select(key,'Traitement de la remise',choose('','Choisir la ligne ou le motif',suggested)+
          choices.map(l=>choose('line:'+l.id,l.ugs+' · '+l.name+' × '+fmt(l.qty),suggested)).join('')+
          choose('paid','Déjà facturé ou payé','')+choose('covered','Inclus au contrat',''))+
          input(key+'-ref','Référence si déjà payé ou inclus','','maxlength="120"')+
          (!choices.length?warn('Aucune pièce de cette visite ne correspond à la quantité remise. Vérifie le bon avant la préparation.'):''):
          prior?sub(linked?'Ligne du bon · '+linked.ugs+' · '+linked.name:
            (prior.mode==='paid'?'Déjà facturé ou payé':'Inclus au contrat')+' · '+prior.evidence):'')
    }).join('')+
      sub('Compare les remises aux lignes du bon, aux factures précédentes et au contrat. Aucune ligne n’est ajoutée automatiquement.')+
      (confirm?note('deliveryChecked','J’ai vérifié qu’aucun article déjà facturé, payé ou inclus au contrat n’est refacturé.'):''))
  }
  function checkDeliveries(o,prior){
    const rows=remittances(db(),o.id)
    const links=savedLinks(o)??(rows.length&&canLinkDelivery()&&!param().bill?rows.map((r,idx)=>{
      const key=deliveryKey(r,idx),choice=value(key)
      return choice.startsWith('line:')?{...r,mode:'line',lineId:choice.slice(5)}:
        {...r,mode:choice,evidence:value(key+'-ref')}
    }):undefined)
    const current=JSON.stringify({rows,links})
    check(prior===undefined||prior.current===current,'Les livraisons ont changé. Rouvre le bon et vérifie les articles remis.')
    check(!rows.length||field('deliveryChecked')?.checked,'Vérifie les livraisons et confirme que les articles déjà facturés, payés ou inclus sont exclus.')
    check(!links||validRemittances(db(),o.id,links),'Rattache chaque remise à une ligne distincte de même quantité ou justifie son exclusion avec une référence. Vérifie les lignes à facturer.')
    return {current,links}
  }
  function reviewBox(o,r){
    if(!office())return ''
    const c=r.contract
    return box(h('Contrôle du bon')+(O.signatureSummary?.(o)||'')+
      stat('Commande (PO)',e(r.numbers.join(' · ')||(r.po===false?'Facultative':'À vérifier')))+
      (c?sub(c.count+' balance(s) · '+(c.included??'—')+' comprise(s) · '+(c.extras??'—')+' en supplément')+
        (!c.blocked?sub((c.extras?c.extras+' × '+money(c.unit)+' = '+money(c.delta):'Aucun supplément')+
          ' · Forfait ajusté à '+money(c.total)):''):'')+
      stat('Déjà préparé',e(dollars(r.prepared)))+stat('Reste à préparer',e(remaining(r.centsOpen)))+
      (r.issuedTotal?stat('Factures émises, taxes comprises',e(dollars(r.issuedTotal)))+
        (r.toIssue?stat('Préparations restantes avant taxes',e(dollars(r.toIssue))):'')+
        sub('Le paiement se vérifie séparément à la comptabilité.'):
        stat('Règlements consignés',e(dollars(r.received)))+stat('Préparations non réglées',e(dollars(r.unpaid))))+
      r.concerns.map(warn).join(''))+
      deliveryReview(o,canPrepare(o)&&O.commerceReady()&&!r.projected&&!r.changes.length&&r.centsOpen!==null&&r.rows.some(l=>l.left>0))
  }
  O.toBill=()=>{
    if(!office())return ''
    const dueRows=orders().filter(o=>['review','approved','closed'].includes(o.status)&&!o.noBill)
      .map(o=>({o,...review(o)})).filter(r=>r.centsOpen||r.concerns.length||r.unpaid)
    return box(split(h('Travaux et soldes'),link('Finances','finances',{},'small','invoices'))+
      (dueRows.map(({o,centsOpen,unpaid,concerns,projected,issuedTotal,toIssue})=>{
        const vs=visits(o),last=vs.at(-1), delay=last?Math.max(0,Math.round((Date.parse(today())-Date.parse(last.date))/86400000)):null
        const names=(last?.userIds||[]).map(id=>byId('users',id)?.name).filter(Boolean).join(', ')
        return '<div class="cat-line">'+split(h(O.client(o.clientId).name),link(o.number+' · '+remaining(centsOpen),'invoices',{order:o.id},'small','invoices'))+
          sub([names,delay!==null?delay+' j':'',issuedTotal?'Facturé avec taxes '+dollars(issuedTotal):'',toIssue?'À facturer avant taxes '+dollars(toIssue):''].filter(Boolean).join(' · '))+
          sub(concerns.join(' · ')||(projected?'Estimation interne du supplément':centsOpen?'Vérifier et préparer la facture':toIssue?'Vérifier les préparations':'Vérifier le règlement en comptabilité'))+'</div>'
      }).join('')||empty('Aucun solde sur les bons disponibles.')))
  }
  // Les factures d'essai, les paiements et les dépenses ont leurs propres dates.
  // Aucun chiffre comptable n'est déduit d'un coût ou d'une taxe inconnus.
  const isoDay=d=>d.toISOString().slice(0,10)
  const calendar=(date,n=0,day=1)=>{
    const [y,m]=date.split('-').map(Number)
    const until=new Date(Date.UTC(y,m+n,0)).getUTCDate()
    return isoDay(new Date(Date.UTC(y,m+n-1,Math.min(day,until))))
  }
  const validDay=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number(s.slice(0,4))>=1900&&Number(s.slice(0,4))<=9998&&
    Number.isFinite(Date.parse(s+'T12:00:00Z'))&&isoDay(new Date(s+'T12:00:00Z'))===s
  const shifted=(d,n)=>calendar(d,n,+d.slice(-2))
  const delta=(a,b)=>{
    if(a===null||b===null)return 'Écart indisponible'
    const gap=a-b,sign=gap>0?'+':''
    return sign+dollars(gap)+(b>0?' · '+sign+(100*gap/b).toFixed(1).replace('.',',')+' %':' · variation en % indisponible')
  }
  // Un paiement peut être postérieur à la préparation. Les anciens horodatages
  // qui n'ont pas de date civile explicite suivent le même fuseau que le Bureau.
  const localDay=new Intl.DateTimeFormat('fr-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'})
  const paymentDay=x=>x.date||(validDay(x.at)?x.at:
    /(?:Z|[+-]\d\d:\d\d)$/.test(x.at)&&Number.isFinite(Date.parse(x.at))?localDay.format(new Date(x.at)):'')
  const monthIndex=d=>12*Number(d.slice(0,4))+Number(d.slice(5,7))-1
  const monthEnd=d=>calendar(d,0,31)
  const comparableEnd=(d,n)=>d===monthEnd(d)?calendar(d,n,31):shifted(d,n)
  route('finances','Finances','invoices',p=>{
    if(!office())return blocked()
    const now=today(),end=validDay(p.end)?p.end:now,start=validDay(p.start)&&p.start<=end?p.start:calendar(end)
    const fiscal=validDay(p.fiscal)&&p.fiscal<=end&&end<shifted(p.fiscal,12)?p.fiscal:''
    const bills=arr('invoices')
    const payments=bills.flatMap(i=>(i.payments||[]).map(x=>({...x,date:paymentDay(x),orderId:i.orderId,number:i.number})))
    const approved=arr('expenses').filter(x=>x.status==='approved')
    let omitted=0
    const series=[
      {name:'Préparations avant taxes',key:'cents',items:bills,color:'#0066df'},
      {name:'Règlements consignés',key:'amount',items:payments,color:'#13806a'},
      {name:'Dépenses approuvées',key:'cents',items:approved,color:'#bd5418'}
    ]
    for(const s of series){
      s.items=s.items.filter(x=>{
        if(validDay(x.date)&&Number.isSafeInteger(x[s.key])&&x[s.key]>=0)return true
        omitted++
        return false
      })
    }
    const sum=(list,key)=>{
      const n=list.reduce((total,x)=>total+x[key],0)
      return Number.isSafeInteger(n)?n:null
    }
    const show=n=>n===null?'Montant hors limites':dollars(n)
    const range=(from,to)=>series.map(s=>{
      const items=s.items.filter(x=>x.date>=from&&x.date<=to)
      return {items,amount:sum(items,s.key)}
    })
    const current=range(start,end)
    const [rows,paid,direct]=current.map(c=>c.items)
    const sourceLink=(x,i)=>{
      const label=[x.date,i===2?x.vendor:x.number,i===1?x.reference:'',dollars(x[series[i].key])].filter(Boolean).join(' · ')
      return i===2?link(label,'expenses',{id:x.id},'small','list'):
        link(label,'invoices',{order:x.orderId},'small','list')
    }
    const labels=arr('clients').map(c=>{
      const bills=rows.filter(i=>i.clientId===c.id),jobs=new Set(arr('orders').filter(o=>o.clientId===c.id).map(o=>o.id))
      const charges=direct.filter(x=>jobs.has(x.orderId))
      if(!bills.length&&!charges.length)return ''
      return box(h([c.name,c.site].filter(Boolean).join(' · '))+stat('Préparations',e(show(sum(bills,'cents'))))+
        stat('Dépenses attribuées',e(show(sum(charges,'cents'))))+
        bills.map(i=>sourceLink(i,0)).join('')+charges.map(x=>sourceLink(x,2)).join(''))
    })
    // Les cellules restent lisibles au clavier sans graphique. Chaque total ouvre
    // uniquement les pièces de sa série, sur l'intervalle de dates affiché.
    const cell=(entry,i,peak=0)=>{
      const n=entry.amount
      const bar=peak&&n!==null?'<progress aria-hidden="true" style="display:block;width:100%;height:.65rem;accent-color:'+
        series[i].color+'" value="'+n+'" max="'+peak+'"></progress>':''
      const amount='<strong style="white-space:nowrap">'+e(show(n))+'</strong>'
      return (entry.items.length?'<details><summary style="cursor:pointer;padding:.35rem 0">'+amount+'</summary>'+
        '<div class="stack">'+entry.items.map(x=>sourceLink(x,i)).join('')+'</div></details>':
        amount+sub('Aucune écriture'))+bar
    }
    const pad=' style="padding:.65rem;text-align:left;vertical-align:top;border-bottom:1px solid currentColor"'
    const table=(title,body)=>'<div role="region" tabindex="0" aria-label="'+e(title)+'" style="overflow-x:auto;max-width:100%">'+
      '<table style="width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums">'+
      '<caption style="text-align:left;font-weight:bold">'+e(title)+'</caption><thead><tr><th scope="col"'+pad+'>Période</th>'+
      series.map(s=>'<th scope="col"'+pad+'>'+e(s.name)+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>'
    const line=(name,from,to,data,ref=null,peak=0)=>{
      const dates=from+' au '+to
      return '<tr><th scope="row"'+pad+'>'+name+sub(dates)+'</th>'+
        data.map((entry,i)=>'<td'+pad+'>'+cell(entry,i,peak)+(ref?sub('Écart '+delta(ref[i].amount,entry.amount)):'')+'</td>').join('')+'</tr>'
    }
    const compare=(title,from,to,ref)=>line(title,from,to,range(from,to),ref)
    const single=monthIndex(start)===monthIndex(end)
    const lastStart=shifted(start,-1)
    const prev=single&&start.slice(-2)===lastStart.slice(-2)
    const comparisons=line('Sélection',start,end,current)+
      (prev?compare('Mois précédent à date comparable',lastStart,comparableEnd(end,-1),current):'')+
      compare('Même période un an plus tôt',shifted(start,-12),comparableEnd(end,-12),current)
    const year=fiscal?range(fiscal,end):null
    const annual=year?line('Cumul de l’exercice',fiscal,end,year)+
      compare('Cumul antérieur comparable',shifted(fiscal,-12),comparableEnd(end,-12),year):''
    // Une page de douze mois, même sans écriture. Les totaux couvrent toujours
    // la sélection entière. Les filtres restent dans l’adresse de la page.
    const count=monthIndex(end)-monthIndex(start)+1
    const pages=Math.ceil(count/12)
    const page=/^\d+$/.test(p.page)&&Number(p.page)>=1&&Number(p.page)<=pages?Number(p.page):pages
    const months=[]
    for(let j=(page-1)*12;j<Math.min(page*12,count);j++){
      const first=calendar(start,j),last=monthEnd(first)
      const from=first<start?start:first,to=last>end?end:last
      const partial=from!==first||to!==last||to>=now
      const params={start:from,end:to,...(fiscal&&fiscal<=to?{fiscal}:{})}
      const name=(single?e(first.slice(0,7)):link(first.slice(0,7),'finances',params,'small'))+
        (partial?sub('Mois incomplet'):'')
      months.push({name,from,to,data:range(from,to)})
    }
    const peak=Math.max(1,...months.flatMap(m=>m.data.map(c=>c.amount??0)))
    const nav=(label,n)=>link(label,'finances',{start,end,fiscal,page:n},'small')
    const paging=pages===1?'':row((page>1?nav('Mois précédents',page-1):'')+
      badge('Page '+page+' / '+pages)+(page<pages?nav('Mois suivants',page+1):''))
    const sync=O.remote?.()
    O.after(()=>{
      // Les dates personnalisées s’appliquent dès leur modification, avec les
      // mêmes validations que les préréglages (chemin act('period')).
      for(const k of ['from','until','fiscal'])field(k)?.addEventListener('change',()=>{
        try{applyPeriod()}catch(err){toast(err.message,'error')}
      })
    })
    return wrap(row(link('Opérations','ops',{},'small','back')+link('Facturation','invoices',{},'small','invoices'))+
      box(h('Suivi interne en CAD')+sub('Les préparations ne sont pas des ventes comptabilisées. Les règlements d’essai suivent leur date d’encaissement consignée. Une dépense approuvée ne confirme pas un décaissement.')+
      sub('Les coûts, revenus comptabilisés et soldes bancaires sont incomplets. Aucun bénéfice ni taux de marge n’est calculé.')+
      grid(input('from','Début',start,'type="date"')+input('until','Fin',end,'type="date"'))+
      input('fiscal','Début réel de l’exercice, si connu',fiscal,'type="date"')+
      row(button('Mois','period',{kind:'month'},'small')+button('Trimestre civil','period',{kind:'quarter'},'small')+
       button('Exercice à date','period',{kind:'year'},'small'))+
      (end>=now?warn('Période en cours ou incomplète.'):'')+
      (sync?.pending||sync?.dirty?warn('Synchronisation en attente. Les montants peuvent changer.'):'')+
      (omitted?warn(omitted+' écriture(s) exclue(s) des calculs. Vérifier les dates et les montants.'):'')+
      sub('Calcul limité aux écritures disponibles sur cet appareil. Ouvrez un montant pour accéder aux écritures.'))+
      box(h('Comparaisons')+sub('L’écart compare la sélection ou le cumul à la période antérieure affichée. Le pourcentage utilise cette période comme base.')+
        (single&&!prev?sub('La date de début n’existe pas dans le mois précédent.'):'')+
        table('Comparaisons en CAD',comparisons+annual))+
      box(h('Suivi mensuel')+sub('Les barres utilisent la même échelle sur cette page. Les mois sans écriture restent visibles.'+
        (single?'':' Sélectionnez un mois pour le comparer aux périodes précédentes.'))+
        paging+table('Montants mensuels en CAD',months.map(m=>line(m.name,m.from,m.to,m.data,null,peak)).join('')))+
      box(h('Règlements et frais généraux')+
        (paid.map(x=>sourceLink(x,1)).join('')+direct.filter(x=>!x.orderId).map(x=>sourceLink(x,2)).join('')||
        empty('Aucun mouvement de ce type.')))+
      grid(labels.join('')||empty('Aucune préparation ni dépense attribuée pour cette période.')))
  })
  function applyPeriod(kind){
    const end=value('until'),fiscal=value('fiscal')
    check(office()&&validDay(end)&&(!fiscal||validDay(fiscal)&&fiscal<=end&&end<shifted(fiscal,12)),'Vérifie la fin de période et le début de l’exercice.')
    const start=kind==='month'?calendar(end):kind==='quarter'?calendar(end,-((Number(end.slice(5,7))-1)%3)):
      kind==='year'?fiscal:value('from')
    check(validDay(start)&&start<=end,kind==='year'?'Précise la date d’ouverture de l’exercice.':'Sélectionne une période valide.')
    go('finances',{start,end,fiscal})
  }
  act('period',el=>applyPeriod(el.dataset.kind))
  const confirmedHours=o=>o.kind==='service'?O.invoiceHours?.(o.id):null
  function breakdown(o,v,hours=confirmedHours(o)) {
    const t=O.totals(o.id,v.id)
    const rows=sourceRows(o,v)
    const sum=g=>rows.filter(l=>!['CDQ-CAL-FLAT','CDQ-CAL-EXTRA'].includes(l.ref) && lineGroup(l)===g).reduce((n,l)=>n+milli(l.qty),0)/1000
    const time=hours?.get(v.id),basis=officeRoadBasis3079(db(),o,v)
    const actual={travail:milli((time?.travail??(t.minutes-t.travel-(t.internal||0)))/60)/1000,
      route:milli((time?.route??t.travel)/60)/1000,km:basis?basis.qty:t.km}
    return ['travail','route','km'].map(g=>({group:g,qty:actual[g],taken:sum(g),left:portion(actual[g],sum(g)),
      basis:g==='km'?basis:null,
      ready:!!time?.confirmed&&!t.estimates&&!t.missing&&(g!=='km'||!basis||basis.valid),
      covered:o.kind==='calibration' || (g!=='travail'&&sum('forfait')>0),unit:g==='km'?'km':'h',label:{travail:'Sur place',route:'Route',km:basis?'Km depuis le bureau CDQ':'Véhicules'}[g]}))
  }
  const canPrepare = o => office() && o?.status==='approved'
  // Le kilométrage contractuel reste distinct des trajets réels et de la paie.
  const officeWarning='Le lieu ou les kilomètres depuis le bureau CDQ ont changé. Vérifie la visite et sa préparation.'
  const officeDetail=b=>fmt(b.out)+' km aller × 2 × '+b.count+(b.count===1?' véhicule':' véhicules')+' = '+fmt(b.qty)+' km'
  const officeChanged=(o,v)=>{
    const b=officeRoadBasis3079(db(),o,v)
    if(!b)return false
    const rows=sourceRows(o,v).filter(l=>l.unit==='km')
    if(!rows.length)return false
    return !b.valid||rows.reduce((n,l)=>n+milli(l.qty),0)>milli(b.qty)||
      rows.some(l=>l.extra&&(l.qty!==b.qty||l.ref!==v.roadPlan.ref||l.price!==v.roadPlan.price))
  }
  const sharedWarning='Vérifie le véhicule affecté et la distance de chaque trajet. Une portion liée ne peut pas dépasser le trajet réel corrigé.'
  const sharedOK=(o,id)=>validSharedDistance(db(),o.id,id)
  const billRoadsOK=(o,list)=>list.every(l=>l.unit!=='km'||sharedOK(o,l.visitId)&&!officeChanged(o,O.visit(l.visitId)))
  // Une décision du Bureau ne remplace jamais la signature du client.
  const permitsBilling=(o,v)=>O.accepted?.(o.id,v.id)||
    (office()&&['approved','closed'].includes(o.status)&&billingReport(db(),o,v.id))
  function roadLine(o,v){
    const plan=v?.roadPlan
    if(!plan?.ref||!(plan.price>0)||!canPrepare(o)||o.kind!=='service'||o.location==='Atelier'||
      v.orderId!==o.id||invoices(o).length||o.noBill||!permitsBilling(o,v)||
      !roadSiteValid3080(db(),o,v))return
    const p=visibleReferences().find(r=>r.id===plan.ref&&grouping(r)==='km'&&rateFor(r))
    const t=O.totals(o.id,v.id),basis=officeRoadBasis3079(db(),o,v)
    const qty=basis?basis.qty:Math.round(t.km*100)/100
    if(!p||!sharedOK(o,v.id)||t.estimates||!(qty>0)||qty>99999||sourceRows(o,v).some(l=>
      l.ref===plan.ref||l.unit==='km'||['km','forfait'].includes(lineGroup(l))))return
    return {ref:p.id,orderId:o.id,visitId:v.id,clientId:o.clientId,name:p.name,detail:p.detail,ugs:p.sku,
      qty,plannedQty:qty,unit:p.unit,price:plan.price,date:v.date,reason:'',version:'visite-v1',extra:true}
  }
  act('catRoad',async el=>{
    requireRates()
    const {o}=ctx(param()),v=O.visit(el.dataset.visit),line=o&&roadLine(o,v)
    if(o&&v&&office())check(sharedOK(o,v.id),sharedWarning)
    check(line,'Revoyez le tarif, les trajets et les lignes existantes du bon.')
    const vehicles=O.roadVehicles(o.id,v.id),basis=officeRoadBasis3079(db(),o,v)
    if(!await confirmAsk('Ajouter à la préparation du bon '+o.number+' ?',
      (basis?'Bureau CDQ · '+officeDetail(basis)+'. ':'')+
      (vehicles?(basis?'Trajets réels · ':'')+vehicles+' · ':'')+line.ugs+' · '+fmt(line.qty)+' km × '+money(line.price)+' = '+money(cents(line.price,line.qty)/100)+' avant taxes.'))return
    check(el.isConnected&&O.order(o.id)===o&&O.visit(v.id)===v&&vehicles===O.roadVehicles(o.id,v.id)&&JSON.stringify(line)===JSON.stringify(roadLine(o,v)),
      'Le trajet a changé. Vérifiez la préparation.')
    add('billingLines',{id:uid('extra'),...line,...audit()})
    await save('Kilométrage confirmé · '+o.number)
    O.redraw()
  })
  function hourRates(o,v,g) {
    if(!g.ready||g.covered||g.left<=0||!canPrepare(o)||o.kind!=='service'||o.noBill||
      invoices(o).length||!permitsBilling(o,v)||g.unit!=='h'||(g.group==='route'&&o.location==='Atelier'))return []
    const used=new Set(sourceRows(o,v).map(l=>l.ref))
    return visibleReferences().filter(p=>!used.has(p.id)&&grouping(p)===g.group&&rateFor(p))
      .map(p=>({...p,price:rateFor(p)}))
  }
  function hourLine(o,v,group) {
    if(!o||!v||o.id!==v.orderId||!canPrepare(o))return
    const g=breakdown(o,v).find(item=>item.group===group)
    if(!g||g.unit!=='h')return
    const key=v.id+'-'+group
    const p=hourRates(o,v,g).find(p=>p.id===value('rate-'+key))
    if(!p)return
    const qty=decimal(value('qty-'+key))
    check(milli(qty)<=milli(g.left),'La quantité dépasse le temps confirmé restant.')
    return {ref:p.id,orderId:o.id,visitId:v.id,clientId:o.clientId,name:p.name,detail:p.detail,ugs:p.sku,
      qty,plannedQty:qty,timeBasis:g.qty,unit:p.unit,price:p.price,date:v.date,reason:'',version:'visite-v1',extra:true}
  }
  // Un complément est un choix du Bureau, jamais une écriture de temps.
  // Après correction, recalculer la proposition sans modifier les originaux.
  function changedExtras(o){
    if(o.kind!=='service')return []
    const rows=extras(o).filter(l=>l.extra&&l.version==='visite-v1'&&['h','km'].includes(l.unit))
    if(!rows.length)return []
    const hours=confirmedHours(o),changes=[]
    for(const v of visits(o)){
      const local=rows.filter(l=>l.visitId===v.id)
      if(!local.length)continue
      for(const g of breakdown(o,v,hours)){
        const group=local.filter(l=>lineGroup(l)===g.group)
        if(!group.length)continue
        const corrected=hours?.get(v.id)?.[g.group+'At']
        const stale=group.some(l=>l.unit==='km'?l.qty!==g.qty:
          l.timeBasis!==undefined?l.timeBasis!==g.qty:g.left!==0&&corrected>l.at)
        if(!stale&&g.left>=0)continue
        const available=(milli(g.left)+group.reduce((n,l)=>n+milli(l.qty),0))/1000
        changes.push({visit:v.id,date:v.date,group:g.group,label:g.label,unit:g.unit,actual:g.qty,available,basis:g.basis,
          suggest:group.length===1&&(group[0].timeBasis===undefined||group[0].timeBasis===g.taken),
          ready:g.ready&&!g.covered&&available>=0&&permitsBilling(o,v),lines:group})
      }
    }
    return changes
  }
  function correctedPanel(o,changes){
    if(invoices(o).length)return box(warn('Une préparation existe déjà. Vérifiez l’écart au Bureau. Les montants enregistrés sont conservés.'))
    if(!canPrepare(o)||!O.commerceReady()||!changes.every(g=>g.ready))
      return box(warn('Vérifiez les lignes du bon, les heures confirmées et les tarifs au Bureau.'))
    return box(h('Compléments à confirmer')+sub('Les tarifs sont conservés. Le rapport signé reste intact.')+
      changes.map(g=>'<div class="cat-line">'+h(g.label+' · '+fmtDate(g.date))+
        sub((g.basis?officeDetail(g.basis):'Réel corrigé · '+fmt(g.actual)+' '+g.unit)+' · Disponible pour les compléments · '+fmt(g.available)+' '+g.unit)+
        (g.lines.length>1?sub('Répartissez la quantité entre les tarifs. Indiquez 0 pour retirer une ligne.'):'')+
        g.lines.map(l=>sub(l.ugs+' · '+fmt(l.qty)+' '+l.unit+' avant correction · '+rate(l))+
          (g.unit==='km'||g.suggest?
            sub('Proposition · '+fmt(g.available)+' '+g.unit+' = '+due(cents(l.price,g.available))):'')+
          (g.unit==='h'?input('corrected-'+l.id,'Heures à retenir',g.suggest?fmt(g.available):'','inputmode="decimal"'):'')
        ).join('')+'</div>').join('')+
      button('Vérifier le nouveau calcul','catReconcile',{order:o.id},'','time'))
  }
  function correctionProposal(o){
    const changes=changedExtras(o)
    check(changes.length&&canPrepare(o)&&!o.noBill&&!invoices(o).length&&O.commerceReady()&&
      changes.every(g=>g.ready),'Rouvrez le bon et vérifiez les corrections.')
    return changes.flatMap(g=>{
      let units=0
      const result=g.lines.map(l=>{
        const qty=g.unit==='km'?g.available:decimal(value('corrected-'+l.id),99999,true)
        if(g.unit==='km'&&qty)check(sharedOK(o,l.visitId),sharedWarning)
        units+=milli(qty)
        check(qty<=99999&&visitCard(l)&&rateFor(visitCard(l)),'Vérifiez le tarif et la quantité du complément.')
        return {line:l,actual:g.actual,qty}
      })
      check(units<=milli(g.available),'La répartition dépasse les heures confirmées.')
      return result
    })
  }
  act('catReconcile',async el=>{
    requireRates()
    const {o}=ctx(param())
    check(el.isConnected&&office()&&o&&o.id===el.dataset.order,'Rouvrez la préparation au Bureau.')
    const rows=correctionProposal(o),before=JSON.stringify(rows),actor=who().id
    const detail=rows.map(({line:l,qty})=>l.ugs+' · '+fmt(l.qty)+' → '+fmt(qty)+' '+l.unit+
      (qty?' · '+due(cents(l.price,qty)):' · Retrait')).join(' / ')
    if(!await confirmAsk('Actualiser les compléments du bon '+o.number+' ?',detail))return
    check(el.isConnected&&office()&&who().id===actor&&param().order===o.id&&O.order(o.id)===o&&
      JSON.stringify(correctionProposal(o))===before,'Nouvelle correction reçue. Vérifiez le calcul.')
    const choices=new Map(rows.map(r=>[r.line.id,r]))
    db().billingLines=arr('billingLines').flatMap(l=>{
      const choice=choices.get(l.id)
      if(!choice)return [l]
      const {qty,actual}=choice
      return qty?[{...l,qty,plannedQty:qty,...(l.unit==='h'?{timeBasis:actual}:{}),...audit()}]:[]
    })
    await save('Compléments revus après correction · '+o.number)
    O.redraw()
  })
  // Une première tranche fige aussi les compléments. Vérifier le solde du bon
  // entier et non les quantités choisies pour cette seule tranche.
  function serviceBalance(o) {
    if(o.kind!=='service'||o.noBill)return ''
    const hours=confirmedHours(o),left={travail:0,route:0,km:0}
    for(const v of visits(o))for(const g of breakdown(o,v,hours)){
      if(!g.covered&&g.left>0)left[g.group]+=milli(g.left)
    }
    return [left.travail&&'Sur place '+fmt(left.travail/1000)+' h',
      left.route&&'Route '+fmt(left.route/1000)+' h',
      left.km&&'Déplacement '+fmt(left.km/1000)+' km'].filter(Boolean).join(' · ')
  }
  function exclusionPanel(o,balance) {
    if(!balance)return ''
    return '<div class="stack">'+warn('Quantités sans tarif sur le bon · '+balance)+
      (invoices(o).length?sub('Une tranche a déjà verrouillé les compléments. Vérifie les quantités avant de poursuivre.'):
        sub('Ajoute les tarifs avant la première tranche. Pour exclure ces quantités de la facture, indique le motif.')+
        button('Revoir les heures et déplacements','catReviewBalance',{},'small','back'))+
      input('exclusion','Motif interne pour exclure ces quantités','','maxlength="180"')+'</div>'
  }
  act('catReviewBalance',()=>{
    const panel=field('actual')
    if(!panel)return
    for(const detail of panel.closest('section').querySelectorAll('details'))detail.open=true
    panel.focus()
    panel.scrollIntoView({block:'start'})
  })
  function actualPanel(o,changes) {
    const canAdd=canPrepare(o)&&O.commerceReady()&&!invoices(o).length&&!o.noBill&&!changes.length
    const hours=confirmedHours(o)
    return box('<h2 id="cat-actual" tabindex="-1">Heures et déplacements</h2>'+sub('Comparez les lignes avec les heures réelles hors temps interne. Un trajet compte une fois par véhicule.')+
      visits(o).map(v=>'<div class="cat-line"><strong>'+e(visitTag(v))+'</strong>'+
        (hours?.get(v.id)?.overlap?warn(hours.get(v.id).overlap+' min de chevauchement retirées du calcul. Pour chaque personne, la première plage conserve les minutes communes sur ce bon.'):'')+
        breakdown(o,v,hours).map(g=>{
          const vehicles=g.group==='km'&&O.roadVehicles?.(o.id,v.id)
          const detail=split('<b>'+g.label+'</b>',sub(fmt(g.taken)+' / '+fmt(g.qty)+' '+g.unit))+
            (g.basis?.valid?sub(officeDetail(g.basis)):'')+(vehicles?sub((g.basis?'Trajets réels · ':'')+vehicles):'')
          if(g.group==='km'&&o.kind==='service'&&!sharedOK(o,v.id))return detail+warn(sharedWarning)
          if (g.covered) return detail+sub(o.kind==='calibration'&&!extras(o).length?'Forfait à saisir sur le bon.':'Forfait enregistré.')
          if(g.basis&&!g.basis.valid)return detail+warn(officeWarning)
          if (g.left<0) return detail+warn(g.basis?officeWarning:'Quantité supérieure au réel. Le bon doit être revu.')
          if (!canAdd||g.left<=0) return detail
          if(g.group==='km'&&v.roadPlan?.ref&&o.kind==='service'){
            const planned=roadLine(o,v)
            return detail+(planned?sub(planned.ugs+' · '+fmt(planned.qty)+(g.basis?' km depuis le bureau CDQ × ':' km réels × ')+money(planned.price)+
              ' = '+money(cents(planned.price,planned.qty)/100)+' avant taxes')+
              button('Ajouter les kilomètres confirmés','catRoad',{visit:v.id},'small','add'):
              warn('Vérifier les kilomètres, le retour, le tarif et les frais déjà inscrits.'))
          }
          if(g.group==='km')return detail+warn('Aucun tarif kilométrique confirmé à la planification.')
          const candidates=hourRates(o,v,g)
          if(!candidates.length)return detail+warn(!g.ready||!permitsBilling(o,v)?
            'Vérifiez la signature ou la décision du Bureau, les feuilles de temps et les trajets.':'Aucun autre tarif horaire confirmé disponible pour cette visite.')
          const key=v.id+'-'+g.group
          return '<details><summary>'+e(g.label+' · '+fmt(g.left)+' '+g.unit+' sans tarif')+'</summary><div class="stack">'+detail+
            select('rate-'+key,'Tarif',choose('','Choisir une référence')+
              candidates.map(i=>choose(i.id,[i.name,i.detail,i.sku,rate(i)].join(' · '))).join(''))+
            input('qty-'+key,'Quantité à ajouter',fmt(g.left),'inputmode="decimal"')+
            button('Ajouter les heures confirmées','catExtra',{visit:v.id,group:g.group},'small','add')+'</div></details>'
        }).join('')+'</div>').join('')+
      (canAdd?sub('Aucune durée n’est convertie automatiquement en montant. Les ajouts figurent uniquement sur la préparation commerciale.'):''))
  }
  act('catExtra',async el=>{
    requireRates()
    const {o}=ctx(param()),v=O.visit(el.dataset.visit),group=el.dataset.group
    const line=hourLine(o,v,group),actor=who().id
    check(el.isConnected&&line,'Vérifiez la visite, les heures confirmées et le tarif du Bureau.')
    if(!await confirmAsk('Ajouter les heures au bon '+o.number+' ?',
      line.ugs+' · '+fmt(line.qty)+' h × '+rate(line)+' = '+due(cents(line.price,line.qty))+' avant taxes.'))return
    check(el.isConnected&&who().id===actor&&param().order===o.id&&O.order(o.id)===o&&O.visit(v.id)===v&&
      JSON.stringify(line)===JSON.stringify(hourLine(o,v,group)),'Les heures ou le tarif ont changé. Vérifiez la préparation.')
    add('billingLines',{id:uid('extra'),...line,...audit()})
    await save('Heures confirmées · '+o.number+' · '+line.ugs)
    O.redraw()
  })
  act('catDelExtra',async el=>{
    requireRates()
    const {o}=ctx(param()),l=byId('billingLines',el.dataset.id)
    check(canPrepare(o)&&l&&!['CDQ-CAL-FLAT','CDQ-CAL-EXTRA'].includes(l.ref)&&l.orderId===o.id&&!invoices(o).length,'La préparation est verrouillée.')
    db().billingLines.splice(db().billingLines.indexOf(l),1)
    await save('Retrait du complément · '+o.number)
    O.redraw()
  })
  const lockedRoadLine=(o,l)=>o.kind==='service'&&l.extra&&l.unit==='km'&&
    O.visit(l.visitId)?.roadPlan?.basis==='office-out-x2'
  function adjustments(o) {
    const adjustable=originalRows(o).filter(l=>!(l.unit==='h'&&o.kind==='service')&&!lockedRoadLine(o,l))
    if (o.kind==='calibration'||!canPrepare(o)||invoices(o).length||!adjustable.length) return ''
    const lines=billable(o)
    return box('<details><summary>Ajustements commerciaux</summary><div class="stack">'+
      sub('Chaque ajustement exige un motif. Les heures réelles, le stock, le tarif du catalogue et le rapport signé restent intacts.')+
      adjustable.map(l=>{
        const current=lines.find(x=>x.id===l.id)
        return '<div class="cat-line"><strong>'+e(l.name+' · '+l.ugs)+'</strong>'+
          sub(fmtDate(l.date)+' · Relevé initial '+fmt(l.qty)+' '+l.unit+' × '+valuation({...l,id:l.ref}))+
          grid(input('commercial-qty-'+l.id,'Quantité à facturer',current.qty,'inputmode="decimal"')+
          input('commercial-price-'+l.id,'Prix en CAD',current.price,'inputmode="decimal"'))+
          input('commercial-reason-'+l.id,'Motif ou référence','','maxlength="200"')+
          button('Valider cet ajustement','catAdjust',{id:l.id},'small','price')+'</div>'
      }).join('')+
      (o.adjustments||[]).slice().reverse().map(a=>sub(a.ref+' · '+fmt(a.qty)+' × '+money(a.price)+' · '+a.reason)).join('')+
      '</div></details>')
  }
  act('catAdjust',async el=>{
    const {o}=ctx(param())
    check(o.kind!=='calibration'&&canPrepare(o)&&!invoices(o).length,'Cette préparation est verrouillée.')
    const l=originalRows(o).find(row=>row.id===el.dataset.id)
    check(l&&!(o.kind==='service'&&l.unit==='h')&&!lockedRoadLine(o,l),'Tarif horaire ou ligne indisponible.')
    const qty=decimal(value('commercial-qty-'+l.id),l.qty,true,countUnit(l.unit))
    const price=decimal(value('commercial-price-'+l.id),999999,true)
    const reason=value('commercial-reason-'+l.id)
    check(reason,'Précisez le motif de cet ajustement.')
    if (!await confirmAsk('Confirmer '+fmt(qty)+' '+l.unit+' à '+money(price)+' ?',l.name+' · '+reason)) return
    ;(o.adjustments ||= []).push({id:uid('aj'),lineId:l.id,ref:l.ref,originalQty:l.qty,originalPrice:l.price,qty,price,reason,...audit()})
    await save('Ajustement commercial · '+o.number+' · '+l.ref)
    O.redraw()
  })
  act('catClose',async()=>{
    const {o}=ctx(param()),reason=value('closing'),actor=who().id
    const available=()=>canPrepare(o)&&!invoices(o).length&&!billable(o).some(l=>l.qty>0)
    requireRates()
    check(available()&&reason,'Vérifiez les lignes et indiquez le motif de fermeture.')
    if(!await confirmAsk('Fermer le bon sans facture ?',reason)) return
    requireRates()
    check(available()&&O.order(o.id)===o&&actor===who().id&&param().order===o.id&&value('closing')===reason,
      'Le bon a changé. Vérifiez la préparation.')
    o.status='closed'
    o.noBill={reason,...audit()}
    await save('Fermeture sans facturation · '+o.number)
    O.redraw()
  })
  function prepare(o,r) {
    const rows=r.rows.filter(l=>l.left>0)
    if(o.noBill)return box(sub('Fermé sans facture · '+o.noBill.reason))
    if(r.changes.length)return correctedPanel(o,r.changes)
    if(r.centsOpen===null&&(rows.length||invoices(o).length))return box(warn('Vérifie le décompte et les préparations avant de reprendre ce bon.'))
    const now=canPrepare(o)&&O.commerceReady()&&!r.projected
    const balance=serviceBalance(o)
    if (!rows.length) return box(empty(invoices(o).length?(balance?'Toutes les lignes tarifées ont été préparées.':'Toutes les quantités ont été préparées.'):'Aucune ligne à préparer.')+
      (balance?sub('Quantités sans tarif · '+balance):'')+
      (now&&!invoices(o).length?input('closing','Motif de la fermeture sans facturation','','maxlength="180"')+
        button('Fermer sans facturer','catClose',{},'small','protect'):''))
    if (now) O.after(()=>{
      const refresh=()=>{
        try {field('sum').textContent=due(totalSelected(rows).reduce((n,l)=>n+l.amount,0))}
        catch {field('sum').textContent='Quantité invalide'}
      }
      for (const l of rows) field('qty-'+l.id).addEventListener('input',refresh)
      refresh()
    })
    const list=rows.map(l=>{
      const qty=now?input('qty-'+l.id,'Quantité sur cette tranche',fmt(l.left),'inputmode="decimal"'):''
      const left='Reste '+fmt(l.left)+' '+l.unit+(l.used?' · Déjà préparé '+fmt(l.used):'')
      const balanceText=left+' · Reste à préparer '+dollars(amount(l,l.left,l.used))
      return listLine(l,sub(balanceText+' · '+fmtDate(l.date)+(l.ref==='CDQ-CAL-FLAT'?' · Forfait':l.extra?' · Complément':''))+
        (l.adjustment?sub('Ajustement · '+l.adjustment.reason):!l.version?sub('Relevé non daté. Confirmer le prix en CAD.'):'')+qty+
        (l.extra&&!['CDQ-CAL-FLAT','CDQ-CAL-EXTRA'].includes(l.ref)&&now&&!invoices(o).length?button('Retirer le complément','catDelExtra',{id:l.id},'small danger','delete'):''))
    }).join('')
    return box(h('Quantités à préparer')+sub('Montants provisoires avant taxes, sous réserve de l’entente. Aucune facture émise ni transmise.')+
      (now?sub('Pour une tranche partielle, ajustez les quantités. Saisissez 0 pour reporter une ligne.'):'')+list+
      (now?split('<b>Cette tranche</b>','<strong class="amount" id="cat-sum"></strong>')+
        exclusionPanel(o,balance)+input('approval','Référence du contrôle ou de l’autorisation','','maxlength="150"')+
        note('terms','Je confirme les tarifs en CAD à la date de chaque visite, les unités, les frais de transport et les lignes non facturées.')+
        note('partial','Le client a autorisé une préparation partielle si un solde demeure.')+
        button('Enregistrer la préparation','catInvoice',{},'','invoices'):
        r.projected?sub('Estimation interne du supplément. Aucune ligne ajoutée au bon ni aux préparations.'):
        !O.commerceReady()?sub('Consultation seulement.'):warn('Le bureau doit approuver le bon avant de préparer la facture.')))
  }
  function totalSelected(rows) {
    const selection=[]
    for (const l of rows) {
      const qty=decimal(value('qty-'+l.id),99999,true,countUnit(l.unit))
      if (!qty) continue
      const cost=amount(l,qty,l.used)
      selection.push({id:l.id,visitId:l.visitId,ref:l.ref,name:l.name,detail:l.detail,ugs:l.ugs,
        qty,price:l.price,unit:l.unit,amount:cost,used:l.used,version:l.version,extra:!!l.extra,adjustmentId:l.adjustment?.id||''})
    }
    return selection
  }
  // BEGIN CDQ_CLIENT_BILL. Cette fonction est également incorporée au moteur.
  function clientBill(data,invoice,meta,actor){
    const requireBill=(ok,text)=>{if(!ok)throw Error(text)}
    const validText=(v,n,optional=false)=>typeof v==='string'&&v.trim()===v&&v.length<=n&&
      (optional||v.length>0)&&!/[\x00-\x1f\x7f]/.test(v)
    const day=s=>typeof s==='string'&&/^(?:19|20)\d\d-\d\d-\d\d$/.test(s)&&
      Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
    const job=data.orders.find(o=>o.id===invoice.orderId)
    requireBill(job&&['approved','closed'].includes(job.status)&&!job.noBill&&job.clientId===invoice.clientId&&
      !invoice.issued&&invoice.received===0&&!invoice.payments.length&&invoice.lines.length&&
      Number.isSafeInteger(invoice.cents)&&invoice.cents>0&&invoice.lines.reduce((n,l)=>n+l.amount,0)===invoice.cents,
      'Vérifie le bon, la préparation et son solde.')
    const {number,date,dueDate,customer,address,po,terms,gstRate,qstRate,gstId,qstId,at}=meta
    requireBill(typeof number==='string'&&/^[A-Z0-9][A-Z0-9._/-]{0,31}$/.test(number)&&
      !data.invoices.some(x=>x.issued?.number===number||x.number?.toUpperCase()===number),
      'Entre un numéro de facture unique du Bureau, distinct du numéro de préparation.')
    requireBill(day(date)&&day(dueDate)&&dueDate>=date,'Vérifie les dates de facturation et d’échéance.')
    requireBill(validText(customer,180)&&validText(address,320)&&validText(po,160,true)&&validText(terms,360,true),
      'Vérifie la raison sociale, l’adresse de facturation, la commande et les conditions.')
    requireBill(typeof at==='string'&&Number.isFinite(Date.parse(at))&&new Date(at).toISOString()===at,'Instant d’émission invalide.')
    // Taux en millièmes de pourcentage. Un seul arrondi par taxe sur le sous-total en cents.
    const tax=(rate,id,caption)=>{
      requireBill(Number.isSafeInteger(rate)&&rate>=0&&rate<=100000&&validText(id,36,rate===0),
        'Vérifie le taux et le numéro d’inscription '+caption+'.')
      return Number((BigInt(invoice.cents)*BigInt(rate)+50000n)/100000n)
    }
    const gst=tax(gstRate,gstId,'TPS'),qst=tax(qstRate,qstId,'TVQ'),total=invoice.cents+gst+qst
    requireBill(Number.isSafeInteger(total)&&total<100000000000000,'Le total dépasse la capacité du document.')
    const ids=new Set(invoice.lines.map(l=>l.visitId))
    const days=new Map()
    for(const v of data.visits.filter(v=>v.orderId===job.id)){
      if(!ids.has(v.id)&&job.kind!=='calibration')continue
      const count=(v.calibrations||[]).length+(data.attachments||[]).filter(a=>a.orderId===job.id&&a.visitId===v.id&&a.scaleId).length
      days.set(v.date,(days.get(v.date)||0)+count)
    }
    const dates=[...days.entries()].sort(([a],[b])=>a.localeCompare(b))
    requireBill(dates.length&&dates.every(([d])=>day(d)),'Vérifie les journées de la préparation.')
    return {version:1,number,date,dueDate,customer,address,po,terms,gstRate,qstRate,gstId,qstId,
      subtotal:invoice.cents,gst,qst,total,job:job.number,dates,by:actor,at}
  }
  // Ces règles sont aussi incorporées au moteur par visites.py.
  function correctedDistance3079(data){
    const notes=(data.notices||[]).filter(n=>n.page==='trips'&&n.params?.change)
    const prior=new Set(notes.map(n=>n.params.change.basis))
    const latest=new Map(notes.filter(n=>!prior.has(n.id)).map(n=>[n.params.source,n.params]))
    return t=>{
      const p=latest.get(t.id)
      return p&&p.order===t.orderId&&p.visit===t.visitId?p.change.km:t.km
    }
  }
  // Une fiche peut changer après le déplacement. Seules les visites effectivement
  // engagées à l'ancien lieu sont figées, sans recopier les prix ou les kilomètres.
  function sameRoadSite3080(data,job,plan){
    const c=data.clients?.find(c=>c.id===job.clientId)
    const site=data.siteInstructions?.find(s=>s.id===job.clientId)?.address||c?.address||''
    return !!c&&plan.address===site&&(plan.originId||'')===(data.officeOrigin?.id||'')
  }
  function roadArchive3080(before,after){
    const saved=new Set(before.roadArchive||[])
    const done=new Set((before.trips||[]).filter(t=>!t.estimate).map(t=>t.visitId))
    for(const report of before.reports||[])for(const id of report.visitIds)done.add(id)
    for(const v of before.visits){
      const plan=v.roadPlan
      if(!plan||saved.has(v.id))continue
      const job=before.orders.find(o=>o.id===v.orderId)
      if(job&&(done.has(v.id)||['approved','closed'].includes(job.status))&&
        sameRoadSite3080(before,job,plan)&&!sameRoadSite3080(after,job,plan))saved.add(v.id)
    }
    return [...saved]
  }
  function roadSiteValid3080(data,job,v){
    return !!v?.roadPlan&&(data.roadArchive?.includes(v.id)||sameRoadSite3080(data,job,v.roadPlan))
  }
  // Un aller de référence et un retour identique par véhicule confirmé,
  // même si le véhicule a plusieurs occupants ou plusieurs segments.
  function officeRoadBasis3079(data,job,v){
    const plan=v?.roadPlan
    if(job?.kind!=='service'||plan?.basis!=='office-out-x2')return null
    const c=data.clients?.find(c=>c.id===job.clientId)
    const out=plan.out,units=Math.round(out*100)
    if(!c||v.orderId!==job.id||job.location==='Atelier'||!roadSiteValid3080(data,job,v)||
      plan.back!==out||!Number.isFinite(out)||out<=0||out>5000||Math.abs(out*100-units)>1e-6)return {valid:false,qty:0}
    const km=correctedDistance3079(data),assigned=new Set(v.vehicleIds),used=new Set()
    for(const t of data.trips||[]){
      if(t.orderId!==job.id||t.visitId!==v.id||t.estimate||!(km(t)>0))continue
      if(!t.vehicleId||!assigned.has(t.vehicleId))return {valid:false,qty:0}
      used.add(t.vehicleId)
    }
    return {valid:true,count:used.size,qty:units*2*used.size/100,out}
  }
  // Deux clients peuvent partager un trajet. Chaque portion reste limitée
  // au mouvement du véhicule après sa dernière correction.
  function validSharedDistance(data,orderId,visitId){
    const rides=(data.trips||[]).filter(t=>t.orderId===orderId&&t.visitId===visitId)
    if(!rides.length)return true
    const assigned=new Set(data.visits.find(v=>v.id===visitId&&v.orderId===orderId)?.vehicleIds||[])
    const km=correctedDistance3079(data)
    if(rides.some(t=>km(t)>0&&(!t.vehicleId||!assigned.has(t.vehicleId))))return false
    const linked=rides.filter(t=>t.sharedTripId)
    if(!linked.length)return true
    const trips=new Map(data.trips.map(t=>[t.id,t]))
    return linked.every(t=>{
      const base=trips.get(t.sharedTripId)
      return base&&!base.estimate&&!base.sharedTripId&&base.vehicleId===t.vehicleId&&km(t)<=km(base)
    })
  }
  function remittances(data,id){
    return (data.visits||[]).filter(v=>v.orderId===id&&v.delivery).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).flatMap(v=>
      v.delivery.items.map((_,item)=>{
        const receipts=v.delivery.receipts.filter(r=>r.delivered[item]>0)
        return {visit:v.id,reference:v.delivery.reference,item,receipts:receipts.map(r=>r.id),
          qty:receipts.reduce((sum,r)=>sum+r.delivered[item],0)}
      }).filter(r=>r.qty>0))
  }
  // Les tranches reprennent le même rapprochement. Il ne génère aucun débit.
  function validRemittances(data,id,links){
    const rows=remittances(data,id)
    if(!rows.length)return links===undefined
    if(!Array.isArray(links)||links.length!==rows.length)return false
    const seen=new Set(),parts=data.lines.filter(l=>l.orderId===id&&l.ref.startsWith('P'))
    return rows.every((r,idx)=>{
      const x=links[idx]
      if(!x||x.visit!==r.visit||x.reference!==r.reference||x.item!==r.item||x.qty!==r.qty||
        JSON.stringify(x.receipts)!==JSON.stringify(r.receipts)||Object.keys(x).length!==7)return false
      const sameVisit=parts.filter(l=>l.visitId===r.visit)
      const name=data.visits.find(v=>v.id===r.visit).delivery.items[r.item].name.trim().normalize('NFC').toUpperCase()
      const identical=sameVisit.filter(l=>[l.name,l.ugs].some(t=>t&&t.trim().normalize('NFC').toUpperCase()===name))
      if(x.mode==='line'){
        const line=sameVisit.find(l=>l.id===x.lineId)
        if(!line||line.qty!==r.qty||seen.has(line.id)||(identical.length&&!identical.includes(line)))return false
        seen.add(line.id)
        return true
      }
      return !identical.length&&['paid','covered'].includes(x.mode)&&typeof x.evidence==='string'&&
        !!x.evidence.trim()&&x.evidence.length<=120&&!/[\x00-\x1f\x7f]/.test(x.evidence)
    })
  }
  function billingReport(data,job,visitId){
    const report=(data.reports||[]).findLast(r=>r.orderId===job.id&&r.visitIds.includes(visitId))
    if(report?.status==='signed')return true
    if(!['absent','refused'].includes(report?.status)||!report.techSig||!report.reason?.trim())return false
    const event=job.signatureLog?.findLast(item=>item.report===report.id)
    return !!event?.note?.trim()&&(event.kind==='waived'||event.kind==='returned'&&report.status==='absent')
  }
  // END CDQ_CLIENT_BILL
  O.roadArchive3080=roadArchive3080
  O.roadSiteValid3080=roadSiteValid3080
  const issueAllowed=()=>O.team?.active&&O.sync?.clientInvoicesAllowed?.(O.remoteScope?.()||O.remote?.()?.scope)
  function billData(i){
    const rate=key=>{
      const s=value(key).replace(',','.')
      check(/^(?:0|[1-9]\d{0,2})(?:\.\d{1,3})?$/.test(s),'Saisis chaque taux de taxe ou 0 si elle ne s’applique pas.')
      return Math.round(Number(s)*1000)
    }
    return clientBill(db(),i,{
      number:value('billNo').toUpperCase(),date:value('billDate'),dueDate:value('billDue'),
      customer:value('billName'),address:value('billAddress'),po:value('billPO'),terms:value('billTerms'),
      gstRate:rate('billGST'),qstRate:rate('billQST'),gstId:value('billGSTId'),qstId:value('billQSTId'),
      at:new Date().toISOString()
    },who().id)
  }
  const billTotal=b=>'Sous-total '+due(b.subtotal)+' · TPS '+due(b.gst)+' · TVQ '+due(b.qst)+' · Total '+due(b.total)
  // Le site sert de proposition quand la fiche n’a aucune autre adresse.
  // La saisie du Bureau et les factures déjà émises restent indépendantes.
  const billingDefault=c=>db().billingAddresses?.find(s=>s.id===c?.id)?.address?.trim()||c?.billAddress?.trim()||c?.address?.trim()||O.effectiveContact?.(c)?.address?.trim()||''
  function billEditor(o,c,i,r){
    const back=link('Préparation du bon','invoices',{order:o.id},'small','back')
    const rows=i.lines.map(l=>split(sub(l.name+' · '+fmt(l.qty)+' '+l.unit),'<b>'+e(due(l.amount))+'</b>')).join('')
    if(i.issued)return wrap(row(back)+viewInvoice(i))
    const kmOK=billRoadsOK(o,i.lines)
    const name=i.client||c.name,addr=billingDefault(c)
    const before=arr('invoices').filter(x=>x.issued).sort((a,b)=>a.issued.at.localeCompare(b.issued.at)).at(-1)?.issued
    const initial=today(),later=new Date(initial+'T00:00:00Z')
    later.setUTCDate(later.getUTCDate()+30)
    const rate=(id,label)=>input(id,label,'','inputmode="decimal" maxlength="7"')
    O.after(()=>{
      const f=field('issue')
      const update=()=>{
        try{field('billSum').textContent=billTotal(billData(i))}
        catch(err){field('billSum').textContent=err.message}
      }
      f.oninput=update;f.afterRestore=update;update()
    })
    return wrap(split(h('Facture client · '+o.number),back)+
      box(sub(i.number+' · '+(i.partial?'Tranche partielle':'Préparation du bon'))+rows+
        split('<b>Avant taxes</b>','<b>'+e(due(i.cents))+'</b>'))+
      deliveryReview(o,issueAllowed())+
      '<section class="card stack cat-box" id="cat-issue">'+
      h('Facturation')+sub(addr&&!c.address?.trim()&&!c.billAddress?.trim()&&!db().billingAddresses?.find(s=>s.id===c.id)?.address?.trim()?
        'L’adresse de service est proposée pour cette facture. Vérifie l’adresse de facturation et les taux.':
        'Vérifie l’adresse de facturation et les taux pour ce client. La date proposée est modifiable.')+
      grid(input('billName','Facturé à',name,'maxlength="180"')+input('billAddress','Adresse de facturation',addr,'maxlength="320"'))+
      grid(input('billNo','Numéro de facture du Bureau','','maxlength="32"')+input('billPO','Commande du client',r.numbers.join(', '),'maxlength="160"'))+
      grid(input('billDate','Date de facturation',initial,'type="date"')+input('billDue','Échéance',later.toISOString().slice(0,10),'type="date"'))+
      grid(rate('billGST','TPS (%)')+input('billGSTId','Numéro de TPS',before?.gstId||'','maxlength="36"')+
        rate('billQST','TVQ (%)')+input('billQSTId','Numéro de TVQ',before?.qstId||'','maxlength="36"'))+
      input('billTerms','Conditions ou note imprimée sur la facture','','maxlength="360"')+
      '<strong id="cat-billSum" role="status"></strong>'+
      (issueAllowed()?'':warn('L’émission de factures n’est pas activée sur ce serveur. Tu peux vérifier le document en aperçu.'))+
      (r.changes.length?warn('Les heures ou le trajet ont changé depuis la préparation. Vérifie les écarts au Bureau.'):'')+
      row(button('Aperçu PDF','catBillPdf',{id:i.id,preview:1},'small','pdf')+
      (!kmOK?warn(visits(o).some(v=>officeChanged(o,v))?officeWarning:sharedWarning):'')+
      (issueAllowed()&&kmOK&&!r.changes.length?button('Émettre la facture','catIssue',{id:i.id},'primary','save'):''))+
      sub('La facture sera conservée au Bureau. Aucun courriel ni paiement automatique.')+'</section>')
  }
  const canIssue=(o,i)=>office()&&issueAllowed()&&teamConfirmed()&&i&&!i.issued&&O.order(o.id)===o&&
    byId('invoices',i.id)===i&&param().bill===i.id&&param().order===o.id&&
    billRoadsOK(o,i.lines)&&!review(o).concerns.length&&readyToInvoice(o)
  act('catIssue',async el=>{
    const {o,i}=lookupInvoice(el),form=field('issue')
    check(form?.contains(el)&&canIssue(o,i),'Relis les écarts du bon et attends la confirmation de l’équipe avant d’émettre.')
    const deliveries=checkDeliveries(o)
    const bill=billData(i),lines=JSON.stringify(i.lines),addressBefore=billingDefault(O.client(o.clientId))
    await O.makeInvoicePdf(i,bill,true)
    if(!await confirmAsk('Émettre la facture '+bill.number+' ?',bill.customer+' · '+due(bill.total)+
      ' CAD. Après confirmation, la facture est figée. Aucun envoi automatique.'))return
    check(el.isConnected&&canIssue(o,i)&&addressBefore===billingDefault(O.client(o.clientId))&&
      lines===JSON.stringify(i.lines)&&
      JSON.stringify({...billData(i),at:bill.at})===JSON.stringify(bill),
      'La préparation ou les renseignements ont changé. Vérifie la facture.')
    checkDeliveries(o,deliveries)
    i.issued=bill
    await save('Facture client · '+bill.number+' · '+o.number,{form})
    go('invoices',{order:o.id})
    toast('Enregistrement de la facture. Attends la confirmation de l’équipe avant de remettre le PDF.')
  })
  act('catBillPdf',async el=>{
    const {o,i}=lookupInvoice(el),preview=el.dataset.preview==='1'
    const bill=preview?billData(i):i.issued
    const addressBefore=preview?billingDefault(O.client(o.clientId)):''
    const active=()=>office()&&el.isConnected&&O.order(o.id)===o&&byId('invoices',i.id)===i&&
      (preview?!i.issued&&param().bill===i.id&&addressBefore===billingDefault(O.client(o.clientId)):!!bill&&bill===i.issued&&teamConfirmed())
    check(active(),'Attends la confirmation de la facture par le serveur avant de télécharger le PDF.')
    const pdf=await O.makeInvoicePdf(i,bill,preview)
    if(!active())return
    await O.exportQuote((preview?'Apercu-':'Facture-')+bill.number.replace(/[^A-Z0-9_-]/g,'-')+'.pdf',pdf,active)
  })
  function viewInvoice(i) {
    return box(split(h(i.number),badge(i.issued?'Facture client':'Préparation interne',i.issued?'good':'accent'))+
      sub(fmtDate(i.date)+' · '+i.approval+(i.partial?' · Tranche partielle':''))+
      i.lines.map(l=>split(sub(l.name+' · '+fmt(l.qty)+' '+l.unit),'<b>'+e(due(l.amount))+'</b>')).join('')+
      split('<b>Total avant taxes</b>','<strong class="amount">'+e(due(i.cents))+'</strong>')+
      button('Exporter la préparation CSV','catCsv',{id:i.id},'small','download')+
      i.payments.map(p=>split(sub(fmtDate(p.date)+' · '+p.reference),badge(due(p.amount),'good'))).join('')+
      (i.issued?box(h('Facture '+i.issued.number)+sub(i.issued.customer+' · '+fmtDate(i.issued.date))+
        sub(billTotal(i.issued))+button('Télécharger la facture PDF','catBillPdf',{id:i.id},'primary','pdf')):
        !i.payments.length&&i.cents>0?link('Préparer la facture client','invoices',{order:i.orderId,bill:i.id},'primary','invoices'):''))
  }
  function preparationStatus(o){
    if(o.noBill)return badge('Sans facture')
    if(!['approved','review','closed'].includes(o.status))return badge('À vérifier')
    const r=review(o)
    if(r.centsOpen===null||r.concerns.length)return badge('À vérifier')
    if(r.centsOpen>0)return badge((r.prepared?'Reste à préparer ':'À préparer ')+dollars(r.centsOpen),canPrepare(o)?'good':'')
    const issued=invoices(o).filter(i=>i.issued)
    if(issued.length&&issued.length===invoices(o).length)return badge(issued.length===1?'Facture '+issued[0].issued.number:issued.length+' factures','good')
    if(r.unpaid)return badge('Préparé non réglé '+dollars(r.unpaid),'accent')
    return badge(o.status==='closed'?'Soldé':'À vérifier')
  }
  route('invoices','Facturation','invoices',p=>{
    if (!office()) return blocked()
    if (!p.order) {
      const os=orders().slice().sort((a,b)=>Number(canPrepare(b))-Number(canPrepare(a)))
      return wrap(rateWarning()+box(h('Préparations et factures clients')+sub('Les préparations sont affichées avant taxes. Ouvre un bon pour vérifier ou télécharger sa facture.')+
        (os.map(o=>split(link(o.number+' · '+O.client(o.clientId).name,'invoices',{order:o.id},'small','invoices'),
        preparationStatus(o))).join('')||
          empty('Aucun bon.'))))
    }
    const {o,c}=ctx(p)
    if(!o) return blocked()
    const list=invoices(o),r=review(o)
    if(p.bill){
      const invoice=list.find(i=>i.id===p.bill)
      return invoice?billEditor(o,c,invoice,r):blocked()
    }
    return wrap(rateWarning()+split(h(o.number+' · '+c.name),visitLink(o))+
      row(link('Lignes du bon','lines',{order:o.id},'small','list')+link('Rapport','report',{order:o.id},'small','report')+
        link('Soumissions','quotes',{order:o.id},'small','opportunities'))+
      grid('<div class="stack">'+reviewBox(o,r)+actualPanel(o,r.changes)+adjustments(o)+list.map(viewInvoice).join('')+'</div>'+prepare(o,r)))
  })
  function readyToInvoice(o) {
    const allVisits=visits(o),details=O.totals(o.id),hours=confirmedHours(o)
    return !!allVisits.length&&!o.noBill&&!details.missing&&!details.estimates&&allVisits.every(v=>{
      if(!O.signed(o.id,v.id)||officeChanged(o,v))return false
      const groups=breakdown(o,v,hours)
      if(groups.some(g=>g.left<0||g.group==='route'&&g.covered&&g.taken>0&&o.kind==='service'))return false
      if(o.kind!=='service'||!sourceRows(o,v).some(l=>l.unit==='h'))return true
      return (!hours||hours.get(v.id)?.confirmed&&permitsBilling(o,v))&&
        sourceRows(o,v).filter(l=>l.unit==='h').every(l=>['travail','route'].includes(lineGroup(l))&&
          (lineGroup(l)!=='route'||o.location!=='Atelier'))
    })
  }
  act('catInvoice',async()=>{
    requireRates()
    const {o,c}=ctx(param())
    check(office()&&O.commerceReady()&&canPrepare(o),'Le Bureau doit approuver le bon et confirmer les tarifs.')
    const {rows,projected,concerns}=review(o)
    check(!projected&&!concerns.length,'Termine la vérification du bon et de sa commande avant la préparation.')
    check(rows.every(l=>combo(o,l)&&l.left>=0),'Un prix, une unité, une date ou une entente est à corriger.')
    check(readyToInvoice(o),'Vérifiez les heures, les signatures, les retours estimés et les frais dépassant les trajets réels.')
    const selected=totalSelected(rows.filter(r=>r.left>0))
    check(selected.length,'Sélectionnez au moins une quantité.')
    check(billRoadsOK(o,selected),sharedWarning)
    const partial=rows.some(l=>milli(l.left)>milli(selected.find(x=>x.id===l.id)?.qty||0))
    const balance=serviceBalance(o),reason=balance?value('exclusion'):''
    if(balance&&!reason)field('exclusion')?.focus?.()
    check(!balance||reason&&reason.length<=180,'Revois les heures et déplacements ou indique le motif pour exclure les quantités sans tarif.')
    const reference=value('approval')
    check(reference&&field('terms').checked&&(!partial||field('partial').checked),
      'Vérifiez les tarifs et précisez la référence du contrôle. Une préparation partielle exige une autorisation.')
    // La référence appartient à la préparation interne, jamais aux champs de la facture client.
    const exclusion=balance?'Exclusion · '+balance+' · Motif · '+reason:''
    const approval=exclusion?reference+' · '+exclusion:reference
    const sum=selected.reduce((n,l)=>n+l.amount,0)
    check(Number.isSafeInteger(sum),'Montant hors limites.')
    const id=uid('inv')
    const n=invoices(o).length+1,actor=who().id
    const deliveries=checkDeliveries(o)
    const approvedRows=JSON.stringify(rows)
    const effect=partial?'Le solde restera ouvert. Les compléments seront verrouillés.':'Le bon sera fermé. Aucune facture ne sera envoyée.'
    if (!await confirmAsk((balance?'Exclure ces quantités et enregistrer ':'Enregistrer ')+due(sum)+' avant taxes ?',
      exclusion?exclusion+'. '+effect:effect))return
    check(office()&&who().id===actor&&O.commerceReady()&&canPrepare(o)&&O.order(o.id)===o&&
      invoices(o).length===n-1,'La préparation a changé.')
    const current=review(o)
    check(billRoadsOK(o,selected),sharedWarning)
    check(readyToInvoice(o)&&!current.projected&&!current.concerns.length&&JSON.stringify(current.rows)===approvedRows&&
      current.rows.every(l=>combo(o,l))&&value('approval')===reference&&field('terms').checked&&
      serviceBalance(o)===balance&&(!balance||value('exclusion')===reason)&&
      (!partial||field('partial').checked)&&JSON.stringify(totalSelected(current.rows.filter(l=>l.left>0)))===JSON.stringify(selected),
      'La préparation a changé. Vérifie les quantités et confirme de nouveau.')
    checkDeliveries(o,deliveries)
    add('invoices',{id,number:'PR-'+o.number+'-'+n,orderId:o.id,clientId:c.id,client:c.name,site:c.site,date:today(),
      ...(deliveries.links?{deliveryLinks:deliveries.links}:{}),lines:selected,total:sum/100,cents:sum,received:0,paid:0,payments:[],approval,partial,...audit()})
    if (!partial) o.status='closed'
    o.paid=!partial&&invoices(o).every(i=>i.cents===i.received)
    await save('Préparation de facture · '+o.number)
    toast('Préparation conservée. Aucun envoi effectué.')
    O.redraw()
  })
  function lookupInvoice(el) {
    const {o}=ctx(param())
    const invoice=byId('invoices',el.dataset.id)
    check(office() && o && invoice && invoice.orderId===o.id,'Préparation inaccessible.')
    return {o,i:invoice}
  }
  act('catPayment',async el=>{
    const {o,i}=lookupInvoice(el)
    const amount=decimal(value('payment-'+i.id),9999999999999)
    const reference=value('reference-'+i.id)
    const paid=Math.round(amount*100)
    check(milli(amount)===paid*10&&paid>0&&paid<=i.cents-i.received,'Montant invalide ou supérieur au solde. Deux décimales au maximum.')
    check(fold(reference)&&!arr('invoices').some(inv=>inv.payments.some(p=>fold(p.reference)===fold(reference))),'Référence absente ou déjà utilisée.')
    if (!await confirmAsk('Consigner '+due(paid)+' ?',i.number+' · '+reference)) return
    i.payments.push({id:uid('pay'),amount:paid,reference,date:today(),...audit()})
    i.received+=paid
    i.paid=i.received/100
    o.paid=o.status==='closed'&&invoices(o).every(t=>t.cents===t.received)
    await save('Règlement interne · '+i.number)
    O.redraw()
  })
  act('catCsv',el=>{
    const {o,i}=lookupInvoice(el)
    const rows=[['Préparation interne','Date','Bon','Client','Visite','Ligne','Référence','UGS','Nom','Détail','Qté','Unité','Prix CAD','Montant avant taxes CAD'],
      ...i.lines.map(l=>[i.number,i.date,o.number,i.client,l.visitId,l.id,l.ref,l.ugs,l.name,l.detail,fmt(l.qty),l.unit,fmt(l.price),fmt(l.amount/100)])]
    const cell=x=>'"'+String(x||'').replace(/^([\s]*[=+@-])/,"'$1").replace(/"/g,'""')+'"'
    const csv=rows.map(row=>row.map(cell).join(';')).join('\r\n')
    O.download(i.number.replace(/[^A-Za-z0-9_-]/g,'_')+'.csv',new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}))
  })
})()

;
/* CDQ One · Planification des visites et gestion du répertoire. */
(() => {
  'use strict';
  const dateRE = /^(?:19|20|21)\d{2}-\d\d-\d\d$/;
  const timeRE = /^([01]\d|2[0-3]):([0-5]\d)$/;
  const dateObj = iso => new Date(iso + 'T12:00:00Z');
  const validDate = date => dateRE.test(date) && Number.isFinite(+dateObj(date)) &&
    dateObj(date).toISOString().slice(0, 10) === date;
  const shift = (date, days) => new Date(+dateObj(date) + days * 86400000).toISOString().slice(0, 10);
  const monday = date => shift(date, -((dateObj(date).getUTCDay() + 6) % 7));
  const short = (date, options = {}) => dateObj(date).toLocaleDateString('fr-CA', {
    day: 'numeric', month: 'short', timeZone: 'UTC', ...options
  });
  const weekday = date => ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'][dateObj(date).getUTCDay()];
  const dayNum = date => Number(date.slice(8));
  const pretty = str => str.replace(':', ' h ');
  const duration = mins => Math.floor(mins / 60) + ' h' + (mins % 60 ? ' ' + String(mins % 60).padStart(2, '0') : '');
  const fold = text => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().trim().replace(/\s+/g, ' ');
  const sortName = (a, b) => a.name.localeCompare(b.name, 'fr-CA', { numeric: true });
  const unique = list => Array.from(new Set(list));
  const byId = (list, id) => list.find(item => item.id === id);
  const getName = (list, id) => byId(list, id)?.name || 'Non attribué';
  const flatten = list => list.join('');
  const join = list => list.filter(Boolean).join(' · ');

  const O = window.One;
  const { route, act, db, save, go, button, link, esc, uid, today, toast, confirmAsk,
    who, office, notify, canSee, order, visit, client, after } = O;
  const wrap = html => '<div class="pl">' + html + '</div>';
  const group = html => '<div class="pl-tools pl-actions">' + html + '</div>';
  const card = html => '<section class="card pl-block">' + html + '</section>';
  const soft = text => '<span class="pl-soft">' + esc(text) + '</span>';
  const tip = msg => '<div class="pl-info">' + esc(msg) + '</div>';
  const errorBox = '<div class="pl-error" role="alert" tabindex="-1"></div>';
  const backTo = (msg, name = 'plan', params = {}) => wrap(tip(msg) + link('Retour', name, params, '', 'back'));
  const active = item => item.active !== false;
  const assigned = o => db().visits.filter(v => v.orderId === o.id);
  const dateOf = p => validDate(p.date) ? p.date : today();
  const buttonLink = (o, v) => link('Ouvrir le bon', 'order', {order:o.id, ...(v ? {visit:v.id} : {})}, '', 'bon');
  const nameOf = o => client(o.clientId)?.name || 'Compagnie non trouvée';
  // Noms proches : signaler les fiches à vérifier, sans fusion de comptes ni d'affectations.
  const personKey = value => fold(value).replace(/[\s.'’‐‑–—-]/g,'');
  function planningUsers(){
    const seen=new Map(), names=new Map();
    for(const u of db().users) {
      if(seen.has(u.id)) continue;
      seen.set(u.id,u);
      const key=personKey(u.name);
      if(!names.has(key)) names.set(key,[]);
      names.get(key).push(u.id);
    }
    for(const ids of names.values()) ids.sort();
    return [...seen.values()].map(u=>{
      const ids=names.get(personKey(u.name));
      if(ids.length===1) return u;
      const suffix=[u.role==='bureau'?'Bureau':'Terrain','fiche '+(ids.indexOf(u.id)+1),!active(u)&&'inactive'];
      return {...u,name:join([u.name,...suffix]),checkName:true};
    });
  }
  const teamNames = v => {
    const users=planningUsers();
    return unique(v.userIds).map(u=>getName(users,u)).join(', ');
  };
  const num = (o, v) => v.number || 'AP-' + o.number.replace(/^BT-/, '') + '-' + (assigned(o).findIndex(a => a.id === v.id) + 1);
  const done = v => v.userIds.length && v.userIds.every(u => O.visitDone(v.id, u));
  const protectedVisit = v => v.work || v.calibrations?.length || v.delivery?.receipts?.length;
  const inUse = (o, v) => !!(v ? protectedVisit(v) || O.signed(o.id,v.id) : assigned(o).some(a => protectedVisit(a)||a.delivery)) || ['hours','trips','daySheets','lines','billingLines','reports','attachments','quotes','invoices']
    .some(k => Array.isArray(db()[k]) && db()[k].some(i => i.orderId === o.id && (!v || i.visitId === v.id ||
      (!i.visitId && ['invoices','quotes','lines','billingLines'].includes(k)))));
  // Même garde pour l'horaire, la fiche du bon et les actions déjà ouvertes.
  const movable = (o, v) => o.status === 'open' && !inUse(o, v) &&
    !db().partRequests?.some(r => r.orderId === o.id && r.visitId === v.id) &&
    (office() || (v.userIds.length === 1 && v.userIds[0] === who().id && o.createdBy === who().id));
  const span = v => [O.localMinute(v.date,v.start), O.localMinute(v.end < v.start ? shift(v.date,1) : v.date,v.end)];
  const length = v => {
    const [start,end] = span(v);
    return end-start;
  };
  const range = v => pretty(v.start) + ' – ' + pretty(v.end) + (v.end < v.start ? ' (+1 j)' : '');
  const isNext = (v, d) => v.end < v.start && v.end !== '00:00' && shift(v.date, 1) === d;
  const onDay = (v,d) => v.date === d || isNext(v,d);
  O.onVisitDay = onDay;
  function planned(events,d) {
    const from=O.localMinute(d,'00:00'), to=O.localMinute(shift(d,1),'00:00');
    let cursor=from, n=0;
    for (const [start,end] of events.map(span).sort((a,b)=>a[0]-b[0])) {
      n+=Math.max(0,Math.min(end,to)-Math.max(cursor,start));
      cursor=Math.max(cursor,end);
    }
    return n;
  }
  const person = id => getName(db().users,id);
  const vehicle = id => getName(db().vehicles,id);
  const conflicts = (batch,orderId) => {
    const messages = [];
    batch.forEach((candidate, i) => {
      const [start, end] = span(candidate);
      for (const v of db().visits.concat(batch.slice(0, i))) {
        if (candidate.id && candidate.id === v.id || order(v.orderId)?.status==='cancelled') continue;
        if (Math.abs(+dateObj(candidate.date) - +dateObj(v.date)) > 86400000) continue;
        const [s,e] = span(v);
        if (s >= end || start >= e) continue;
        const clashes = [...candidate.userIds.filter(u => v.userIds.includes(u)).map(person),
          ...candidate.vehicleIds.filter(a => v.vehicleIds.includes(a)).map(vehicle)];
        if (!clashes.length) continue;
        const source = v.id && canSee(v.orderId) ? order(v.orderId).number : v.id ? 'Autre visite' : 'Autre date choisie';
        const label=join([clashes.join(', '), source, short(v.date), range(v)]);
        if(!v.id || v.orderId===orderId || !candidate.userIds.some(u=>v.userIds.includes(u)))
          throw Error('Conflit d’horaire. '+label);
        messages.push(label);
      }
    });
    return unique(messages);
  };
  const issue = (form, message) => {
    const preview = form.querySelector('#plAvailability');
    if (preview && preview.textContent === message) preview.textContent = '';
    const box = form.querySelector('.pl-error[role=alert]');
    box.textContent = message;
    box.focus();
    box.scrollIntoView({block:'nearest'});
  };
  function input(name, label, value = '', type = 'text', extra = '') {
    const text = type === 'textarea' ? '<textarea name="' + name + '" maxlength="' +
      (name === 'description' ? Math.max(2000,(value || '').length) : 2000) + '" ' + extra + '>' + esc(value || '') + '</textarea>' :
      '<input name="' + name + '" type="' + type + '" value="' + esc(value || '') + '" maxlength="' + (name==='origin'?450:180) + '" ' + extra + '>';
    return '<label class="pl-label">' + label + text + '</label>';
  }
  const select = (name, label, list, value, extra = '') => '<label class="pl-label">' + label + '<select name="' + name + '" ' + extra + '>' +
    flatten(list.map(([id,text]) => '<option value="' + esc(id) + '"' + (value === id ? ' selected' : '') + '>' + esc(text) + '</option>')) + '</select></label>';
  const fieldset = (name,title,list,ids) => '<fieldset class="pl-presets"><legend>' + title + '</legend><div class="pl-tools">' +
    (flatten(list.filter(active).map(item => '<label class="pl-check"><input type="checkbox" name="' + name + '" value="' + esc(item.id) + '"' +
      (ids.includes(item.id) ? ' checked' : '') + '>' + esc(item.name) + '</label>')) || soft('Aucun choix actif')) + '</div></fieldset>';
  const options = list => list.map(x => [x,x]);
  const heading = (n,label) => '<div class="pl-tools"><span class="pl-counter">' + n + '</span><h3>' + label + '</h3></div>';
  const tools = (form, fn) => {
    form.addEventListener('submit', e => { e.preventDefault(); form.querySelector('[data-commit] button')?.click(); });
    fn?.(form);
  };
  const bind = (selector, fn) => after(() => {
    const el = document.querySelector(selector);
    if (el) tools(el,fn);
  });
  const commit = (label,action,fields = {}) => '<div data-commit>' + button(label,action,fields,'','save') + '</div>';
  const dayList = (date, count) => Array.from({length:count}, (_,i) => shift(date,i));
  const daysFor = p => p.view === 'work' ? dayList(dateOf(p),5) : dayList(monday(dateOf(p)),7);
  const empty = text => '<p class="pl-tip">' + esc(text) + '</p>';
  const caption = (o,v) => join([num(o,v),o.number,nameOf(o),o.title,range(v)]);
  const tag = msg => '<span class="pl-pill">' + esc(msg) + '</span>';
  const plText = (v,d) => isNext(v,d) ? 'Suite jusqu’à ' + pretty(v.end) : range(v);
  const attr = (name,value) => ' data-' + name + '="' + esc(value) + '"';

  function calendarCell(v,d,u) {
    const o = order(v.orderId), canMove = movable(o,v);
    const style = done(v) ? 'pl-done' : o.location === 'Atelier' ? 'pl-shop' : '';
    const desc = caption(o,v);
    return '<button type="button" class="pl-ap ' + style + '" data-act="plOpen" title="' + esc(desc) + '" aria-label="' +
      esc(desc) + '"' + attr('visit',v.id) + (canMove && !isNext(v,d) ? ' draggable="true"' + attr('from',u) : '') + '>' +
      esc(join([o.priority === 'Urgente' ? 'Urgent' : '', nameOf(o)])) + '<small>' + esc(plText(v,d)) + '<br>' +
      esc(o.number) + '</small></button>';
  }
  function payLink(record,user,date){
    if(!record)return '';
    return link('Paie · '+duration(record.paid)+(record.internal?' · Interne saisi · '+duration(record.internal):''),
      'hours',{user,date},'small','time');
  }
  function calendar(p, days, visits) {
    const paid=O.calendarHours?.(days);
    const techs = planningUsers().filter(u => (!p.user || u.id === p.user) && (active(u) || visits.some(v => v.userIds.includes(u.id))));
    const rows = techs.map(u => {
      let total = 0;
      const cells = days.map(d => {
        const events = visits.filter(v => onDay(v,d) && v.userIds.includes(u.id));
        total += planned(events,d);
        const content = flatten(events.map(v => calendarCell(v,d,u.id)));
        return '<td' + attr('drop',d) + attr('tech',u.id) + '>' + (content || (!active(u) ? '—' :
          '<button type="button" class="pl-slot" data-act="plSlot" aria-label="' + esc('Planifier pour ' + u.name + ', ' + short(d)) + '">+</button>')) + payLink(paid?.get(u.id+'|'+d),u.id,d) + '</td>';
      });
      return '<tr><th scope="row">' + esc(u.name) + '<small>' + duration(total) + ' prévues</small>' +
        link('Feuille de temps','hours',{user:u.id,date:p.date},'small','time') + '</th>' + flatten(cells) + '</tr>';
    });
    return '<div class="pl-scroller" tabindex="0"><table class="pl-grid" aria-label="Répartition des rendez-vous"><thead><tr><th>Équipe</th>' +
      flatten(days.map(d => '<th scope="col"' + (d === today() ? ' class="pl-today"' : '') + '>' + weekday(d) + ' ' + dayNum(d) + '</th>')) +
      '</tr></thead><tbody>' + flatten(rows) + '</tbody></table></div>' +
      empty('Les heures prévues viennent des visites. La paie inclut le temps interne sans doubler les chevauchements. Sélectionne une visite ou glisse-la vers un autre créneau pour vérifier le changement avant de le confirmer.');
  }
  function agenda(date, visits, week) {
    const list = visits.filter(v => onDay(v,date));
    return '<div class="pl-split"><h2>' + weekday(date) + '. ' + short(date,{month:'long'}) + '</h2>' +
      (week ? link('Voir le jour','plan',{...week,date,view:'day',fromWeek:'1'},'small','deadline') :
        tag(list.length + ' visite' + (list.length > 1 ? 's' : ''))) + '</div>' +
      (flatten(list.map(v => {
        const o = order(v.orderId);
        const open = office() ? buttonLink(o,v) :
          link('Ouvrir le bon','order',{order:o.id,visit:v.id,planDate:date},'','bon');
        return '<article class="pl-day"' + attr('plan-visit',v.id) + attr('plan-date',date) +
          '><div class="pl-split"><b class="pl-time">' + esc(plText(v,date)) + '</b>' +
          tag(num(o,v)) + '</div><strong class="pl-title">' + esc(join([nameOf(o),o.title])) + '</strong>' +
          soft(join([o.number, teamNames(v), v.vehicleIds.map(vehicle).join(', ')])) + (v.note ? soft(v.note) : '') +
          group(open + (movable(o,v) ? link('Déplacer','appointment',{order:o.id, visit:v.id},'','move') : '')) + '</article>';
      })) || empty(week ? 'Aucune visite.' : 'Aucun rendez-vous pour cette journée et ces filtres.'));
  }
  // Le calendrier de répartition contient des commandes réservées au Bureau.
  // Sur le terrain, une seule liste personnelle, même pour les nuits à cheval
  // sur deux semaines. Le lien du lendemain garde l'identifiant d'origine.
  function personalWeek(params, days, visits) {
    return '<section class="stack" aria-label="Mes visites de la semaine">' +
      flatten(days.map(d => card(agenda(d, visits, params)))) + '</section>';
  }
  function pendingSheets(o) {
    return (db().daySheets || []).filter(s => s.orderId === o.id && s.done && s.next && !s.followVisitId);
  }
  function pendingItems(p) {
    const open = db().orders.filter(o => canSee(o.id) && (!p.order || o.id === p.order) && O.needsPlan(o));
    const items = open.flatMap(o => {
      const todo = pendingSheets(o);
      return !assigned(o).length ? [{o}] : todo.map(s => ({o,s}));
    });
    if (!items.length) return '';
    return card('<div class="pl-split"><h2>À planifier</h2>' + tag(items.length) + '</div><div class="pl-unplanned">' +
      flatten(items.map(({o,s}) => '<button type="button" class="pl-ap pl-shop" data-act="plPending"' + attr('order',o.id) +
        attr('sheet',s?.id || '') + (office() ? ' draggable="true"' : '') + '>' + esc(join([o.number,nameOf(o)])) +
        '<small>' + esc(join([s?.next || o.title,s?.nextDate && short(s.nextDate),s?.owner && person(s.owner),
          s?.reminder && 'Rappel le ' + short(s.reminder)])) + '</small></button>')) + '</div>');
  }
  function draft(p,td,source) {
    const {order:orderId, visit:visitId, from, sheet} = source;
    const user = td.dataset.tech, date = td.dataset.drop;
    const v = visit(visitId);
    const id = v?.orderId || orderId || p.order;
    const query = {date,user};
    if (from) query.from = from;
    if (sheet) query.sheet = sheet;
    if (v) query.visit = v.id;
    if (id) go('appointment',{...query,order:id});
    else go('newOrder', query);
  }
  function planEvents(p) {
    const el = document.querySelector('#plPlan');
    if (!el) return;
    el.addEventListener('change', e => {
      if (e.target.name) go('plan',{...p,[e.target.name]:e.target.value});
    });
    if (!office()) return;
    let drag;
    const clear = () => el.querySelectorAll('.pl-target').forEach(cell => cell.classList.remove('pl-target'));
    el.addEventListener('dragstart', e => {
      const cell = e.target.closest('button[draggable=true]');
      if (!cell) return;
      drag = {...cell.dataset};
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain','Planifier un rendez-vous');
    });
    el.addEventListener('dragend', () => {drag = null; clear();});
    el.addEventListener('dragover', e => {
      const td = e.target.closest('td[data-drop]');
      if (!td || !drag) return;
      e.preventDefault();
      clear();
      td.classList.add('pl-target');
    });
    el.addEventListener('drop', e => {
      const td = e.target.closest('td[data-drop]');
      if (!td || !drag) return;
      e.preventDefault();
      clear();
      draft(p,td,drag);
      drag = null;
    });
  }
  act('plSlot', el => {if (office()) draft(O.current().params, el.closest('td'), {});});
  act('plOpen', el => {
    const v = visit(el.dataset.visit);
    if (!v || !canSee(v.orderId)) return;
    go(movable(order(v.orderId),v) ? 'appointment' : 'order',{order:v.orderId,visit:v.id});
  });
  act('plPending', el => go('appointment',{order:el.dataset.order,sheet:el.dataset.sheet}));
  route('plan','Horaire et répartition','gantt',p => {
    const isOffice = office(), date = dateOf(p);
    const views = isOffice ? [['day','Jour'],['work','5 jours'],['week','Semaine']] : [['day','Jour'],['week','Semaine']];
    const view = views.some(([id])=>id===p.view) ? p.view :
      (isOffice && !matchMedia('(max-width:850px)').matches ? 'work' : 'day');
    const params = {date,view,order:p.order || '',user:isOffice ? (byId(db().users,p.user)?.id || '') : who().id};
    if (!isOffice && p.fromDay==='1') params.fromDay='1';
    if (!isOffice && p.fromWeek==='1' && view==='day') params.fromWeek='1';
    const visibleOrders = db().orders.filter(o => o.status!=='cancelled' && canSee(o.id));
    if (params.order && !byId(visibleOrders,params.order)) return backTo('Bon introuvable ou inaccessible.');
    const days = daysFor(params), step = view === 'work' ? 5 : 7;
    const visits = db().visits.filter(v => order(v.orderId)?.status!=='cancelled' && canSee(v.orderId) && (!params.user || v.userIds.includes(params.user)) &&
      (!params.order || v.orderId === params.order) && days.some(d => onDay(v,d)))
      .sort((a,b) => (a.date+a.start).localeCompare(b.date+b.start));
    const jump = (target,label,klass) => '<button type="button" data-act="plDate" class="pl-' + klass + '" aria-label="' + label + '"' +
      attr('date',target) + '>' + (klass === 'prev' ? '‹' : '›') + '</button>';
    const start = days[0], end = days[days.length-1];
    const title = short(start, start.slice(0,4) === end.slice(0,4) ? {} : {year:'numeric'}) + ' – ' + short(end,{year:'numeric'});
    after(() => {
      planEvents(params);
      if (!isOffice && p.focusVisit) {
        const row = [...document.querySelectorAll('[data-plan-visit]')].find(el =>
          el.dataset.planVisit===p.focusVisit && el.dataset.planDate===date);
        row?.scrollIntoView({block:'nearest'});
      }
    });
    return '<div id="plPlan" class="pl">' + (O.settings?.notice() || '') + '<div class="pl-split">' +
      group(link('Aujourd’hui','plan',{...params,date:today()},'small',isOffice?'deadline':'') +
        flatten(views.map(([id,label]) => link(label,'plan',{...params,view:id,
          fromWeek:!isOffice && id==='day' && (view==='week'||params.fromWeek) ? '1':undefined},
          view === id ? 'small primary':'small')))) +
      (params.order && order(params.order).status === 'open' ?
        link('Ajouter une visite','appointment',{order:params.order,date},'','add') :
        link('Nouveau bon','newOrder',{date},'','add')+(isOffice?link('Livraison','newOrder',{date,delivery:'1'},'','folder'):'')) + '</div>' +
      '<div class="pl-week">' + jump(shift(date,-step),'Période précédente','prev') + '<b>' + title + '</b>' +
      jump(shift(date,step),'Période suivante','next') + '</div>' +
      '<div class="pl-filters">' + select('order','Bon',[['','Tous les bons'],...visibleOrders.map(o => [o.id,join([o.number,nameOf(o)])])],params.order) +
      (isOffice ? select('user','Technicien',[['','Toute l’équipe'],...planningUsers().map(u => [u.id,u.name])],params.user) : '') +
      input('date',view === 'work' ? 'Premier jour' : 'Date',date,'date') + '</div>' +
      (view==='day' && isOffice && params.user ? payLink(O.calendarHours?.([date])?.get(params.user+'|'+date),params.user,date)||
        link('Feuille de temps','hours',{user:params.user,date},'small','time') : '') +
      (view === 'day' ? '<div class="pl-dates">' + flatten(days.map(d => {
        const n = visits.filter(v => onDay(v,d)).length;
        return '<button type="button" class="pl-date" data-act="plDate"' + attr('date',d) + ' aria-pressed="' + (d === date) +
          '" aria-label="' + short(d) + ', ' + n + ' visites"' + (d === today() ? ' aria-current="date"' : '') + '>' +
          weekday(d) + '<strong>' + dayNum(d) + '</strong><span class="pl-dots">' + '<i></i>'.repeat(Math.min(n,3)) + '</span></button>';
      })) + '</div>' + card(agenda(date,visits)) :
        isOffice ? calendar(params,days,visits) : personalWeek(params,days,visits)) +
      pendingItems(params) + '</div>';
  });
  act('plDate',el => go('plan',{...O.current().params,date:el.dataset.date}));

  // La suggestion suit les identifiants de l'équipe sélectionnée. Une
  // dérogation manuelle reste prioritaire jusqu'à une demande explicite.
  function defaultVehicles(ids) {
    if (!office()) return [];
    const options = new Set(db().vehicles.filter(active).map(v=>v.id));
    return unique(db().users.filter(u=>active(u) && ids.includes(u.id) && options.has(u.vehicleId))
      .map(u=>u.vehicleId));
  }
  // Les heures, trajets et signatures ne sont jamais recopiés lors d’une nouvelle visite.
  // La distance commerciale est une prévision du Bureau. Elle n'inscrit
  // ni heures, ni itinéraire réalisé, ni mouvement de stock.
  const routeInputs=new WeakMap();
  const kmText=x=>x.toLocaleString('fr-CA',{maximumFractionDigits:2})+' km';
  const kmValue=x=>/^\d{1,4}(?:[.,]\d{1,2})?$/.test(x.trim())?Number(x.trim().replace(',','.')):NaN;
  const kmValid=x=>Number.isFinite(x)&&x>0&&x<=5000&&Math.abs(x*100-Math.round(x*100))<1e-6;
  const officeBasis='office-out-x2';
  const kmEach=plan=>plan.basis===officeBasis?2*Math.round(plan.out*100):Math.round((plan.out+plan.back)*100);
  function plannedSummary(plan,ids){
    const count=unique(ids).length,each=kmEach(plan),total=each*count/100;
    return join([plan.basis===officeBasis?'Bureau CDQ · '+kmText(plan.out)+' × 2':'Aller '+kmText(plan.out),
      plan.basis!==officeBasis&&'retour '+kmText(plan.back),
      count>1&&kmText(each/100)+' par véhicule',
      count+(count===1?' véhicule':' véhicules'),kmText(total)+' prévus',
      office()&&plan.price>0?O.money(O.roadCost(plan.price,total))+' estimés avant taxes':'']);
  }
  O.roadSummary=(o,v)=>{
    const plan=v?.roadPlan;
    if(!plan)return '';
    const valid=o.location!=='Atelier'&&(office()&&O.roadSiteValid3080?O.roadSiteValid3080(db(),o,v):
      (O.effectiveContact(client(o.clientId))?.address||'')===plan.address);
    return card('<strong>Aller-retour depuis le bureau</strong>'+
      '<div>'+esc(plannedSummary(plan,v.vehicleIds))+'</div>'+soft(unique(v.vehicleIds).map(vehicle).join(', '))+
      (!valid?tip('Le lieu a changé. Revérifier le trajet.'):office()?soft(
        o.kind==='calibration'?'Estimation seulement. Vérifier le forfait avant facturation.':
        'Les kilomètres réels sont confirmés dans Trajets. La préparation reste à vérifier.'):''));
  };
  function roadEditor(v){
    if(!office())return '';
    const plan=v?.roadPlan, rates=(O.roadRates?.()||[]).map(r=>({...r}));
    if(plan?.ref){
      const prior=rates.find(r=>r.id===plan.ref);
      if(prior)prior.price=plan.price;
    }
    if(plan?.ref&&!rates.some(r=>r.id===plan.ref))
      rates.push({id:plan.ref,sku:plan.ref,name:'Tarif enregistré',price:plan.price});
    return '<section id="plRoad" class="pl-block" hidden><b>Aller-retour depuis le bureau</b>'+
      (db().officeOrigin?soft('Départ · '+db().officeOrigin.address):'')+
      '<div id="plRoadState" class="pl-soft" role="status"></div>'+
      '<button type="button" class="btn small" id="plRoadReuse" hidden></button>'+
      input('kmOut','Aller depuis le bureau CDQ (km)',plan?.out??'','text','inputmode="decimal"')+
      '<input name="kmBack" type="hidden" value="'+esc(plan?.back??'')+'">'+
      select('kmRate','Tarif du Bureau',[['','Distance seulement'],...rates.map(t=>[t.id,t.sku+' · '+t.name+' · '+O.money(t.price)+'/km'])],plan?.ref||'')+
      (!rates.length?soft('Aucun tarif kilométrique confirmé dans cette session. Tu peux prévoir les distances seules.'):'')+
      '<div id="plRoadTotal" aria-live="polite"></div>'+
      '<div class="pl-tools"><button type="button" class="btn small" id="plRoadRefresh">Recalculer</button>'+
      '<button type="button" class="btn small" id="plRoadClear">Retirer la prévision</button></div></section>';
  }
  function roadContext(form){
    const f=form.elements,o=form.id==='plAppointment'?order(O.current().params.order):null;
    const c=client(o?.clientId||f.client?.value);
    const address=c&&O.effectiveContact(c)?.address;
    const vehicles=unique([...form.querySelectorAll('input[name=vehicle]:checked')].map(x=>x.value));
    if(!office()||!vehicles.length||f.skip?.checked||(o?.location||f.location?.value)==='Atelier'||!c)return null;
    return {id:c.id,address:address||'',originId:db().officeOrigin?.id||'',vehicles,kind:o?.kind||f.kind?.value||''};
  }
  function roadValue(form){
    const state=routeInputs.get(form),ctx=state&&roadContext(form);
    if(!ctx)return {};
    const f=form.elements,ref=f.kmRate.value;
    if(!f.kmOut.value.trim()&&!f.kmBack.value.trim()&&!ref)return {};
    if(state.site!==JSON.stringify([ctx.id,ctx.address,ctx.originId]))return {error:'Le lieu a changé. Revérifie les distances.'};
    const out=kmValue(f.kmOut.value),back=state.legacy?kmValue(f.kmBack.value):out;
    if(!kmValid(out)||!kmValid(back))return {error:'Indique la distance aller en kilomètres ou retire la prévision.'};
    // Une modification de l'horaire ne remplace pas le prix convenu.
    const old=visit(form.dataset.visit)?.roadPlan;
    const rate=ref&&(old?.ref===ref?old:(O.roadRates?.()||[]).find(t=>t.id===ref));
    if(ref&&!rate)return {error:'Tarif à vérifier. Sélectionne de nouveau la référence.'};
    return {plan:{out,back,...(state.legacy?{}:{basis:officeBasis}),...(ctx.originId?{originId:ctx.originId}:{}),address:ctx.address,source:state.auto?'route':'manual',ref,price:rate?.price||0}};
  }
  // Une référence de planification pour le même site, distincte d'un trajet
  // réel et du tarif. Le choix explicite du Bureau ne crée aucune charge.
  function lastRoadPlan(ctx,omitted,approvedBasisOnly=false){
    if(!office()||!ctx?.address.trim())return;
    const eligible=new Set(db().orders.filter(o=>o.clientId===ctx.id&&o.location!=='Atelier'&&
      (o.status==='approved'||o.status==='closed')&&canSee(o.id)).map(o=>o.id));
    let last;
    const day=today();
    for(const v of db().visits){
      const p=v.roadPlan;
      if(!p||approvedBasisOnly&&(p.basis!==officeBasis||p.back!==p.out)||!eligible.has(v.orderId)||v.id===omitted||v.date>day||!validDate(v.date)||
         (p.originId||'')!==ctx.originId||db().roadArchive?.includes(v.id)||p.address!==ctx.address||!kmValid(p.out)||!kmValid(p.back))continue;
      if(!last||v.date+v.start>last.date+last.start)last=v;
    }
    return last;
  }
  function roadFailure(reply){
    if(reply?.status==='ambiguous')return 'Adresse du site à préciser.'
    if(reply?.status==='unavailable')return 'Service routier temporairement indisponible.'
    if(reply?.status==='denied')return 'Accès au calcul routier refusé. Vérifie le compte.'
    if(reply?.status==='changed')return 'Le site ou le dossier a changé. Actualise avant de recalculer.'
    const labels={office:'Coordonnées GPS du bureau manquantes ou invalides.',
      geocoder:'Service de localisation des adresses non configuré.',
      routing:'Fournisseur de calcul routier non configuré.',
      space:'Calcul routier non activé pour cet espace.'}
    return Object.keys(labels).filter(k=>reply?.issues?.includes(k)).map(k=>labels[k]).join(' ')||
      'Calcul routier indisponible dans cette session.'
  }
  function roadEvents(form){
    const el=form.querySelector('#plRoad');
    if(!el||!office())return;
    const f=form.elements,report=el.querySelector('#plRoadState'),total=el.querySelector('#plRoadTotal');
    const old=visit(form.dataset.visit)?.roadPlan;
    const state={site:null,serial:0,auto:false,legacy:false};
    routeInputs.set(form,state);
    let timer;
    const show=(ctx)=>{
      const {plan,error}=roadValue(form);
      total.textContent=error||(!plan?'':plannedSummary(plan,ctx.vehicles)+' par visite'+
        (ctx.kind==='calibration'?' · Vérifier le forfait, aucun ajout automatique à la facture.':''));
    };
    const stop=()=>{clearTimeout(timer);state.pending=false;state.serial++;};
    const reuse=el.querySelector('#plRoadReuse');
    const forget=()=>{if(reuse){reuse.hidden=true;reuse.onclick=null;reuse.textContent='';}};
    const offer=ctx=>{
      forget();
      if(!reuse||!stillCurrent(form)||f.kmOut.value.trim()||f.kmBack.value.trim())return;
      const v=lastRoadPlan(ctx,form.dataset.visit);
      if(!v)return;
      const {out,back}=v.roadPlan;
      reuse.textContent='Reprendre la prévision du '+O.fmtDate(v.date)+' · '+kmText(out)+' × 2';
      reuse.hidden=false;
      reuse.onclick=()=>{
        const now=roadContext(form);
        if(!now||!stillCurrent(form)||ctx.id!==now.id||ctx.address!==now.address||ctx.originId!==now.originId||
           f.kmOut.value.trim()||f.kmBack.value.trim()||lastRoadPlan(now,form.dataset.visit)!==v||
           v.roadPlan.out!==out||v.roadPlan.back!==back){forget();return;}
        stop();forget();state.auto=false;
        state.legacy=false;f.kmOut.value=f.kmBack.value=out;
        report.textContent='Prévision reprise du '+O.fmtDate(v.date)+'. Vérifie les distances et le tarif pour cette visite.';
        show(now);
      };
    };
    const clear=()=>{stop();forget();state.legacy=state.auto=false;f.kmOut.value=f.kmBack.value=f.kmRate.value=total.textContent='';};
    const refresh=(force=false)=>{
      const ctx=roadContext(form);
      el.hidden=!ctx;
      if(!ctx){
        if(state.pending)state.site=null;
        stop();
        return;
      }
      const key=JSON.stringify([ctx.id,ctx.address,ctx.originId]);
      if(!force&&key===state.site){show(ctx);return;}
      const initial=state.site===null;
      // Une nouvelle adresse invalide les distances ET le tarif du site précédent,
      // y compris lors d'un recalcul demandé après une mise à jour du dossier.
      if(key!==state.site||force)clear();
      state.site=key;
      if(initial&&old&&old.address===ctx.address&&(old.originId||'')===ctx.originId&&!force){
        f.kmOut.value=old.out;f.kmBack.value=old.back;f.kmRate.value=old.ref;
        state.legacy=old.basis!==officeBasis;
        state.auto=old.source==='route';
        report.textContent=state.legacy?'Prévision antérieure conservée. Changer l’aller applique la règle aller × 2.':'Prévision enregistrée.';
        show(ctx);return;
      }
      stop();forget();
      const serial=state.serial,scope=O.remoteScope?.()||O.remote?.()?.scope;
      const manual='Inscris la distance aller ou planifie sans distance.';
      if(!ctx.address.trim()){report.textContent='Adresse manquante. '+manual;show(ctx);return;}
      // Réutiliser uniquement l'aller d'une visite validée du même site.
      // Le tarif de l'ancienne visite et les trajets réels restent indépendants.
      const known=!force&&!ctx.originId&&lastRoadPlan(ctx,form.dataset.visit,true);
      if(known&&(!scope||scope.role==='bureau'&&scope.actor===who().id)){
        state.legacy=false;state.auto=false;
        f.kmOut.value=f.kmBack.value=known.roadPlan.out;
        report.textContent='Distance du site reprise du '+O.fmtDate(known.date)+'. Vérifie le tarif.';
        show(ctx);return;
      }
      const offline=window.navigator?.onLine===false;
      if(offline||!O.sync?.roundTrip||scope?.role!=='bureau'||scope.actor!==who().id){
        report.textContent=(offline?'Hors connexion. ':'Calcul routier indisponible. ')+manual;
        if(!scope||scope.role==='bureau'&&scope.actor===who().id)offer(ctx);
        show(ctx);return;
      }
      state.pending=true;report.textContent='Calcul du trajet routier…';
      timer=setTimeout(async()=>{
        if(serial!==state.serial)return;
        if(!stillCurrent(form)){stop();return;}
        let reply;
        try{reply=await O.sync.roundTrip(scope,ctx.id,ctx.address,ctx.originId);}catch(error){
          // Une indisponibilité de transport ne vaut ni confirmation du lieu,
          // ni autorisation de reprendre une adresse refusée par le serveur.
          if(error?.status===503||!error?.status&&(error?.transportInterrupted||window.navigator?.onLine===false))
            reply={status:'unavailable'};
          else if([401,403].includes(error?.status))reply={status:'denied'};
          else if([409,422].includes(error?.status))reply={status:'changed'};
        }
        if(state.serial!==serial)return;
        state.pending=false;
        const now=roadContext(form);
        if(!stillCurrent(form)||!now||now.id!==ctx.id||now.address!==ctx.address||now.originId!==ctx.originId){
          report.textContent=roadFailure({status:'changed'});return;
        }
        if(reply?.status==='ok'&&kmValid(reply.out)&&kmValid(reply.back)){
          f.kmOut.value=f.kmBack.value=reply.out;state.auto=true;state.legacy=false;
          report.textContent='Itinéraire routier depuis le bureau · aller × 2. Vérifie la distance. © OpenStreetMap contributors.';
        }else{
          report.textContent=roadFailure(reply)+' '+manual;
          if(['disabled','unavailable'].includes(reply?.status))offer(now);
        }
        show(now);
      },350);
    };
    el.querySelector('#plRoadRefresh').onclick=()=>refresh(true);
    el.querySelector('#plRoadClear').onclick=()=>{clear();report.textContent='Aucun déplacement prévu au bon.';};
    form.addEventListener('input',e=>{
      if(e.target.name==='kmOut'){
        stop();forget();state.auto=state.legacy=false;
        f.kmBack.value=f.kmOut.value;
        report.textContent='Aller saisi au Bureau · retour de même distance.';
      }
      refresh();
    });
    form.addEventListener('change',()=>refresh());
    form.querySelector('#plSuggestVehicles')?.addEventListener('click',()=>refresh());
    refresh();
  }
  function scheduleEditor(p,o,v,sheet,previous) {
    const last = o && assigned(o).sort((a,b) => b.date.localeCompare(a.date))[0];
    const base = v || last;
    const names = !office() ? [who().id] : v && p.user && p.from ?
      unique(v.userIds.map(u => u === p.from ? p.user : u)) : p.user ? [p.user] : base?.userIds || [];
    const date = previous ? shift(previous.date,previous.end < previous.start ? 1 : 0) :
      validDate(p.date) ? p.date : sheet?.nextDate || v?.date || today();
    const start = previous?.end || v?.start || '08:00';
    const end = previous ? String((Number(start.slice(0,2))+1)%24).padStart(2,'0') + start.slice(2) : v?.end || '10:00';
    const suggest = !v && office() && db().users.some(u=>active(u) && u.vehicleId);
    const defaults = suggest ? defaultVehicles(names) : [];
    // Sans véhicule habituel, garder le choix de la visite précédente de
    // cette équipe. Ne jamais reprendre le camion d'une autre équipe.
    const sameTeam = base && base.userIds.length===names.length && names.every(id=>base.userIds.includes(id));
    const selected = v || !suggest ? base?.vehicleIds || [] :
      defaults.length ? defaults : sameTeam ? base.vehicleIds : [];
    return '<div id="plSchedule" class="pl-block">' +
      input('date','Date de la visite',date,'date','required') +
      '<div class="pl-two">' + input('start','Début',start,'time','required') +
      input('end','Fin',end,'time','required') + '</div>' +
      '<div class="pl-tip" id="plDuration" aria-live="polite"></div>' +
      (!v ? '<div id="plExtra" class="pl-block"></div>' +
        button('Autre journée au même horaire','plAddDate',{},'small','add') : '') +
      (office() ? fieldset('user','Techniciens',planningUsers(),names) : tip('Technicien affecté · ' + who().name)) +
      (v?.roadPlan&&!office() ?
        tip('Véhicules de la prévision · '+selected.map(vehicle).join(', ')+'. Demande au Bureau tout changement de véhicule.')+
        selected.map(id=>'<input type="hidden" name="vehicle" value="'+esc(id)+'">').join('') :
        fieldset('vehicle','Véhicules',db().vehicles,selected)) +
      (suggest ? '<div class="pl-tools"><span class="pl-soft" id="plVehicleHint" role="status"></span>' +
        '<button type="button" class="btn small" id="plSuggestVehicles" hidden>Reprendre les véhicules habituels</button></div>' : '') +
      (office()?soft('Pour calculer l’aller-retour depuis le bureau, sélectionne les véhicules qui se rendent au site.'):'')+
      roadEditor(v)+input('note','Consignes de la visite',v?.note || sheet?.next || '','textarea') +
      '<div id="plAvailability" aria-live="polite"></div></div>';
  }
  function readSchedule(form,preview=false) {
    if(!preview&&routeInputs.get(form)?.pending&&roadContext(form))
      return {error:'Calcul routier en cours. Attends le résultat ou choisis « Retirer la prévision » pour continuer sans distance.'};
    const data = new FormData(form);
    const start = data.get('start'), end = data.get('end');
    const dates = data.getAll('date');
    const userIds = office() ? unique(data.getAll('user')) : [who().id];
    const vehicleIds = unique(data.getAll('vehicle'));
    const prior=form.dataset.visit&&visit(form.dataset.visit);
    if(!office()&&prior?.roadPlan&&JSON.stringify(vehicleIds)!==JSON.stringify(prior.vehicleIds))
      return {error:'Le Bureau doit vérifier les véhicules de cette prévision.'};
    const bad = (list,ids) => ids.some(id => !list.some(item => item.id === id && active(item)));
    if(!start || !end) return {error:'Indique le début et la fin de la visite.'};
    if (!dates.length || !dates.every(validDate) || !timeRE.test(start) || !timeRE.test(end) || start === end)
      return {error:'Choisis une date et deux heures différentes.'};
    if (unique(dates).length !== dates.length) return {error:'Une date est sélectionnée deux fois.'};
    if (!userIds.length || bad(db().users,userIds)) return {error:'Sélectionne au moins un technicien actif.'};
    if (bad(db().vehicles,vehicleIds)) return {error:'Un véhicule n’est plus disponible.'};
    const road=roadValue(form);
    if(road.error)return road;
    const batch = dates.sort().map(date => ({
      ...(road.plan?{roadPlan:{...road.plan}}:{}),
      id:form.dataset.visit || '',date,start,end,userIds:[...userIds],vehicleIds:[...vehicleIds],note:data.get('note').trim()
    }));
    let issues;
    try {
      batch.forEach(span);
      issues = conflicts(batch,form.id==='plAppointment' ? O.current().params.order : undefined);
    } catch (e) {
      return {error:e.message};
    }
    const warning=issues.length ? 'Chevauchement avec '+issues.join(' • ')+'. Les deux bons restent distincts. Chaque minute ne compte qu’une fois par personne pour la paie.' : '';
    return {batch,warning};
  }
  function reviewSchedule(form) {
    const area = form.querySelector('#plSchedule');
    if (!area) return;
    const {error,batch,warning} = readSchedule(form,true);
    const preview = form.querySelector('#plAvailability');
    preview.className = error || warning ? 'pl-error' : 'pl-info';
    preview.textContent = error || warning || join([batch.length + (batch.length > 1 ? ' visites' : ' visite'), 'Aucun conflit prévu']);
    form.querySelector('#plDuration').textContent = batch ?
      'Durée prévue · ' + duration(batch.reduce((n,v) => n+length(v),0)) +
      (batch[0].end < batch[0].start ? ' · Fin le lendemain' : '') : '';
  }
  function scheduleEvents(form) {
    const reset = form.querySelector('#plSuggestVehicles');
    const hint = form.querySelector('#plVehicleHint');
    const suggest = () => {
      if (!reset || !hint || form.dataset.visit || !office()) return;
      const selected = defaultVehicles(new FormData(form).getAll('user'));
      for (const node of form.querySelectorAll('input[name=vehicle]')) node.checked = selected.includes(node.value);
      hint.textContent = selected.length ? 'Véhicules habituels proposés. Vérifie le choix avant de confirmer.' :
        'Aucun véhicule habituel pour cette sélection.';
      reset.hidden = true;
    };
    if (reset && hint) {
      hint.textContent = 'Les véhicules habituels sont proposés selon les techniciens choisis.';
      reset.onclick = () => { suggest(); reviewSchedule(form); };
    }
    form.addEventListener('input',event => {
      if (reset && hint && !form.dataset.visit && office()) {
        if (event.target.name === 'vehicle') {
          reset.hidden = false;
          hint.textContent = 'Choix manuel conservé pour cette visite.';
        } else if (event.target.name === 'user' && reset.hidden) suggest();
      }
      form.querySelector('.pl-error[role=alert]').textContent = '';
      reviewSchedule(form);
    });
    roadEvents(form);
    reviewSchedule(form);
  }
  act('plAddDate',el => {
    const form = el.closest('form');
    const extra = form.querySelector('#plExtra');
    const dates = Array.from(form.querySelectorAll('input[name=date]')).map(f => f.value);
    if (dates.length >= 31) return toast('Enregistre ces visites avant d’ajouter un autre mois.','error');
    const last = dates[dates.length-1];
    extra.insertAdjacentHTML('beforeend','<div class="pl-split">' + input('date','Autre journée',validDate(last) ? shift(last,1) : '','date','required') +
      button('Retirer','plDropDate',{},'small','delete') + '</div>');
    reviewSchedule(form);
  });
  act('plDropDate',el => {
    const form = el.closest('form');
    el.closest('.pl-split').remove();
    reviewSchedule(form);
  });
  function assignedNotice(o,v,oldUsers,action) {
    const recipients = unique([...oldUsers,...v.userIds]);
    const message = join([action, o.number, num(o,v), nameOf(o), short(v.date), range(v)]);
    notify(message,'order',{order:o.id,visit:v.id},v.userIds);
    const former = recipients.filter(id => !v.userIds.includes(id));
    if (former.length) notify('Affectation retirée · ' + num(o,v),'plan',{date:v.date},former);
    if (!office()) notify(message,'order',{order:o.id,visit:v.id},[]);
  }
  function letter(index) {
    let str = '';
    do {
      str = String.fromCharCode(65 + index % 26) + str;
      index = Math.floor(index / 26) - 1;
    } while (index >= 0);
    return str;
  }
  function register(o,batch,edit,sheet) {
    const ids = [];
    for (const spec of batch) {
      const oldUsers = edit ? [...edit.userIds] : [];
      let v = edit;
      if (edit) {
        const prior = {date:v.date,start:v.start,end:v.end,userIds:v.userIds,vehicleIds:v.vehicleIds,note:v.note};
        const history = (v.planningHistory || []).concat({...prior,at:new Date().toISOString(),by:who().id});
        if(office()&&!spec.roadPlan)delete v.roadPlan;
        Object.assign(v,spec,{planningHistory:history});
      }
      else {
        let i = assigned(o).length, number;
        do { number = 'AP-' + o.number.replace(/^BT-/, '') + '-' + letter(i++); }
        while (db().visits.some(v => v.number === number) ||
          db().audit.some(e => e.retiredAppointment === number));
        v = {...spec,id:uid('ap'),number,orderId:o.id};
        db().visits.push(v);
      }
      ids.push(v.id);
      assignedNotice(o,v,oldUsers,edit ? 'Visite modifiée' : 'Nouvelle visite');
    }
    if (sheet) sheet.followVisitId = ids[0];
    return ids;
  }
  const first = batch => batch.length > 1 ? batch.length + ' visites' : 'la visite';
  const summarize = batch => join([batch.map(v => short(v.date)).join(', '),range(batch[0]),teamNames(batch[0]),
    batch[0].vehicleIds.map(vehicle).join(', '),
    batch[0].roadPlan&&plannedSummary(batch[0].roadPlan,batch[0].vehicleIds)+' par visite',
    batch[0].roadPlan?.source==='manual'&&'Confirmer l’aller vérifié depuis le bureau'+
      (db().officeOrigin?' ('+db().officeOrigin.address+')':'')+' vers '+(batch[0].roadPlan.address||'le site indiqué')]);
  const roadStillCurrent=(form,batch)=>{
    if(!batch.length)return true;
    const ids=unique(new FormData(form).getAll('vehicle'));
    if(routeInputs.get(form)?.pending||JSON.stringify(ids)!==JSON.stringify(batch[0].vehicleIds))return false;
    if(!routeInputs.has(form))return true;
    const now=roadValue(form);
    return !now.error && JSON.stringify(now.plan)===JSON.stringify(batch[0].roadPlan);
  };
  const stillCurrent = form => form.isConnected && form.dataset.rev === String(db().revision) &&
    form.dataset.author === who().id && form.dataset.mode === String(office());
  function formOpen(id,v) {
    return '<form id="' + id + '" class="pl"' + attr('rev',db().revision) + attr('author',who().id) + attr('mode',office()) + attr('visit',v?.id || '') + '>';
  }
  function sheetFor(p) {
    return (db().daySheets || []).find(s => s.id === p.sheet && s.orderId === p.order && s.done && s.next && !s.followVisitId);
  }
  function followPicker(o) {
    const waiting = pendingSheets(o);
    if (!waiting.length) return '';
    return select('follow','Suite à rattacher',[['','Nouvelle intervention indépendante'],
      ...waiting.map(s => [s.id,join([person(s.userId),s.next])])],'');
  }
  function followExisting(o,sheet) {
    if (!sheet || !office()) return '';
    const previous = visit(sheet.visitId);
    const choices = assigned(o).filter(v => v.id !== previous?.id &&
      (!previous || v.date+v.start > previous.date+previous.start));
    if (!choices.length) return '';
    const items = choices.map(v => [v.id,join([num(o,v),short(v.date),range(v)])]);
    return '<details><summary>Une visite est déjà prévue ?</summary><div class="pl-block">' +
      select('existing','Visite du même bon',items,items[0][0]) +
      button('Rattacher sans créer de visite','plFollow',{},'small','deadline') + '</div></details>';
  }
  act('plFollow',async el => {
    const form = el.closest('form'), p = O.current().params, o = order(p.order), sheet = sheetFor(p);
    const v = visit(form.elements.existing?.value);
    const previous = visit(sheet?.visitId);
    if (!office() || !sheet || !o || o.status !== 'open' || !v || v.orderId !== o.id || !previous ||
      v.date+v.start <= previous.date+previous.start) return issue(form,'Cette suite ne peut pas être rattachée.');
    if (!await confirmAsk('Rattacher la suite à ' + num(o,v) + ' ?', 'L’horaire existant sera conservé.')) return;
    if (!stillCurrent(form)) return toast('Les données ont changé. Rouvre la fiche.','error');
    sheet.followVisitId = v.id;
    notify(join([o.number,'Suite planifiée',sheet.next]),'order',{order:o.id,visit:v.id},v.userIds);
    await save(join([o.number,'Suite rattachée',num(o,v)]));
    go('order',{order:o.id,visit:v.id});
    toast('Suite rattachée à la visite.');
  });

  function canUnplan(o,v) {
    if (!o || !v || !office() || !canSee(o.id) || o.kind !== 'calibration' ||
        o.id !== v.orderId || !movable(o,v) || v.delivery || v.preparations?.length || v.startedAt || v.completedAt ||
        v.done || v.signed || v.status && !['open','planned','scheduled'].includes(v.status)) return false;
    try {
      const [start,end] = span(v);
      if (!(start * 60000 > Date.now() && end > start)) return false;
    } catch { return false; }
    // In addition to the editor's locks, protect follow-up references,
    // documents covering multiple visits and related expense submissions.
    return !['daySheets','hours','trips','lines','billingLines','attachments','reports',
      'quotes','invoices','expenses','feedback','stock','hourApprovals'].some(k =>
      (db()[k] || []).some(r => r.visitId === v.id || r.followVisitId === v.id ||
        r.visitIds?.includes(v.id) || r.lines?.some(l => l.visitId === v.id) ||
        (r.orderId === o.id && !r.visitId && !r.visitIds?.length)));
  }
  act('plUnplan',async el => {
    const form = el.closest('#plAppointment');
    const p = O.current().params, o = order(p.order), v = visit(p.visit);
    const current = () => form && stillCurrent(form) && O.current().name === 'appointment' &&
      O.current().params.order === o?.id && O.current().params.visit === v?.id &&
      el.dataset.visit === v?.id && form.dataset.visit === v?.id && !p.sheet &&
      order(p.order) === o && visit(p.visit) === v && canUnplan(o,v) &&
      !['blocked','conflict','denied'].includes(O.team.status());
    const stale = () => toast('Vérifie la synchronisation et rouvre ce rendez-vous.','error');
    if (!current()) return stale();
    if (form.querySelector('[data-team-edit],[data-dirty]'))
      return issue(form,'Enregistre tes modifications ou rouvre le rendez-vous avant de l’annuler.');
    const number = num(o,v), last = assigned(o).length === 1;
    const slot = a => join([short(a.date,{year:'numeric'}),range(a)]);
    const previous = v.planningHistory || [];
    const instructions = [...previous,v].filter(a => a.note?.trim())
      .map(a => 'Consignes archivées du ' + slot(a) + ' (rendez-vous annulé)\n' + a.note);
    // No client, employee, instructions or internal identifier in the audit label.
    const label = join(['Rendez-vous annulé',o.number,number,slot(v),
      previous.length && 'Plages précédentes : ' + previous.map(slot).join(' / ')]);
    const detail = join([o.number,nameOf(o),slot(v),teamNames(v)]) + '. ' +
      (last ? 'Le bon restera ouvert dans « À planifier ».' : 'Les autres rendez-vous du bon seront conservés.') +
      (instructions.length ? ' Les consignes seront conservées dans les détails du bon.' : '') +
      ' L’équipe assignée recevra un avis après synchronisation.';
    const original = JSON.stringify(v);
    if (!await confirmAsk('Retirer ce rendez-vous de l’horaire ?',detail)) return;
    if (!await O.checkCancellation(o)) return stale();
    if (!current() || JSON.stringify(v) !== original || form.querySelector('[data-team-edit],[data-dirty]')) return stale();
    const recipients = unique(v.userIds);
    if (instructions.length) o.description = [o.description,...instructions].filter(Boolean).join('\n\n');
    db().visits.splice(db().visits.indexOf(v),1);
    // An unassigned technician can lose access to this order. Address their
    // notice to the calendar date, without a stale link or client details.
    if (recipients.length) notify('Rendez-vous d’étalonnage annulé · ' + slot(v),'plan',{date:v.date},recipients);
    await save(label,{retiredAppointment:number});
    go('plan',{date:v.date,order:o.id});
    toast(last ? 'Rendez-vous annulé. Bon à planifier.' : 'Rendez-vous annulé. Les autres visites sont conservées.');
  });
  route('appointment','Rendez-vous','deadline',p => {
    const o = order(p.order), v = visit(p.visit), sheet = sheetFor(p);
    if (!o || !canSee(o.id) || (p.visit && (!v || v.orderId !== o.id))) return backTo('Rendez-vous inaccessible.');
    if (o.status !== 'open' || (p.sheet && (!sheet || p.visit)) || (v && !movable(o,v)))
      return wrap(tip('Cette visite est déjà traitée ou réservée au bureau. Les saisies sont conservées.') + buttonLink(o,v));
    bind('#plAppointment',scheduleEvents);
    return formOpen('plAppointment',v) +
      '<div class="pl-split"><div class="pl-entry"><h2>' + esc(join([o.number,nameOf(o)])) + '</h2>' + soft(o.title) +
      '</div>' + buttonLink(o,v) + '</div><div class="pl-editor">' +
      card(heading(1,v ? 'Modifier ' + esc(num(o,v)) : 'Ajouter une visite') +
        (sheet ? tip('Suite à donner · ' + sheet.next) + followExisting(o,sheet) : v ? '' : followPicker(o)) +
        scheduleEditor(p,o,v,sheet)) +
      card(heading(2,'Avant de confirmer') + (v ? tip(join(['Plage actuelle',short(v.date),range(v),teamNames(v)])) :
        tip('Une visite par date. Les prochaines visites auront leurs propres feuilles de temps et pièces.')) +
        (v?.planningHistory?.length ? '<details><summary>Historique des modifications</summary>' +
          flatten([...v.planningHistory].reverse().map(a => '<div class="pl-line pl-entry">' +
            '<b>' + esc(join([short(a.date,{year:'numeric'}),range(a)])) + '</b>' +
            soft(join([teamNames(a),a.vehicleIds.map(vehicle).join(', ')])) +
            soft('Modifié par ' + person(a.by) + ' le ' + O.fmtDate(a.at)) + '</div>')) + '</details>' : '') +
        soft('Un avis sera ajouté dans CDQ One pour chaque personne concernée.') + errorBox +
        commit(v ? 'Confirmer la modification' : 'Planifier','plSaveAppointment') +
        (canUnplan(o,v) ? button('Annuler ce rendez-vous','plUnplan',{visit:v.id},'danger','cancel') : '') +
        link('Retour à l’horaire','plan',{date:validDate(p.date) ? p.date : v?.date || today()},'ghost','back')) + '</div></form>';
  });
  act('plSaveAppointment',async el => {
    const form = el.closest('form');
    const p = O.current().params, o = order(p.order), v = visit(p.visit);
    const idSheet = p.sheet || form.elements.follow?.value;
    const sheet = idSheet ? sheetFor({...p,sheet:idSheet}) : null;
    if (!form.reportValidity()) return;
    if (!o || !canSee(o.id) || o.status !== 'open' || (p.visit && (!v || v.orderId !== o.id || !movable(o,v))) ||
      (idSheet && (!sheet || p.visit))) return issue(form,'Ce bon ou cette visite a été modifié.');
    const {error,batch,warning} = readSchedule(form);
    if (error) return issue(form,error);
    if (v && batch.length !== 1) return;
    const previous = sheet && visit(sheet.visitId);
    if (previous && batch[0].date+batch[0].start <= previous.date+previous.start)
      return issue(form,'La suite doit commencer après la visite initiale.');
    if (v && (db().daySheets || []).some(s => {
      const initial = s.followVisitId === v.id && visit(s.visitId);
      return initial && batch[0].date+batch[0].start <= initial.date+initial.start;
    })) return issue(form,'La suite doit commencer après la visite initiale.');
    if (!await confirmAsk((v ? 'Modifier ' + num(o,v) : 'Planifier ' + first(batch)) + ' sur ' + o.number + ' ?',join([warning,summarize(batch)]))) return;
    if (!stillCurrent(form) || (v && (visit(p.visit) !== v || !movable(o,v))))
      return toast('L’horaire a changé. Rouvre la visite.','error');
    if(!roadStillCurrent(form,batch))return issue(form,'Les véhicules, la distance ou le tarif ont changé. Confirme de nouveau la visite.');
    const ids = register(o,batch,v,sheet);
    if (v) O.reviewFollowups({orderId:o.id});
    await save(join([o.number,v ? 'Rendez-vous modifié' : 'Visites planifiées', summarize(batch)]));
    go('order',{order:o.id,visit:ids[0]});
    toast(v ? 'Rendez-vous modifié.' : 'Planification enregistrée.');
  });

  const editable = o => o.status === 'open' && !inUse(o) && (office() || o.createdBy === who().id);
  O.canEditOrder = editable;
  O.canMoveVisit = movable;
  O.needsPlan = o => o.status === 'open' && (!assigned(o).length || pendingSheets(o).length > 0);
  const clientsByName = () => db().clients.map(O.effectiveContact).sort(sortName);
  const clientName = c => join([c.name,c.site]);
  const kinds = [['','Autre intervention'],['calibration','Étalonnage'],['service','Appel de service']];
  O.mandate = o => o.kind === 'calibration' ?
    join(['Étalonnage',o.scaleCount && o.scaleCount + (o.scaleCount === 1 ? ' balance' : ' balances')]) :
    o.kind === 'service' ? 'Appel de service' : '';
  O.visitContact = (c,compact=false) => {
    const address = String(c.address || '').trim(), phone = String(c.phone || '').trim();
    // La copie, le dossier et les kilomètres conservent l’adresse telle que saisie.
    const destination = address.replace(/\s+/gu,' ');
    let gps = '';
    if (destination && destination.length <= 450 && !/[\u0000-\u001f\u007f-\u009f\ufffd]/u.test(destination)) {
      try { gps = encodeURIComponent(destination); } catch { /* Saisie Unicode incomplète. */ }
    }
    // Ne jamais transformer un poste ou un code de commande en chiffres du numéro.
    const digits = phone.replace(/\s*(?:poste|ext\.?|x|#)\s*\d+$/i,'').replace(/[\s().-]/g,'');
    const number = /^\+?\d{7,15}$/.test(digits) ? digits : '';
    const details = compact ? '' : join([address,c.contact,!number && phone]);
    if (!details && !address && !number) return '';
    return '<div class="pl-contact">' + (details ? '<div>' + esc(details) + '</div>' : '') +
      (gps ? '<a data-gps class="btn small" rel="noopener noreferrer external" target="_blank" href="' +
        esc('https://www.google.com/maps/dir/?api=1&travelmode=driving&dir_action=navigate&destination=' + gps) + '">' +
        O.icon('gps') + 'Itinéraire GPS</a>' : address ? soft('Vérifie ou copie l’adresse pour le GPS.') : '') +
      (!compact && address && c.id ? button('Copier l’adresse','plAddress',{client:c.id},'small','copy') +
        '<textarea data-address-copy aria-label="Adresse pour le GPS" hidden readonly>' + esc(address) + '</textarea>' : '') +
      (number ? '<a data-phone class="btn small" href="tel:' + number + '">' + O.icon('users') +
        'Appeler ' + esc(phone) + '</a>' : '') + '</div>';
  };
  const validSource = source => source?.kind === 'calibration' && source.status==='open' && canSee(source.id);
  const verifiedSites = new WeakMap();
  const sitePending = 'Attends la confirmation du client ou réessaie en ligne.';
  O.serviceParams = (id='') => {
    const clientId = id || O.serviceDirectory?.()?.selected || '';
    const matches = clientId ? db().orders.filter(o => o.clientId === clientId && validSource(o))
      .flatMap(o => assigned(o).filter(v => onDay(v,today()) && (office() || v.userIds.includes(who().id)))
        .map(v => ({sourceOrderId:o.id,sourceVisitId:v.id}))) : [];
    // L’entente de la journée doit être unique. Sinon le technicien choisit.
    return matches.length === 1 ? matches[0] : {service:'1',client:clientId};
  };
  route('newOrder','Bon de travail','bon',p => {
    const o = order(p.order);
    if (p.order && (!o || !canSee(o.id))) return backTo('Ce bon est inaccessible.','orders');
    if (o && !editable(o)) return wrap(tip('La modification du mandat est verrouillée. Les interventions restent liées au client choisi.') + buttonLink(o));
    const directory = !o && !p.sourceOrderId && !office() ? O.serviceDirectory?.() : null;
    const known = new Set(db().clients.map(c => c.id));
    const extra = (directory?.clients || []).filter(c => !known.has(c.id));
    if (!known.size && !extra.length) return wrap(tip(office() ? 'Aucune compagnie synchronisée depuis Étalonnage.' :
      'Ouvre Étalonnage en ligne et choisis la compagnie pour créer son premier appel de service.') +
      link('Étalonnage','calibration',{},'','etal'));
    const source = !o && p.sourceOrderId && order(p.sourceOrderId);
    if (!o && p.sourceOrderId && !validSource(source)) return backTo('Étalonnage inaccessible.','orders');
    const linked = source || o?.sourceOrderId;
    const service = !o && (!!source || p.service === '1' || !known.size);
    const id = o?.clientId || source?.clientId || p.client || '';
    const dueCount=!o&&!linked&&office()&&client(id)&&/^[1-9]\d{0,5}$/.test(p.dueCount||'')?Number(p.dueCount):null;
    const previous = source && assigned(source).find(v => v.id === p.sourceVisitId && (office() || v.userIds.includes(who().id)));
    if (source && p.sourceVisitId && !previous) return backTo('Visite d’étalonnage inaccessible.','orders');
    if (id && !known.has(id) && !extra.some(c=>c.id===id)) return backTo('Cette compagnie est inaccessible.','orders');
    const picker = (linked || o) ? [[id,clientName(O.effectiveContact(client(id)))]] :
      [['','Choisir une compagnie'], ...clientsByName().concat(extra).sort(sortName).map(c => [c.id,clientName(c)])];
    bind('#plOrder',form => {
      let ticket = 0;
      const relation = () => {
        const el = form.querySelector('#plRelation');
        if (!el) return;
        const clientId = form.elements.client.value;
        const choices = db().orders.filter(a=>a.clientId===clientId && validSource(a));
        el.innerHTML = form.elements.kind.value === 'service' && choices.length ?
          select('related','Bon d’étalonnage associé', [['','Aucun · appel indépendant'],
            ...choices.map(a => [a.id,join([a.number,a.title])])], '') : '';
      };
      const updateKind = () => {
        const count = form.elements.scaleCount;
        count.disabled = count.closest('label').hidden = form.elements.kind.value !== 'calibration';
        relation();
      };
      form.elements.kind.addEventListener('change',updateKind);
      updateKind();
      const update = () => {
        const id = form.elements.client.value, company = O.effectiveContact(client(id));
        const check = ++ticket, first = !!id && !company && extra.some(c=>c.id===id);
        verifiedSites.delete(form);
        for (const option of form.elements.kind.options) option.disabled = first && option.value !== 'service';
        if (first) {
          form.elements.kind.value = 'service';
          if (!form.elements.title.value.trim()) form.elements.title.value = 'Réparation';
        }
        updateKind();
        const address = form.querySelector('#plAddress');
        const clearPending = () => {
          const message = form.querySelector('.pl-error[role=alert]');
          if (message?.textContent === sitePending) message.textContent = '';
        };
        if (!first) clearPending();
        if (first) {
          address.textContent = 'Vérification du client et de son adresse…';
          form.querySelector('#plOthers').textContent = '';
          O.loadServiceSite(id).then(site => {
            if (!form.isConnected || ticket !== check || form.elements.client.value !== id) return;
            if (!site.current()) throw Error();
            verifiedSites.set(form,site);
            clearPending();
            address.textContent = join([site.client.address || 'Adresse à confirmer sur place',site.client.phone]);
          }).catch(() => {
            if (!form.isConnected || ticket !== check) return;
            address.textContent = '';
            const retry = document.createElement('button');
            retry.type = 'button'; retry.className = 'btn small'; retry.textContent = 'Réessayer';
            retry.addEventListener('click',update,{once:true});
            address.append('Client non confirmé. Vérifie ta connexion et la synchronisation du répertoire. ',retry);
          });
          return;
        }
        form.querySelector('#plAddress').textContent = company ? join([company.address,company.contact,company.phone]) : '';
        const others = db().orders.filter(a => canSee(a.id) && a.clientId === id && a.id !== o?.id && a.status === 'open');
        form.querySelector('#plOthers').innerHTML = others.length ?
          tip('Vérifie les bons ouverts avant de créer une autre intervention.') +
          group(flatten(others.map(a => link(a.number + ' · ' + a.title,'order',{order:a.id},'small','bon')))) : '';
      };
      form.elements.client.addEventListener('change',()=>{
        // Une quantité suggérée pour un autre client ne doit pas suivre le changement de dossier.
        if(dueCount&&form.elements.client.value!==id&&form.elements.scaleCount.value===String(dueCount))
          form.elements.scaleCount.value='';
        update();
      });
      update();
      scheduleEvents(form);
      const skip = form.elements.skip;
      if (skip) skip.addEventListener('change',() => {
        form.querySelector('#plOptional').disabled = skip.checked;
        form.querySelector('#plOptional').hidden = skip.checked;
      });
    });
    return formOpen('plOrder') + '<h2>' + (o ? 'Modifier ' + esc(o.number) : service ? 'Nouvel appel de service' : 'Nouveau bon de travail') + '</h2>' +
      (office()&&p.delivery==='1'?tip('Affecte la visite au technicien. Dans le bon, sélectionne « Prévoir une livraison » pour indiquer la commande et les quantités.'):'')+
      '<div class="pl-editor">' + card(heading(1,'Client et lieu') +
        select('client','Compagnie et site',picker,id,'required') +
        '<p class="pl-tip" id="plAddress"></p><div class="pl-block" id="plOthers"></div>' +
        select('location','Lieu',options(['Site','Atelier']),o?.location || source?.location || 'Site') +
        input('equipment','Équipement',o?.equipment || source?.equipment)) +
      card(heading(2,'Travail demandé') +
        (source ? tip('Bon distinct de ' + source.number + '. Inscris ici les heures et les pièces de la réparation pour une facturation séparée.') : '') +
        select('kind','Type de bon',linked || service ? [kinds[2]] : o?.kind==='calibration' ? [kinds[1]] : kinds,
          linked || service ? 'service' : o?.kind || (dueCount?'calibration':'')) +
        (!o && !source ? '<div id="plRelation"></div>' : '') +
        (o?.kind==='calibration' ? link('Créer un appel de service distinct','newOrder',{sourceOrderId:o.id},'small','add') : '') +
        input('scaleCount','Nombre de balances annoncées',o?.scaleCount??dueCount??'','number','required min="1" step="1" inputmode="numeric"') +
        input('title','Intervention',o?.title || (dueCount?'Étalonnage':service ? 'Réparation' : office()&&p.delivery==='1'?'Livraison':''),'text','required') +
        input('description','Détails',o?.description,'textarea') + select('priority','Priorité',options(['Normale','Urgente']),o?.priority || 'Normale')) +
      (o ? '' : card(heading(3,'Planification') +
        (office() ? '<label class="pl-check"><input type="checkbox" name="skip">Garder à planifier sans rendez-vous</label>' : '') +
        '<fieldset id="plOptional" class="pl-presets">' + scheduleEditor(p,null,null,null,previous) + '</fieldset>')) + '</div>' +
      errorBox + group(commit(o ? 'Enregistrer' : 'Créer le bon','plSaveOrder') +
        (o ? buttonLink(o) : source ? link('Annuler','order',{order:source.id,visit:previous?.id},'ghost','cancel') :
          link('Annuler','orders',{},'ghost','cancel'))) + '</form>';
  });
  function nextNumber() {
    // Le technicien ne dispose pas du dernier numéro de tous les sites.
    // Le préfixe distinct évite de concurrencer la séquence du bureau.
    if (O.team?.active && !office()) {
      let number;
      do { number = 'BT-T-' + uid('bt').slice(-12).toUpperCase(); }
      while (db().orders.some(o => o.number === number));
      return number;
    }
    const existing = db().orders.map(o => /^BT-(\d{1,8})$/.exec(o.number)).filter(Boolean);
    return 'BT-' + (existing.reduce((max,match) => Math.max(max,Number(match[1])),1000) + 1);
  }
  O.nextOrderNumber = nextNumber;
  act('plSaveOrder',async el => {
    const form = el.closest('form');
    if (!form.reportValidity()) return;
    const p = O.current().params, old = order(p.order);
    if (p.order && (!old || !editable(old) || !canSee(old.id))) return issue(form,'Ce bon est verrouillé.');
    const data = new FormData(form);
    const fields = {clientId:data.get('client'),title:data.get('title').trim(),description:data.get('description').trim(),
      priority:data.get('priority'),equipment:data.get('equipment').trim(),location:data.get('location')};
    if (old && old.clientId !== fields.clientId) return issue(form,'Le client du bon est verrouillé.');
    const site = !old && !client(fields.clientId) ? verifiedSites.get(form) : null;
    if (fields.clientId && !client(fields.clientId) && (!site || site.client.id !== fields.clientId || !site.current()))
      return issue(form,sitePending);
    const company = O.effectiveContact(client(fields.clientId) || site?.client);
    if (!company || !fields.title) return issue(form,'Choisis une compagnie et décris l’intervention.');
    const kind = data.get('kind');
    if ((site || p.service === '1') && kind !== 'service') return issue(form,'Choisis Appel de service.');
    if (old?.kind === 'calibration' && kind !== 'calibration')
      return issue(form,'Crée un appel de service distinct pour conserver l’étalonnage.');
    if (!kinds.some(([value]) => value === kind)) return issue(form,'Type de bon invalide.');
    if (kind) fields.kind = kind;
    if (kind === 'calibration') {
      fields.scaleCount = Number(data.get('scaleCount'));
      if (!Number.isSafeInteger(fields.scaleCount) || fields.scaleCount < 1)
        return issue(form,'Indique le nombre de balances à étalonner.');
    }
    const sourceId = p.sourceOrderId || data.get('related');
    if (!old && sourceId) {
      const source = order(sourceId);
      if (!validSource(source) || source.clientId !== company.id || kind !== 'service' ||
          (p.sourceVisitId && !assigned(source).some(v => v.id === p.sourceVisitId && (office() || v.userIds.includes(who().id)))))
        return issue(form,'Vérifie le bon d’étalonnage et le client.');
      fields.sourceOrderId = source.id;
    }
    if (old?.sourceOrderId && (kind !== 'service' || old.clientId !== company.id))
      return issue(form,'Cet appel de service doit rester lié à son client.');
    if (old && (kind !== 'calibration' || old.clientId !== company.id) && db().orders.some(a => a.sourceOrderId === old.id))
      return issue(form,'Un appel de service est lié à ce bon d’étalonnage. Conserve son type et son client.');
    if (old && old.clientId !== fields.clientId && (db().opportunities || []).some(x => x.orderId === old.id))
      return issue(form,'Un bon créé à partir d’une opportunité doit rester lié à son client.');
    const {error,batch,warning} = old || (office() && data.has('skip')) ? {batch:[]} : readSchedule(form);
    if (error) return issue(form,error);
    const number = old?.number || nextNumber();
    if (!await confirmAsk((old ? 'Modifier ' : 'Créer ') + number + ' ?',join([clientName(company),company.address,O.mandate(fields),fields.title,
      fields.sourceOrderId && 'Étalonnage associé · '+order(fields.sourceOrderId).number,
      warning,batch.length ? summarize(batch) : !old && 'À planifier']))) return;
    if (!stillCurrent(form)) return toast('Les données ont changé. Rouvre le formulaire.','error');
    if(!roadStillCurrent(form,batch))return issue(form,'Les véhicules, la distance ou le tarif ont changé. Confirme de nouveau le bon.');
    if (site) {
      if (!site.current() || verifiedSites.get(form)!==site || form.elements.client.value !== site.client.id || client(site.client.id))
        return issue(form,'Le client ou la session a changé. Rouvre le bon.');
      db().clients.push({...site.client});
    }
    const o = old || {id:uid('bt'),number,status:'open',created:today(),createdBy:who().id};
    if (!kind) delete o.kind;
    if (kind !== 'calibration') delete o.scaleCount;
    Object.assign(o,fields);
    if (!old) db().orders.push(o);
    const ids = register(o,batch);
    if (old) for (const v of assigned(o)) assignedNotice(o,v,[], 'Bon modifié');
    await save(join([o.number,old ? 'Mandat modifié' : 'Bon créé',fields.title]));
    go('order',{order:o.id,...(ids.length ? {visit:ids[0]} : {})});
    toast(o.number + (old ? ' modifié.' : ' créé.'));
  });

  const originAllowed=()=>office()&&O.sync?.roadOriginAllowed?.(O.remoteScope?.()||O.remote?.()?.scope);
  function originCard(){
    if(!office())return '';
    const a=db().officeOrigin;
    return card('<details><summary>Départ des trajets du bureau CDQ</summary>'+
      (originAllowed()?'<div class="stack" id="plOrigin">'+
        input('origin','Adresse du bureau avec ville et code postal',a?.address||'','text','required')+
        soft('Les nouvelles visites utiliseront ce départ. Les trajets effectués et les rapports restent inchangés.')+
        button('Confirmer le départ','plOriginSave',{},'','save')+'</div>':
        soft('Actualise la connexion à un service compatible pour modifier le départ.'))+'</details>');
  }
  async function saveLocations(data,patch,label,form){
    const prior={};
    const archive=O.roadArchive3080(data,{...data,...patch});
    if(archive.length)patch.roadArchive=archive;
    for(const k of Object.keys(patch)){prior[k]=data[k];data[k]=patch[k];}
    try{await save(label,{form});}
    catch(error){
      if(db()===data)for(const k of Object.keys(patch))if(data[k]===patch[k]){
        if(prior[k]===undefined)delete data[k];else data[k]=prior[k];
      }
      throw error;
    }
    O.redraw();
  }
  act('plOriginSave',async el=>{
    if(!el.isConnected||!originAllowed()||O.current().name!=='clients')return;
    const field=el.closest('#plOrigin')?.querySelector('[name=origin]');
    if(!field?.reportValidity())return;
    const address=field.value.trim().normalize('NFC'),data=db(),rev=data.revision,actor=who().id;
    if(!address||address.length>450||/[\p{Cc}\p{Cf}]/u.test(address))return toast('Vérifie l’adresse du bureau.','error');
    if(address===data.officeOrigin?.address)return toast('Le départ est déjà enregistré.');
    if(!await confirmAsk('Confirmer le nouveau départ du bureau ?',address+
      ' · Revérifie les visites prévues. Sans itinéraire confirmé, saisis l’aller vérifié.'))return;
    if(!el.isConnected||!originAllowed()||db()!==data||data.revision!==rev||who().id!==actor||
       address!==field.value.trim().normalize('NFC'))return toast('Vérifie de nouveau le départ.','error');
    await saveLocations(data,{officeOrigin:{id:uid('office'),address}},'Départ du bureau · nouvelle adresse');
  });
  const siteLabels={site:'Établissement',address:'Adresse de service (rapports et itinéraire)',billAddress:'Adresse de facturation distincte (facultative)',contact:'Personne à joindre',phone:'Téléphone',email:'Courriel',
    access:'Accès au site',safety:'Consignes de sécurité',hours:'Heures de réception',dock:'Porte de livraison',ppe:'Protection requise',sectors:'Secteurs'};
  O.siteInstructions=c=>c&&(db().siteInstructions||[]).find(r=>r.id===c.id);
  O.effectiveContact=c=>{
    const info=O.siteInstructions(c);
    if(!info)return c;
    const out={...c};
    for(const key of ['site','address','contact','phone','email'])if(info[key])out[key]=info[key];
    return out;
  };
  function siteCard(c){
    const info={...O.siteInstructions(c),billAddress:db().billingAddresses?.find(r=>r.id===c.id)?.address};
    const notes=['access','safety','hours','dock','ppe','sectors'];
    if(!office()){
      const details=notes.map(k=>detail(siteLabels[k],info[k])).join('')+
        detail('Commande (PO)',info.poRequired===true?'Obligatoire':info.poRequired===false?'Facultative':'');
      return details?card('<h3>Consignes de l’établissement</h3><div class="pl-three">'+details+'</div>'):'';
    }
    // La liste, les visites et le portail ouvrent la même fiche. Un seul jeu de champs.
    const base=client(c.id);
    const field=k=>input(k,siteLabels[k],info[k]||c[k]||'',k==='email'?'email':k==='phone'?'tel':'textarea',
      (base?.[k]?'placeholder="Par défaut · '+esc(base[k])+'" ':'')+(
      k==='contact'?'rows="1" style="min-height:46px"':
      (k==='address'||k==='billAddress'?'rows="2" style="min-height:64px"':'')));
    return card('<div id="plSite" class="stack"><h3>Coordonnées</h3>'+
      field('address')+(originAllowed()?field('billAddress'):'')+
      '<div class="pl-three">'+['contact','phone','email'].map(field).join('')+'</div>'+
      '<details><summary>Établissement et consignes</summary><div class="pl-three">'+
      ['site',...notes].map(field).join('')+
      select('poRequired','Commande (PO)',[['','À confirmer'],['yes','Obligatoire'],['no','Facultative']],
        info.poRequired===true?'yes':info.poRequired===false?'no':'')+'</div></details>'+
      button('Enregistrer la fiche','plSiteSave',{client:c.id},'','save')+'</div>');
  }
  act('plSiteSave',async el=>{
    const id=el.dataset.client, c=client(id),form=document.getElementById('plSite');
    if(!office()||!c||!el.isConnected||!form||O.current().params.client!==id)return;
    if(['conflict','blocked','denied'].includes(O.team?.status?.())||O.remoteState?.()?.reload||
       O.profileMatches?.(c)===false)
      return toast('Fiche non enregistrée. Vérifie le dossier client et la synchronisation dans Sauvegardes.','error');
    const info={id},billing=form.querySelector('[name="billAddress"]'),canBill=originAllowed()&&!!billing;
    if(billing&&!canBill&&billing.value.trim()!==(db().billingAddresses?.find(r=>r.id===id)?.address||''))
      return toast('Accès à la facturation expiré. Reprends la saisie après reconnexion au Bureau.','error');
    const defaults=[];
    let billAddress='';
    for(const key of Object.keys(siteLabels)){
      const field=form.querySelector('[name="'+key+'"]');
      if(key==='billAddress'&&!canBill)continue;
      if(!field)return toast('La fiche est incomplète. Rouvre le dossier avant d’enregistrer.','error');
      if(!field.reportValidity())return;
      const val=field.value.trim();
      if(key==='address'&&val!==O.siteInstructions(c)?.address&&val.length>450)return toast('L’adresse de service est trop longue.','error');
      if(key==='billAddress'&&(val.length>320||/[\x00-\x1f\x7f]/.test(val)))return toast('Vérifie l’adresse de facturation.','error');
      if(!val&&c[key])defaults.push(siteLabels[key]);
      if(key==='billAddress')billAddress=val;
      else if(val&&(O.siteInstructions(c)?.[key]||val!==c[key]))info[key]=val;
    }
    const po=form.querySelector('[name=poRequired]').value;
    if(po)info.poRequired=po==='yes';
    const rows=[...(db().siteInstructions||[])];
    const i=rows.findIndex(x=>x.id===id);
    if(i<0)rows.push(info);else rows[i]=info;
    const data=db(),next={siteInstructions:rows};
    if(canBill&&billAddress!==(data.billingAddresses?.find(r=>r.id===id)?.address||'')){
      next.billingAddresses=(data.billingAddresses||[]).filter(r=>r.id!==id);
      if(billAddress)next.billingAddresses.push({id,address:billAddress});
    }
    if(!originAllowed()&&O.roadArchive3080(data,{...data,...next}).length!==(data.roadArchive||[]).length)
      return toast('Actualise le service du Bureau avant de déplacer ce site.','error');
    await saveLocations(data,next,'Fiche interne · '+c.name,form);
    toast(defaults.length?'Fiche enregistrée. Valeurs du répertoire reprises pour '+defaults.join(', ')+'.':
      'Fiche enregistrée sur cet appareil. Suivi dans Sauvegardes.');
  });
  function serviceHistory(c,orders){
    const jobs=new Set(orders.map(o=>o.id));
    const visits=db().visits.filter(v=>jobs.has(v.orderId)).sort((a,b)=>b.date.localeCompare(a.date));
    return card('<h3>Visites et balances</h3>'+ (visits.map(v=>{
      const o=order(v.orderId);
      const items=(v.calibrations||[]).map(x=>'<li>'+esc(join([x.scaleId,x.serial,x.conformity==='nonconforming'?'Non conforme':'Conforme']))+'</li>').join('');
      const reports=db().reports.filter(r=>r.orderId===v.orderId&&r.visitIds.includes(v.id));
      return '<div class="pl-line"><b>'+esc(join([O.fmtDate(v.date),o.number]))+'</b><div>'+
        (items?'<ul>'+items+'</ul>':'')+soft(join([o.title,reports.length+' rapport(s) de service']))+'</div>'+buttonLink(o,v)+'</div>';
    }).join('')||empty('Aucune visite accessible pour ce site.')));
  }
  act('plOpenCalibration',async el=>{
    const c=client(el.dataset.client);
    if(!c||O.current().params.client!==c.id||!el.isConnected||el.disabled)return;
    el.disabled=true;
    try{
      const result=await parent.CDQOneQualification?.openCompany(window,el.dataset.portal==='yes');
      if(result!=='ok')toast(result==='other'?'Ferme le dossier déjà ouvert dans Étalonnage.':
        result==='pending'?'Actualise la synchronisation avant de rouvrir la fiche.':'Vérifie le compte, la connexion et les tâches en cours.','error');
    }finally{el.disabled=false}
  });
  function clientOrders(id) {
    return db().orders.filter(o => o.clientId === id && canSee(o.id));
  }
  // BEGIN CDQ_SERVICE_SITES
  // Import Bureau ponctuel. Seule l'empreinte est livrée avec l'application.
  // Seul le dernier lot relu exclut les sites fermés et les fiches laissées en attente.
  const approvedSites='db5ac0e89ce15e978772ae40021af6b125c098e00561b13e9d1585052b6ef77c';
  function serviceSites(data,sites){
    const clients=new Map(),used=new Set((data.siteInstructions||[]).map(s=>s.id));
    for(const c of data.clients){
      if(clients.has(c.id))throw Error('Deux compagnies ont le même identifiant. Vérifie le répertoire.');
      clients.set(c.id,c);
    }
    const rows=[];
    for(const {id,name,address} of sites){
      const c=clients.get(id);
      if(!c||c.name!==name||used.has(id)||c.address?.trim())continue;
      used.add(id);
      rows.push({id,address});
    }
    return rows;
  }
  function siteImportOpen(){
    const page=O.current();
    return office()&&O.team?.active===true&&page.name==='clients';
  }
  function siteImportCard(){
    if(!siteImportOpen())return '';
    return '<details id="plSitesImport"><summary>Importer des adresses de service vérifiées</summary><div class="stack">'+
      soft('Choisis le fichier CDQ approuvé. Les fiches déjà renseignées et les adresses de facturation seront conservées.')+
      '<label>Fichier des adresses<input type="file" id="plSitesFile" accept=".json,application/json"></label>'+
      button('Vérifier le lot','plSitesLoad',{},'','save')+'</div></details>';
  }
  act('plSitesLoad',async el=>{
    if(!el.isConnected||el.disabled||!siteImportOpen())return;
    const input=document.getElementById('plSitesFile'),file=input?.files?.[0];
    if(!file||file.size>102400)return toast('Choisis le fichier JSON vérifié de CDQ.','error');
    const data=db(),actor=who().id,revision=data.revision;
    const current=()=>el.isConnected&&input.isConnected&&input.files[0]===file&&siteImportOpen()&&
      who().id===actor&&db()===data&&data.revision===revision;
    const changed=()=>toast('Le répertoire ou la sélection a changé. Vérifie de nouveau le lot.','error');
    el.disabled=true;
    try{
      const bytes=await file.arrayBuffer();
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
      if(!current())return changed();
      if(hash!==approvedSites)return toast('Ce fichier ne correspond pas au lot vérifié par CDQ. Aucune modification.','error');
      const {sites}=JSON.parse(new TextDecoder().decode(bytes));
      const rows=serviceSites(data,sites);
      if(!rows.length)return toast('Aucune adresse à ajouter. Les fiches sont conservées.');
      if(!await confirmAsk('Ajouter '+rows.length+' adresses de service ?',
        (sites.length-rows.length)+' fiches du lot laissées intactes. Les coordonnées de facturation ne changent pas.'))return;
      if(!current()||JSON.stringify(serviceSites(data,sites))!==JSON.stringify(rows))return changed();
      const prior=data.siteInstructions;
      const next=[...(prior||[]),...rows];
      data.siteInstructions=next;
      try{await save('Adresses de service · '+rows.length+' ajouts vérifiés')}
      catch(err){
        if(db()===data&&data.siteInstructions===next){
          if(prior===undefined)delete data.siteInstructions;
          else data.siteInstructions=prior;
        }
        throw err;
      }
      O.redraw();
      toast(rows.length+' adresses enregistrées sur cet appareil. Suivi dans Sauvegardes.');
    }finally{el.disabled=false}
  });
  // END CDQ_SERVICE_SITES
  route('clients','Compagnies','team',() => {
    const companies = clientsByName();
    after(() => {
      const list = document.querySelector('#plDirectory');
      if (!list) return;
      list.querySelector('input').addEventListener('input',e => {
        const tokens = fold(e.target.value).split(' ');
        let count = 0;
        list.querySelectorAll('[data-company]').forEach(row => {
          row.hidden = !tokens.every(t => row.dataset.company.includes(t));
          if (!row.hidden) count++;
        });
        list.querySelector('#plCount').textContent = count + ' / ' + companies.length;
        list.querySelector('#plMissing').hidden = count > 0;
      });
    });
    return '<div class="pl" id="plDirectory"><div class="pl-split"><h2>Répertoire <span class="pl-pill" id="plCount">' +
      companies.length + '</span></h2>' + '</div>' +
      input('filter','Nom, site, contact ou adresse','','search','placeholder="Rechercher une compagnie"') +
      originCard() + siteImportCard() +
      card('<div>' + flatten(companies.map(c => {
        const shortName = clientName(c);
        return '<div class="pl-split pl-line"' + attr('company',fold([c.name,c.contact,c.address,c.site,c.phone,c.email].join(' '))) + '>' +
          '<div class="pl-entry"><b class="pl-title">' + esc(shortName) + '</b>' +
          soft(join([c.contact,c.address])) + '</div>' + group(link('Fiche','client',{client:c.id},'small','list') +
            link('Nouveau bon','newOrder',{client:c.id},'small','add')) + '</div>';
      })) + '</div><p id="plMissing"' + (companies.length ? ' hidden' : '') + '>'+(companies.length?'Aucun résultat pour cette recherche.':'Aucune compagnie accessible avec ce profil.')+'</p>') + '</div>';
  });
  const detail = (label,value) => value ? '<div class="pl-entry">' + soft(label) + '<strong>' + esc(value) + '</strong></div>' : '';
  act('plAddress',async el => {
    const company = client(el.dataset.client);
    const text = company && O.effectiveContact(company)?.address;
    if (!text) return toast('L’adresse est absente.','error');
    try {
      await navigator.clipboard.writeText(text);
      toast('Adresse copiée. Colle-la dans ton GPS.');
    } catch {
      const target = el.closest('.pl-contact')?.querySelector('[data-address-copy]') || document.querySelector('#plAddressCopy');
      if (!target || !el.isConnected) return toast('Copie impossible. Sélectionne l’adresse affichée.','error');
      target.value = text;
      target.hidden = false;
      target.focus();
      target.select();
      toast('L’adresse est sélectionnée. Utilise la commande Copier.');
    }
  });
  route('client','Fiche client','folder',p => {
    const c = O.effectiveContact(client(p.client));
    if (p.client && !c) return backTo('Compagnie introuvable.','clients');
    if (c) {
      const orders = clientOrders(c.id);
      const contactInfo = (office()?detail('Entente ALCOA',c.account):
        soft('Coordonnées en consultation · les modifications se font en mode Bureau.')+
        '<div class="pl-three">' + detail('Site',c.site) + detail('Adresse',c.address) +
        detail('Contact',c.contact) + detail('Téléphone',c.phone) + detail('Courriel',c.email) +
        '</div>') +
        O.visitContact(c,true) +
        (c.address ? group(button('Copier l’adresse pour le GPS','plAddress',{client:c.id},'small','copy')) +
          '<textarea id="plAddressCopy" aria-label="Adresse pour le GPS" hidden readonly>' + esc(c.address) + '</textarea>' : '') +
        (c.notes ? tip(c.notes) : '');
      return wrap('<h2>'+esc(c.name)+'</h2>'+ (office()?siteCard(c):'')+
        (contactInfo.replace(/<[^>]+>/g,'').trim() ? card(contactInfo) : '') +
        (!office()?siteCard(c):'')+
        group(
        button('Dossier d’étalonnage','plOpenCalibration',{client:c.id},'small','etal')+
        button('Page client','plOpenCalibration',{client:c.id,portal:'yes'},'small','portal')+
        link('Demander une soumission','quotes',{client:c.id,equipment:'new'},'small','price')+
        (office() ? link('Nouvelle opportunité','opportunities',{new:'1',client:c.id},'small','opportunities') : '') +
        link('Nouveau bon','newOrder',{client:c.id},'','add') +
        link('Appel de service','newOrder',O.serviceParams(c.id),'','add')) +
        serviceHistory(c,orders)+
        card('<h3>Bons de travail</h3><div>' + (flatten(orders.map(o =>
          '<div class="pl-line pl-split"><span>' + esc(join([o.number,o.title])) + '</span>' + buttonLink(o) + '</div>')) ||
          empty('Aucun bon accessible pour cette compagnie.')) + '</div>') + link('Répertoire','clients',{},'ghost','team'));
    }
    return backTo('Consulte le répertoire des compagnies depuis Étalonnage.','clients');
  });

  const teamList = type => type === 'vehicle' ? db().vehicles : db().users;
  const typeLabel = type => type === 'vehicle' ? 'Véhicule' : 'Membre';
  function vehicleAssignment(item) {
    const choices = db().vehicles.filter(active).sort(sortName).map(v=>[v.id,v.name]);
    return select('usualVehicle','Véhicule habituel',[['','Aucun véhicule habituel'],...choices],item?.vehicleId || '') +
      empty('Proposé pour les nouvelles visites. Les visites déjà planifiées restent inchangées.') +
      '<div class="pl-block" id="plVehicleStock" aria-live="polite">' + (O.vehicleStock?.(item?.vehicleId) || '') + '</div>';
  }
  function vehicleDetails(item) {
    if (!item || !office()) return '';
    const names = planningUsers().filter(u=>u.vehicleId===item.id);
    return '<h3>Utilisateurs de ce véhicule</h3>' +
      (flatten(names.map(u=>soft(join([u.name,!active(u) && !u.checkName && 'Fiche inactive'])))) ||
        empty('Personne n’a choisi ce véhicule comme véhicule habituel.')) +
      (O.vehicleStock?.(item.id) || '');
  }
  function bindVehicleInventory(form) {
    const select = form.elements.usualVehicle;
    const summary = form.querySelector('#plVehicleStock');
    if (!select || !summary) return;
    select.onchange = () => {
      summary.innerHTML = stillCurrent(form) && office() ? O.vehicleStock?.(select.value) || '' : '';
    };
  }
  // Les identifiants de planning local sont créés par uid('user').
  // Un acteur du moteur se gère uniquement depuis ses accès.
  const planningOnly = id => typeof id==='string' && /^user-[a-z0-9]+$/.test(id);
  function roster(type, title) {
    const entries = (type==='user'?planningUsers():[...teamList(type)]).sort((a,b) => Number(active(b))-Number(active(a)) || sortName(a,b));
    return card('<div class="pl-split"><h3>' + title + '</h3>' + link(type==='user'?'Ajouter au planning':'Ajouter','team',{type},'small','add') +
      '</div><div>' + (flatten(entries.map(item => {
        const own = item.id === who().id;
        return '<div class="pl-line pl-split"><div class="pl-entry"><b>' + esc(item.name) + '</b>' +
          soft(join([item.role === 'bureau' ? 'Bureau' : item.role ? 'Terrain' : '',active(item) ? 'Actif' : 'Inactif',own && 'Mon profil'])) +
          (item.vehicleId ? soft('Véhicule habituel · '+getName(db().vehicles,item.vehicleId)) : '') +
          (item.checkName ? soft('Nom similaire. Vérifie les affectations avant de modifier cette fiche.') : '') +
          '</div>' + group(link('Modifier','team',{type,id:item.id},'small','rename') + (own || type==='user' && !planningOnly(item.id) ? '' :
            button(active(item) ? 'Désactiver' : 'Réactiver','plToggle',{id:item.id,type},'small',active(item) ? 'close' : 'refresh'))) + '</div>';
      })) || empty('Aucun élément enregistré.')) + '</div>');
  }
  function plUserAccounts() {
    if (!office() || O.canManageUsers?.() !== true) return '';
    after(() => {
      const users = document.querySelector('#plManageUsers');
      if (!users) return;
      users.onclick = () => {
        if (!users.isConnected || !office() || O.canManageUsers?.() !== true || O.busy?.()) return;
        O.bridge('users');
      };
    });
    return '<button type="button" id="plManageUsers" class="btn small">' +
      O.icon('back') + 'Retour à la gestion des utilisateurs</button>';
  }
  route('team','Véhicules et affectations','users',p => {
    if (!office()) return backTo('La gestion de l’équipe est réservée au bureau.');
    if (!['user','vehicle'].includes(p.type)) return wrap(
      plUserAccounts() +
      '<div class="pl-split"><h2>Ressources</h2>' + link('Répartition','plan',{},'small','gantt') + '</div>' +
      '<div class="pl-editor">' + roster('vehicle','Véhicules') + roster('user','Fiches de répartition') + '</div>' +
      empty('Une désactivation retire le choix des prochaines visites et préserve les affectations passées.'));
    const item = byId(teamList(p.type),p.id);
    if (p.id && !item) return backTo('Fiche introuvable.','team');
    bind('#plResource',bindVehicleInventory);
    return formOpen('plResource') + card('<h2>' + typeLabel(p.type) + '</h2>' +
      input('name',p.type === 'vehicle' ? 'Identification du véhicule' : 'Nom',item?.name,'text','required') +
      (p.type === 'user' ? vehicleAssignment(item) : vehicleDetails(item)) +
      (p.type === 'user' ? empty(item ? 'Profil de répartition · '+(item.role==='bureau'?'Bureau':'Terrain')+
        '. Les accès se règlent dans Gestion des utilisateurs.' :
        'Cette fiche Terrain sert à la répartition. Elle ne crée aucun accès à l’application.') : '') +
      errorBox + group(commit('Enregistrer','plResource') + link('Annuler','team',{},'ghost','cancel'))) + '</form>';
  });
  act('plResource',async el => {
    const form = el.closest('form');
    if (!office() || !form.reportValidity()) return;
    const p = O.current().params, list = teamList(p.type);
    if (!['user','vehicle'].includes(p.type)) return;
    const item = byId(list,p.id);
    if (p.id && !item) return issue(form,'La fiche a changé. Rouvre les affectations.');
    const data = new FormData(form);
    const name = data.get('name').trim();
    const key=p.type==='user'?personKey:fold;
    if (!key(name)) return issue(form,'Indique un nom.');
    if ((!item || key(item.name)!==key(name)) && list.some(i=>i.id!==p.id && key(i.name)===key(name)))
      return issue(form,'Une fiche porte déjà ce nom. Vérifie aussi les fiches inactives ou précise le nom.');
    const vehicleId = p.type==='user' ? data.get('usualVehicle') : '';
    if (vehicleId && !db().vehicles.some(v=>v.id===vehicleId && active(v)))
      return issue(form,'Ce véhicule n’est plus disponible. Vérifie le choix.');
    const fields = vehicleId ? {name,vehicleId} : {name};
    if (p.type === 'user') {
      fields.role = item?.role || 'terrain';
    }
    if (!stillCurrent(form) || !office()) return toast('Les données ont changé. Rouvre la fiche.','error');
    if (item) {
      Object.assign(item,fields);
      if (p.type==='user' && vehicleId==='') delete item.vehicleId;
    }
    else list.push({id:uid(p.type),active:true,...fields});
    if (item && p.type==='user') O.reviewFollowups({userId:item.id});
    await save(join([typeLabel(p.type),name,item ? 'Modification' : 'Ajout']));
    go('team');
    toast('Fiche enregistrée.');
  });
  act('plToggle',async el => {
    const {type,id} = el.dataset;
    const item = byId(teamList(type),id);
    if (!office() || !item || id === who().id || !['user','vehicle'].includes(type)) return;
    if (type==='user' && !planningOnly(id))
      return toast('Les accès se modifient dans Gestion des utilisateurs.','error');
    const key = type === 'vehicle' ? 'vehicleIds' : 'userIds';
    const next = !active(item);
    if(next && type==='user' && teamList(type).some(u=>u.id!==id && active(u) && personKey(u.name)===personKey(item.name)))
      return toast('Une fiche active porte déjà ce nom. Précise le nom avant de réactiver la fiche.','error');
    if (!next && db().visits.some(v => v[key].includes(id) && order(v.orderId)?.status === 'open' && !done(v)))
      return toast('Une visite non terminée utilise encore cette ressource. Vérifie la répartition.','error');
    if (!next && type === 'vehicle') {
      if (db().users.some(u=>u.vehicleId===id))
        return toast('Retire ce véhicule des fiches des utilisateurs avant de le désactiver.','error');
      const balances = new Map();
      for (const m of db().stock || []) {
        const delta = (m.to === id ? m.qty : 0) - (m.from === id ? m.qty : 0);
        if (delta) balances.set(m.ref, (balances.get(m.ref) || 0) + delta);
      }
      if ([...balances.values()].some(qty => qty !== 0))
        return toast('Transfère les pièces de ce véhicule avant de le désactiver.','error');
    }
    const action = next ? 'Réactiver ' : 'Désactiver ';
    const rev = db().revision;
    if (!await confirmAsk(action + item.name + ' ?','Les visites passées seront conservées.')) return;
    if (!office() || !el.isConnected || db().revision !== rev) return;
    item.active = next;
    if (type==='user' && !next) O.reviewFollowups({userId:id});
    await save(action + item.name);
    O.redraw();
    toast('Répertoire mis à jour.');
  });
})();


// Préparation du quart, bordereau de remise et annulation conservatrice.
;(() => {
  'use strict'
  const O=window.One
  const {order,visit,canSee,db,who,office,esc,link,button,act,confirmAsk,notify,save,toast,redraw}=O
  const own=v=>office()||v.userIds.includes(who().id)
  const contact=o=>O.effectiveContact?.(O.client(o.clientId))||O.client(o.clientId)
  const allowed=(o,v)=>!!o&&!!v&&v.orderId===o.id&&canSee(o.id)&&own(v)&&
    o.status==='open'&&!O.signed(o.id,v.id)
  const dateTime=at=>new Date(at).toLocaleString('fr-CA',{timeZone:'America/Toronto',dateStyle:'medium',timeStyle:'short'})
  const warn=msg=>toast(msg,'error')
  const taskLabels=[['weights','Poids étalons · types et quantités'],['tools','Outillage'],['parts','Pièces à charger'],
    ['documents','Documents disponibles hors ligne'],['access','Accès, consignes et protection']]
  const fields=[['sectors','Secteurs'],['access','Accès'],['safety','Sécurité'],['ppe','Protection'],
    ['hours','Réception'],['dock','Livraison']]
  const entry=(key,text)=>text?'<p><strong>'+esc(key)+'</strong> · '+esc(text)+'</p>':''
  function site(o) {
    const info=O.siteInstructions?.(O.client(o.clientId))||{}
    return fields.map(([key,label])=>entry(label,info[key])).join('')+
      (info.poRequired?'<strong class="warn">Bon de commande obligatoire</strong>':'')
  }
  const remaining=m=>m.items.map((line,n)=>line.qty-m.receipts.reduce((q,r)=>q+r.delivered[n],0))
  function deliveryState(m){
    if(!m)return ''
    if(!m.receipts.length)return 'À livrer'
    return !remaining(m).some(Boolean)?'Livrée':m.receipts.at(-1).delivered.some(Boolean)?'Partielle':'À reporter'
  }
  async function fingerprint(o,v){
    const c=contact(o), info=O.siteInstructions?.(O.client(o.clientId))||{}
    const key=[o.clientId,c.address,c.phone,c.contact,c.site,fields.map(([key])=>info[key]),info.poRequired,
      o.title,o.description,o.equipment,o.scaleCount,v.date,v.start,v.end,v.userIds,v.vehicleIds,v.note,
      v.delivery?.reference,v.delivery?.items,v.delivery?.receipts.length]
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(key)))
    return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
  }
  function previous(o,v){
    const prior=db().visits.filter(item=>item.id!==v.id&&canSee(item.orderId)&&
      order(item.orderId).clientId===o.clientId && item.date+item.start<v.date+v.start &&
      (item.work?.summary||item.work?.follow)).sort((a,b)=>(b.date+b.start).localeCompare(a.date+a.start))[0]
    return prior?entry('Dernière intervention · '+O.fmtDate(prior.date),prior.work.summary)+entry('À reprendre',prior.work.follow):''
  }
  O.shiftPlan=list=>{
    const appointments=list.filter(v=>order(v.orderId)?.status==='open'&&own(v))
    if(!appointments.length)return ''
    const actor=who().id
    O.after(()=>{
      document.querySelectorAll('[data-prep-visit]').forEach(async box=>{
        const v=visit(box.dataset.prepVisit),o=order(v.orderId)
        const prior=v.preparations?.find(r=>r.by===actor)
        const hint=box.querySelector('[data-prep-state]')
        try{
          const key=await fingerprint(o,v)
          if(!box.isConnected||who().id!==actor)return
          const current=prior?.key===key
          if(current)for(const x of box.querySelectorAll('input'))x.checked=prior.tasks.includes(x.value)
          hint.textContent=current?prior.tasks.length+' / '+box.querySelectorAll('input').length+' vérifiés':
            prior?'Affectation ou consignes modifiées. Revérifie le matériel.':'Préparation à confirmer'
          hint.className=current?'good':'warn'
          box.querySelector('fieldset').disabled=!allowed(o,v)
        }catch{hint.textContent='Préparation indisponible.'}
      })
    })
    return '<section class="card stack"><h2>Préparer ma journée</h2><small>Les fiches ci-dessous sont sur cet appareil. Vérifie les documents dans Étalonnage avant le départ.</small>'+
      appointments.map(v=>{
        const o=order(v.orderId), c=contact(o), m=v.delivery
        const labels=taskLabels.filter(([key])=>key!=='weights'||o.kind==='calibration')
        return '<details data-prep-visit="'+esc(v.id)+'"><summary><strong>'+esc(v.start+' · '+[c.name,c.site,deliveryState(m)].filter(Boolean).join(' · '))+
          '</strong> <small data-prep-state></small></summary><div class="stack">'+
          O.visitContact(c)+site(o)+entry('Travail',o.title)+entry('Équipement',o.equipment)+
          entry('Consignes de la visite',v.note)+previous(o,v)+
          (m?entry('Commande '+m.reference,m.items.map((p,i)=>remaining(m)[i]+' × '+p.name).join(', ')):'')+
          button('Préparer les documents hors ligne','plDocuments',{visit:v.id},'small','folder')+
          '<fieldset class="stack" disabled><legend>Chargement à confirmer</legend>'+
          labels.map(([key,text])=>'<label><input type="checkbox" value="'+key+'">'+esc(text)+'</label>').join('')+
          button('Conserver les vérifications','plPrepare',{visit:v.id},'small','save')+'</fieldset>'+
          link(m?'Ouvrir la remise':'Ouvrir le bon','order',{order:o.id,visit:v.id},'small','bon')+'</div></details>'
      }).join('')+'</section>'
  }
  act('plDocuments',async el=>{
    const v=visit(el.dataset.visit),o=order(v?.orderId)
    if(!v||!o||!own(v)||!canSee(o.id)||o.status!=='open'||el.disabled||!el.isConnected)return
    if(!navigator.onLine)return warn('Sans réseau, ouvre les copies déjà sur cet appareil dans Étalonnage.')
    el.disabled=true
    try{
      const status=await parent.CDQOneQualification.openCompany(window,'documents',v.id)
      if(status==='ok'||!el.isConnected)return
      warn(status==='other'?'Ferme d’abord le dossier de l’autre client.':
        status==='pending'?'Actualise la visite avant de choisir les fichiers.':
        'Vérifie tes accès au dossier et les tâches en cours dans Étalonnage.')
    }catch{warn('Préparation interrompue. Vérifie les fichiers dans Étalonnage.')}
    finally{el.disabled=false}
  })
  act('plPrepare',async el=>{
    const v=visit(el.dataset.visit),o=order(v?.orderId), actor=who().id, box=el.closest('[data-prep-visit]')
    if(!allowed(o,v)||!box?.isConnected)return warn('Rouvre la visite.')
    const key=await fingerprint(o,v)
    if(!box.isConnected||who().id!==actor||visit(v.id)!==v||order(o.id)!==o||!allowed(o,v))return warn('La visite a changé.')
    const tasks=[...box.querySelectorAll('input:checked')].map(x=>x.value)
    v.preparations=(v.preparations||[]).filter(a=>a.by!==actor).concat({by:actor,at:new Date().toISOString(),tasks,key})
    await save('Préparation du quart · '+o.number)
    redraw()
    toast('Vérifications enregistrées sur cet appareil.')
  })
  const allowSerials=()=>O.sync?.deliveryLinksAllowed?.(O.remoteScope?.()||O.remote?.()?.scope)
  const serialList=(v,id)=>(v.deliverySerials||[]).filter(x=>x.receipt===id).flatMap(x=>x.values)
  O.deliveryState=deliveryState
  O.deliveryPanel=(o,v)=>{
    if(!v||!own(v)||v.orderId!==o.id)return ''
    const m=v.delivery, can=allowed(o,v)
    if(!m)return office()&&can?'<details class="card"><summary>Prévoir une livraison</summary><div class="stack" data-manifest>'+
      '<label class="field">Commande<input maxlength="120" name="reference"></label>'+
      '<label class="field">Articles · une ligne par pièce<textarea name="items" maxlength="6000" placeholder="2 x Câble 10 m&#10;1 x Indicateur"></textarea></label>'+
      button('Affecter à cette visite','plManifest',{visit:v.id},'','save')+'</div></details>':''
    const due=remaining(m), status=deliveryState(m)
    const photos=db().attachments.filter(a=>a.visitId===v.id && a.type==='image/jpeg')
    return '<section class="card stack"><div class="split"><h2>Livraison · '+esc(m.reference)+'</h2><b class="badge">'+status+'</b></div>'+
      m.receipts.map(r=>'<small>'+esc([dateTime(r.at),r.recipient,
        r.delivered.map((q,i)=>q+' × '+m.items[i].name).join(', '),serialList(v,r.id).length?'Séries · '+serialList(v,r.id).join(', '):'',r.reason,r.proof?'Photo au dossier':''].filter(Boolean).join(' · '))+'</small>').join('')+
      (can?O.deliveryGaps?.(o,v)||'':'')+
      (can&&due.some(Boolean)?'<div class="stack" data-remise>'+m.items.map((line,i)=>!due[i]?'':'<fieldset><legend>'+esc(line.name)+' · '+due[i]+' à remettre</legend>'+
        '<div class="grid2">'+[['loaded','Chargées'],['delivered','Livrées']].map(([kind,label])=>
          '<label class="field">'+label+'<input type="number" min="0" max="'+due[i]+'" step="1" name="'+kind+i+'" required inputmode="numeric"></label>').join('')+'</div>'+
          (allowSerials()?'<label class="field">Nº de série si applicable · un par article livré<input name="serial'+i+'" maxlength="8200" placeholder="Séparer par une virgule"></label>':'')+'</fieldset>').join('')+
        '<label class="field">Destinataire<input name="recipient" maxlength="160"></label>'+
        '<label class="field">Motif si incomplet<input name="reason" maxlength="500"></label>'+
        '<label class="field">Photo de remise<select name="proof"><option value="">Aucune</option>'+
        photos.map(f=>'<option value="'+esc(f.id)+'">'+esc(f.name)+'</option>').join('')+'</select></label>'+
        link('Ajouter une photo de remise','work',{order:o.id,visit:v.id},'small','photo')+
        button('Confirmer la remise ou le report','plDeliver',{visit:v.id},'','save')+
        '<small>Ce reçu décrit la remise. Les mouvements d’inventaire et la facturation restent distincts.</small></div>':
        due.some(Boolean)?entry('Reste à livrer',m.items.map((p,i)=>due[i]+' × '+p.name).join(', ')):'')+'</section>'
  }
  act('plManifest',async el=>{
    const v=visit(el.dataset.visit),o=order(v?.orderId),box=el.closest('[data-manifest]')
    if(!office()||!allowed(o,v)||!box||v.delivery)return warn('Visite inaccessible.')
    const reference=box.querySelector('[name=reference]').value.trim()
    const lines=box.querySelector('[name=items]').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
    const items=lines.map(s=>{
      const hit=/^([1-9]\d{0,5})\s*[x×]\s*(.{1,160})$/iu.exec(s)
      return hit&&{name:hit[2].trim(),qty:Number(hit[1])}
    })
    if(!reference||!items.length||items.length>100||items.some(x=>!x?.name)||
      new Set(items.map(x=>x.name.toLocaleLowerCase('fr-CA'))).size!==items.length)
      return warn('Inscris la commande et une quantité par article distinct, par exemple « 2 x Câble ».')
    if(!await confirmAsk('Confirmer la livraison du '+O.fmtDate(v.date)+' ?',contact(o).name+' · '+reference+' · '+team(v)))return
    if(!el.isConnected||!office()||visit(v.id)!==v||!allowed(o,v)||v.delivery)return warn('Rouvre la visite.')
    v.delivery={reference,items,receipts:[]}
    notify('Livraison prévue · '+o.number,'order',{order:o.id,visit:v.id},v.userIds)
    await save('Livraison prévue · '+o.number)
    redraw()
  })
  function team(v){return v.userIds.map(id=>db().users.find(u=>u.id===id)?.name).filter(Boolean).join(', ')}
  act('plDeliver',async el=>{
    const v=visit(el.dataset.visit),o=order(v?.orderId),box=el.closest('[data-remise]'),actor=who().id
    if(!allowed(o,v)||!box||!v.delivery)return warn('Visite inaccessible.')
    const m=v.delivery,due=remaining(m)
    const read=k=>box.querySelector('[name='+k+']')?.value.trim()||''
    if([...box.querySelectorAll('input[type=number]')].some(x=>!x.reportValidity()))return
    const loaded=due.map((_,i)=>Number(read('loaded'+i))),delivered=due.map((_,i)=>Number(read('delivered'+i)))
    if(delivered.some((q,i)=>q>loaded[i]||loaded[i]>due[i]))return warn('Vérifie le chargement et les quantités restantes.')
    const recipient=read('recipient'),reason=read('reason'),proof=read('proof')
    const left=due.map((q,i)=>q-delivered[i])
    if(delivered.some(Boolean)&&!recipient)return warn('Indique le destinataire.')
    if(left.some(Boolean)&&!reason)return warn('Précise le motif du report ou de la livraison partielle.')
    const serialRows=[],seen=new Set((v.deliverySerials||[]).flatMap(s=>s.values).map(x=>x.normalize('NFC').toUpperCase()))
    for(let i=0;i<due.length;i++){
      const raw=read('serial'+i)
      if(!raw)continue
      if(!allowSerials())return warn('Rouvre la visite pour vérifier l’accès aux séries.')
      const values=raw.split(/[,;]/).map(s=>s.trim())
      if(values.length!==delivered[i]||values.length>100||values.some(x=>!x||x.length>80))
        return warn('Indique une série par unité livrée (100 maximum) ou laisse le champ vide pour les articles sans série.')
      for(const s of values){
        const key=s.normalize('NFC').toUpperCase()
        if(seen.has(key))return warn('Numéro de série déjà saisi pour cette visite.')
        seen.add(key)
      }
      serialRows.push({item:i,values})
    }
    const summary=m.items.map((p,i)=>delivered[i]+' × '+p.name+' · reste '+left[i]).join(', ')
    if(!await confirmAsk('Confirmer cette remise ?',contact(o).name+' · '+summary))return
    if(!el.isConnected||who().id!==actor||visit(v.id)!==v||!allowed(o,v)||v.delivery!==m)return warn('La visite a changé.')
    if(serialRows.length&&!allowSerials())return warn('Vérifie la session avant de confirmer les séries.')
    const receipt=O.uid('remise')
    if(serialRows.length)v.deliverySerials=[...(v.deliverySerials||[]),...serialRows.map(row=>({receipt,...row}))]
    m.receipts.push({id:receipt,by:actor,at:new Date().toISOString(),recipient,reason,proof,loaded,delivered})
    notify('Livraison · '+o.number+' · '+deliveryState(m)+' · '+summary,'order',{order:o.id,visit:v.id},[])
    await save('Livraison · '+o.number+' · '+deliveryState(m))
    redraw()
  })
  O.checkCancellation=async o=>{
    if(!office()||!o||o.status!=='open'||!O.team.active||!navigator.onLine)return false
    const state=O.remote()
    if(!['synced','editing'].includes(O.team.status())||!state.scope||state.scope.actor!==who().id||
       state.scope.role!=='bureau'||!state.base||state.dirty||state.pending||state.reload)return false
    try{
      const reply=await O.sync.exchange(state.scope,null,state.base)
      const now=O.remote()
      return reply.unchanged===true&&reply.rev===state.base&&now.base===state.base&&now.serial===state.serial&&
        !now.dirty&&!now.pending&&!reply.deliveryAlertsUnavailable&&!reply.deliveryAlertsTruncated&&
        Array.isArray(reply.deliveryAlerts)&&!reply.deliveryAlerts.some(a=>!a.orderId||a.orderId===o.id)&&
        office()&&order(o.id)===o&&who().id===state.scope.actor
    }catch{return false}
  }
  function cancellable(o){
    return office()&&o?.status==='open'&&canSee(o.id)&&O.canEditOrder(o)&&
      !db().visits.some(v=>v.orderId===o.id&&(v.delivery||v.calibrations?.length||v.preparations?.length||
        v.startedAt||v.completedAt||v.done||v.signed))&&
      !db().orders.some(r=>r.sourceOrderId===o.id)&&
      !['expenses','feedback','stock','opportunities'].some(k=>(db()[k]||[]).some(r=>r.orderId===o.id))
  }
  O.cancelPanel=o=>cancellable(o)?'<details class="card"><summary>Annuler le bon</summary><div class="stack">'+
    '<label class="field">Motif d’annulation<input maxlength="300" id="pl-cancel-reason"></label>'+
    button('Annuler ce bon','plCancel',{order:o.id},'danger','cancel')+'</div></details>':''
  act('plCancel',async el=>{
    const o=order(el.dataset.order), reason=document.getElementById('pl-cancel-reason')?.value.trim()
    if(!cancellable(o)||!reason)return warn('Vérifie le bon et indique le motif.')
    if(!await confirmAsk('Annuler le bon '+o.number+' ?',contact(o).name+' · '+reason+'. Les visites seront retirées de l’horaire. Le bon et son historique seront conservés.'))return
    if(!el.isConnected||!await O.checkCancellation(o)||!el.isConnected||!cancellable(o))
      return warn('Vérifie la synchronisation de l’équipe avant d’annuler ce bon.')
    const recipients=[...new Set(db().visits.filter(v=>v.orderId===o.id).flatMap(v=>v.userIds))]
    o.status='cancelled'
    o.cancellation={reason,at:new Date().toISOString(),by:who().id}
    if(recipients.length)notify('Bon annulé · '+o.number,'order',{order:o.id},recipients)
    await save('Bon annulé · '+o.number)
    redraw()
    toast('Annulation enregistrée. Vérifie la confirmation de l’équipe dans Sauvegardes.')
  })
})()

;
/* CDQ One • Temps réel en minutes, calendrier du Québec. */
(() => {
  'use strict';
  const check = (ok, msg) => { if (!ok) throw new Error(msg); };
  const epoch = d => Date.parse(d + 'T00:00:00Z');
  const shift = (d, n) => new Date(epoch(d) + n * 86400000).toISOString().slice(0, 10);
  const monday = d => shift(d, -((new Date(epoch(d)).getUTCDay() + 6) % 7));
  const zone = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const minuteCache = new Map();
  // Les deux décalages sont testés pour éviter les heures ambiguës au changement d'heure.
  function instant(date, time) {
    const key = date + 'T' + time;
    if (minuteCache.has(key)) return minuteCache.get(key);
    check(/^\d{4}-\d\d-\d\d$/.test(date) && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time), 'Vérifiez la date et les deux heures.');
    const wall = Date.parse(key + ':00Z');
    check(Number.isFinite(wall) && shift(date, 0) === date, 'Cette date est invalide.');
    let found;
    for (const h of [4, 5]) {
      const at = wall + h * 3600000;
      const f = Object.fromEntries(zone.formatToParts(at).map(p => [p.type, p.value]));
      if (f.year + '-' + f.month + '-' + f.day + 'T' + f.hour + ':' + f.minute !== key) continue;
      check(found === undefined, 'Heure ambiguë lors du retour à l’heure normale. Vérifiez cette plage avec le bureau.');
      found = at / 60000;
    }
    check(found !== undefined, 'Cette heure n’existe pas au passage à l’heure avancée.');
    if (minuteCache.size > 4096) minuteCache.clear();
    minuteCache.set(key, found);
    return found;
  }

  const O = window.One;
  O.localMinute = instant;
  const {route,act,db,save,go,button,link,esc,uid,today,toast,confirmAsk,fmtDate,who,office,notify} = O;
  const fmt = minutes => Math.floor(minutes / 60) + ' h ' + String(minutes % 60).padStart(2, '0');
  const kmText = km => km.toLocaleString('fr-CA', {maximumFractionDigits: 2}) + ' km';
  const kinds = {work:'Sur place',internal:'Interne',out:'Aller',back:'Retour'};
  const name = id => db().users.find(u => u.id === id)?.name || 'Technicien retiré';
  const vehicleName = id => id ? (db().vehicles.find(v => v.id === id)?.name || 'Véhicule retiré') : 'Sans véhicule facturé';
  const sheets = () => db().daySheets || [];
  const findSheet = (v, u) => sheets().find(s => s.visitId === v && s.userId === u);
  O.visitDone = (v,u) => !!findSheet(v,u)?.done;

  // Les retours après minuit conservent la référence de la visite d'origine.
  function bounds(r) {
    check(r.start && r.end, 'Indiquez l’heure de début et l’heure de fin.');
    check(r.start !== r.end, 'L’heure de fin doit être différente de l’heure de début.');
    const start = instant(r.date,r.start);
    const end = instant(r.end < r.start ? shift(r.date,1) : r.date,r.end);
    check(end > start, 'Vérifiez la durée de la plage.');
    return [start,end];
  }
  function segments(r) {
    const [a,b] = bounds(r);
    if (!r.pauseStart && !r.pauseEnd) return [[a,b]];
    check(r.pauseStart && r.pauseEnd, 'Indiquez le début et la fin de la pause.');
    const at = t => instant(t < r.start ? shift(r.date,1) : r.date,t);
    const x = at(r.pauseStart), y = at(r.pauseEnd);
    check(x >= a && y > x && y <= b && b-a > y-x, 'La pause doit être comprise dans la plage et laisser du temps travaillé.');
    return [[a,x],[y,b]].filter(([s,e])=>e>s);
  }
  function duration(r, from=-Infinity, to=Infinity) {
    return segments(r).reduce((n,[s,e]) => n + Math.max(0, Math.min(e,to) - Math.max(s,from)), 0);
  }
  function overlap(a,b) {
    return segments(a).some(([x,y])=>segments(b).some(([u,v])=>x<v && y>u));
  }
  // Un trajet commercial lié ne crée pas un second mouvement du véhicule.
  // Seul le premier porte les kilomètres physiques du parc.
  const linkedBase = (t,base) => {
    if (!base || base.estimate || base.sharedTripId || base.orderId===t.orderId ||
        !t.vehicleId || t.vehicleId!==base.vehicleId || t.estimate || t.km>base.km ||
        !t.userIds.every(id=>base.userIds.includes(id))) return false;
    const [a,b]=bounds(base), [x,y]=bounds(t);
    return x>=a && y<=b;
  };
  const forScope = (orderId,visitId) => x => x.orderId === orderId && (!visitId || x.visitId === visitId);
  O.totals = (orderId,visitId) => {
    const inScope = forScope(orderId,visitId);
    const out = {minutes:0,travel:0,internal:0,km:0,physicalKm:0,missing:0,estimates:0,estimatedKm:0,estimatedMinutes:0};
    for (const h of payrollRows3068(db().hours.filter(inScope),db().notices)) {
      out.minutes += h.minutes;
      if (h.kind==='out' || h.kind==='back') out.travel += h.minutes;
      if (h.kind==='internal') out.internal += h.minutes;
    }
    const corrections=amendmentMap3068(db().notices);
    for (const raw of db().trips.filter(inScope)) {
      const t=amended3068(raw,corrections.get(timeKey3068('trips',raw.id)));
      if (t.estimate) {
        out.estimatedMinutes += t.minutes * t.userIds.length;
        out.estimatedKm += t.km;
        out.estimates++;
      } else {
        out.km += t.km;
        if (!t.sharedTripId) out.physicalKm += t.km;
      }
    }
    for (const v of db().visits.filter(v=>v.orderId===orderId && (!visitId || v.id===visitId))) {
      out.missing += v.userIds.filter(u=>!O.visitDone(v.id,u)).length;
    }
    out.km = Math.round(out.km * 100) / 100;
    out.physicalKm = Math.round(out.physicalKm * 100) / 100;
    out.estimatedKm = Math.round(out.estimatedKm * 100) / 100;
    return out;
  };
  // Le nombre de véhicules prévu ne vaut pas confirmation d'un trajet.
  // Regrouper les distances corrigées par véhicule, jamais par occupant.
  O.roadVehicles = (orderId,visitId) => {
    const v=O.visit(visitId);
    if(!v||v.orderId!==orderId)return '';
    const active=amendmentMap3068(db().notices),byVehicle=new Map();
    for(const raw of db().trips.filter(forScope(orderId,visitId))){
      const t=currentTime(raw,true,active);
      if(t.estimate||!t.vehicleId||!(t.km>0))continue;
      byVehicle.set(t.vehicleId,(byVehicle.get(t.vehicleId)||0)+Math.round(t.km*100));
    }
    const planned=[...new Set(v.vehicleIds||[])],missing=planned.filter(id=>!byVehicle.has(id));
    if(!byVehicle.size&&!missing.length)return '';
    return [byVehicle.size+(byVehicle.size===1?' véhicule avec kilomètres confirmés':' véhicules avec kilomètres confirmés'),
      ...Array.from(byVehicle,([id,n])=>vehicleName(id)+' · '+kmText(n/100)),
      ...(missing.length?['Sans kilomètre confirmé · '+missing.map(vehicleName).join(', ')]:[])].join(' / ');
  };
  // DEBUT RECTIFICATION 3068
  // Les avis de rectification sont immuables, y compris après une autre correction.
  // Le lien précédent conserve le même résultat même si la file est réordonnée.
  const timeKey3068=(mode,id)=>mode+'|'+id
  function amendmentMap3068(notices){
    const rows=(notices||[]).filter(n=>n.params?.change)
    const previous=new Set(rows.map(n=>n.params.change.basis).filter(Boolean))
    const map=new Map()
    for(const n of rows)if(!previous.has(n.id))map.set(timeKey3068(n.page,n.params.source),n)
    return map
  }
  function amended3068(h,n){
    if(!n||h.orderId!==n.params.order||h.visitId!==n.params.visit)return h
    const {start,end,pauseStart,pauseEnd,minutes,km}=n.params.change
    return {...h,start,end,pauseStart,pauseEnd,minutes,amendmentId:n.id,
      ...(n.page==='trips'&&!h.tripId?{km}:{})}
  }
  function payrollRows3068(hours,notices){
    const active=amendmentMap3068(notices)
    if(!active.size)return hours
    return hours.map(h=>amended3068(h,active.get(h.tripId?timeKey3068('trips',h.tripId):timeKey3068('time',h.id))))
  }
  function impact3068(previous,next){
    const seen=new Set((previous.notices||[]).map(n=>n.id))
    const changes=(next.notices||[]).filter(n=>n.params?.change&&!seen.has(n.id))
    if(!changes.length)return []
    const active=amendmentMap3068(previous.notices),changed=[]
    // Inclure les états intermédiaires hors ligne, même si la dernière
    // correction rétablit exactement les heures initiales.
    for(const n of changes.reverse()){
      const key=timeKey3068(n.page,n.params.source)
      for(const h of previous.hours){
        if((h.tripId?timeKey3068('trips',h.tripId):timeKey3068('time',h.id))!==key)continue
        const a=amended3068(h,active.get(key)),b=amended3068(h,n)
        if(['start','end','pauseStart','pauseEnd'].some(k=>(a[k]||'')!==(b[k]||'')))changed.push(a,b)
      }
      active.set(key,n)
    }
    return changed
  }
  function amendment3068(data,source,trip,actor,input,check){
    const mode=trip?'trips':'time'
    const report=[...data.reports].reverse().find(r=>r.orderId===source.orderId&&r.visitIds.includes(source.visitId))
    const prior=amendmentMap3068(data.notices).get(timeKey3068(mode,source.id))
    const before=amended3068(source,prior)
    check(report&&!source.tripId&&!source.estimate,'Aucun rapport conservé pour cette plage.')
    check((input.basis||'')===(prior?.id||''),'Les heures ont changé. Rouvrez cette plage.')
    const {start,end,reason}=input
    check(typeof reason==='string'&&reason.trim()===reason&&reason.length>0&&reason.length<=240,
      'Indiquez pourquoi les heures sont modifiées après signature.')
    const c={basis:prior?.id||'',reportId:report.id,date:source.date,start,end,
      pauseStart:trip?'':input.pauseStart||'',pauseEnd:trip?'':input.pauseEnd||'',reason}
    if(trip){
      check(Number.isFinite(input.km)&&input.km>=0&&input.km<=5000&&Math.abs(input.km*100-Math.round(input.km*100))<1e-6&&
        (source.vehicleId||input.km===0),'Vérifiez les kilomètres du trajet.')
      c.km=input.km
    }
    c.minutes=duration(c)
    const users=trip?source.userIds:[source.userId]
    const describe=h=>h.start+' – '+h.end+(h.end<h.start?' (+1 j)':'')+
      (h.pauseStart?' (pause '+h.pauseStart+' – '+h.pauseEnd+')':'')+
      (trip?' · '+String(h.km).replace('.',',')+' km':'')
    check(describe(c)!==describe(before),'Les heures et le trajet sont inchangés.')
    const name=id=>data.users.find(u=>u.id===id)?.name||'Technicien retiré'
    const message=[data.orders.find(o=>o.id===source.orderId)?.number,'Correction après signature par '+name(actor),
      users.map(name).join(', '),c.date,'Avant '+describe(before),'Après '+describe(c),'Motif '+reason].join(' · ')
    return {page:mode,message,params:{order:source.orderId,visit:source.visitId,source:source.id,
      author:actor,beneficiary:users.join(','),change:c}}
  }
  // Une minute par personne et par bon. Comme en paie, le premier segment
  // conserve la minute commune. Conserver le détail des visites et les pauses.
  function invoiceHours3070(data,orderId,split){
    const visits=new Map(data.visits.filter(v=>v.orderId===orderId).map(v=>[v.id,v]))
    const result=new Map(),people=new Map(),rides=new Map()
    const done=new Map()
    for(const s of data.daySheets||[])if(s.done&&s.orderId===orderId){
      if(!done.has(s.visitId))done.set(s.visitId,new Set())
      done.get(s.visitId).add(s.userId)
    }
    for(const v of visits.values())result.set(v.id,{travail:0,route:0,overlap:0,
      confirmed:!!v.userIds?.length&&v.userIds.every(id=>done.get(v.id)?.has(id))})
    // Compatibilité avec les compléments 30.70, sans total de référence.
    for(const n of amendmentMap3068(data.notices).values()){
      const target=result.get(n.params.visit)
      if(!target||n.params.order!==orderId)continue
      const key=n.page==='trips'?'routeAt':'travailAt'
      if(!target[key]||target[key]<(n.at||'~'))target[key]=n.at||'~'
    }
    for(const t of data.trips||[])if(t.orderId===orderId){
      if(t.estimate)result.get(t.visitId).confirmed=false
      else rides.set(t.id,{trip:t,users:new Set(t.userIds)})
    }
    const hours=(data.hours||[]).filter(h=>h.orderId===orderId&&h.kind!=='internal')
    for(const h of payrollRows3068(hours,data.notices)){
      const target=result.get(h.visitId),v=visits.get(h.visitId)
      if(!target)continue
      const route=h.kind==='out'||h.kind==='back'
      if(!v.userIds.includes(h.userId))target.confirmed=false
      if(route){
        const ride=rides.get(h.tripId)
        if(!ride||ride.trip.visitId!==h.visitId||ride.trip.kind!==h.kind||!ride.users.delete(h.userId))
          target.confirmed=false
      }else if(h.kind!=='work'||h.tripId)target.confirmed=false
      if(!people.has(h.userId))people.set(h.userId,[])
      const parts=split(h)
      if(parts.reduce((n,[a,b])=>n+b-a,0)!==h.minutes)target.confirmed=false
      for(const [a,b] of parts)if(a<b)people.get(h.userId).push({a,b,id:h.id,target,group:route?'route':'travail'})
    }
    for(const {trip,users} of rides.values())if(users.size)result.get(trip.visitId).confirmed=false
    for(const pieces of people.values()){
      pieces.sort((x,y)=>x.a-y.a||x.b-y.b||(x.id<y.id?-1:x.id>y.id?1:0))
      let end=-Infinity
      for(const p of pieces){
        const counted=Math.max(0,p.b-Math.max(end,p.a))
        p.target[p.group]+=counted
        p.target.overlap+=p.b-p.a-counted
        end=Math.max(end,p.b)
      }
    }
    return result
  }
  // FIN RECTIFICATION 3068
  O.invoiceHours=orderId=>invoiceHours3070(db(),orderId,segments)
  function weekRows(user,day,selected) {
    const start = monday(day);
    const before = shift(start,-1), after = shift(start,7);
    const rows = selected || payrollRows3068(db().hours.filter(r=>r.userId===user && r.date>=before && r.date<after),db().notices);
    return Array.from({length:7}, (_,i)=>{
      const date = shift(start,i);
      const from = instant(date,'00:00'), to = instant(shift(date,1),'00:00');
      // Conserver les plages brutes des bons, y compris celles entièrement
      // recouvertes. Attribuer chaque minute de paie à une seule plage.
      const entries=[], pieces=[], gaps=[];
      for (const r of rows) {
        const item={...r,paid:0,actual:0};
        for(const [x,y] of segments(r)) {
          const start=Math.max(x,from),end=Math.min(to,y);
          if(start>=end) continue;
          item.actual+=end-start;
          pieces.push({start,end,item});
        }
        if(item.actual) entries.push(item);
      }
      let cursor;
      pieces.sort((a,b)=>a.start-b.start || a.end-b.end || (a.item.id<b.item.id?-1:a.item.id>b.item.id?1:0));
      for(const {start,end,item} of pieces) {
        if(cursor!==undefined && start>cursor) gaps.push([cursor,start]);
        item.paid+=Math.max(0,end-Math.max(start,cursor??start));
        cursor=Math.max(cursor??start,end);
      }
      entries.sort((a,b)=>bounds(a)[0]-bounds(b)[0]);
      return {date,entries,gaps,minutes:entries.reduce((n,r)=>n+r.paid,0)};
    });
  }
  O.weekMinutes = (u,d) => weekRows(u,d).reduce((n,r)=>n+r.minutes,0);
  // Le calendrier et la feuille de paie utilisent les mêmes intervalles.
  O.calendarHours=days=>{
    const totals=new Map();
    if(!office()||!days.length)return totals;
    const first=shift(days[0],-1),last=days.at(-1),people=new Map();
    for(const r of payrollRows3068(db().hours.filter(r=>r.date>=first&&r.date<=last),db().notices)){
      if(!people.has(r.userId))people.set(r.userId,[]);
      people.get(r.userId).push(r);
    }
    const weeks=new Set(days.map(monday));
    for(const [user,rows] of people)for(const week of weeks)for(const day of weekRows(user,week,rows)){
      if(day.minutes&&days.includes(day.date))totals.set(user+'|'+day.date,{
        paid:day.minutes,internal:day.entries.filter(h=>h.kind==='internal').reduce((m,r)=>m+r.actual,0)
      });
    }
    return totals;
  };
  function context(p) {
    const o = O.order(p.order), v = O.visit(p.visit);
    if (!o || !v || o.id!==v.orderId || !O.canSee(o.id) || (!office() && !v.userIds.includes(who().id))) return null;
    const ids = {order:o.id,visit:v.id};
    return {o,v,ids,open:o.status==='open',signed:!!O.signed?.(o.id,v.id)};
  }
  const allowed = (c,u) => c.v.userIds.includes(u) && (office() || u===who().id);
  // Une délégation de saisie ne délègue ni la fin de journée, ni l'approbation.
  const mayRecord = (c,u) => allowed(c,u) || (c.v.userIds.includes(who().id) && c.v.userIds.includes(u) &&
    [u,who().id].every(id=>db().users.some(p=>p.id===id && p.role==='terrain' && p.active!==false)));
  const atVisit = (c,r) => r.visitId===c.v.id && r.orderId===c.o.id;
  const canTrip = (c,t) => c.open && (!c.signed || t.estimate) && (office() || t.userIds.includes(who().id));
  function canEdit(c,r,trip) {
    if (!c?.open) return false;
    return trip ? canTrip(c,r) : !c.signed && !r.tripId && mayRecord(c,r.userId);
  }
  // Annuler toute approbation touchée, même si le nombre de minutes est inchangé.
  function invalidate(rows) {
    for (const a of db().hourApprovals || []) {
      if (a.status!=='pending' && a.status!=='approved') continue;
      const end = shift(a.week,7);
      if (!rows.some(r=>r.userId===a.userId && r.date>=shift(a.week,-1) && r.date<end &&
        duration(r,instant(a.week,'00:00'),instant(end,'00:00'))>0)) continue;
      a.previous = a.status;
      a.status = 'revised';
      a.revisedAt = new Date().toISOString();
      a.revisedBy = who().id;
      const params = {date:a.week,user:a.userId};
      notify('Heures modifiées pour ' + name(a.userId) + ' · semaine du ' + fmtDate(a.week), 'hours', params, []);
      notify('Semaine du ' + fmtDate(a.week) + ' à soumettre de nouveau', 'hours', params,[a.userId]);
    }
  }
  function applyEntry(c,old,entry,trip,preview=false) {
    check(c?.open,'Le bon est en lecture seule.');
    check(!old || (atVisit(c,old) && canEdit(c,old,trip)), 'Cette ligne est verrouillée.');
    check(entry || old, 'Cette ligne n’existe plus.');
    check(entry || trip || allowed(c,old.userId),'Seul le titulaire ou le Bureau peut supprimer cette plage.');
    if (trip && old) check(!db().trips.some(t=>t.sharedTripId===old.id),
      'Un autre bon cite ce trajet réel. Vérifiez ses portions liées avant toute modification.');
    const warnings=new Set();
    const key = trip ? 'trips' : 'hours';
    const changed = db().hours.filter(r=>old && (trip ? r.tripId===old.id : r.id===old.id));
    const next = [];
    if (entry) {
      check(atVisit(c,entry) && (!old || old.id===entry.id), 'Visite ou ligne invalide.');
      check([c.v.date,shift(c.v.date,1)].includes(entry.date), 'Choisissez la journée de la visite ou le lendemain.');
      check(entry.date<=today() || entry.estimate, 'Les heures réelles ne peuvent pas commencer un jour à venir.');
      entry.minutes = duration(entry);
      if (trip) {
        check(['out','back'].includes(entry.kind) && (!entry.estimate || entry.kind==='back'), 'Seul un retour peut être estimé.');
        check(!c.signed || (entry.kind==='back' && !entry.estimate), 'Après la signature, seul un retour réel est permis.');
        check(!old || old.estimate || !entry.estimate, 'Un trajet confirmé ne peut pas redevenir estimé.');
        check(entry.userIds.length && entry.userIds.every(u=>c.v.userIds.includes(u)) && new Set(entry.userIds).size===entry.userIds.length,
          'Confirmez au moins un occupant de la visite.');
        check(office() || entry.userIds.includes(who().id), 'Sélectionnez votre nom dans les occupants.');
        check(Number.isFinite(entry.km) && entry.km>=0 && entry.km<=5000 && Math.abs(entry.km*100 - Math.round(entry.km*100))<1e-6, 'Indiquez une distance de 0 à 5 000 km, avec deux décimales au plus.');
        check(entry.vehicleId ? c.v.vehicleIds.includes(entry.vehicleId) : entry.km===0, 'Affectez un véhicule à la visite pour compter des kilomètres.');
        if (entry.sharedTripId) {
          const base=db().trips.find(t=>t.id===entry.sharedTripId && O.canSee(t.orderId));
          check(linkedBase(entry,base),'Vérifiez le véhicule, les occupants, les heures et les kilomètres de la portion commune au trajet réel.');
        }
        for (const t of db().trips) {
          if (old?.id===t.id) continue;
          const sameRide = (t.vehicleId && t.vehicleId===entry.vehicleId) || t.userIds.some(u=>entry.userIds.includes(u));
          if (!sameRide) continue;
          check(!(atVisit(c,t) && (entry.estimate || t.estimate) && t.kind==='back' && entry.kind==='back'), 'Un retour existe déjà. Ouvrez sa fiche pour le confirmer.');
          if (c.signed && !old && !entry.sharedTripId && atVisit(c,t) && t.kind==='back')
            check(false,'Un retour existe déjà pour ce véhicule ou un occupant. Utilisez Modifier le trajet pour le corriger.');
          if (!overlap(t,entry)) continue;
          check(t.orderId!==entry.orderId && entry.sharedTripId && (t.sharedTripId||t.id)===entry.sharedTripId,
            'Trajet simultané. Si vous desservez deux clients sur la même route, choisissez le trajet réel dans la liste.');
          warnings.add('Portion déjà parcourue. Les kilomètres du bon restent séparés de ceux du véhicule.');
        }
        if (!entry.estimate) {
          for (const userId of entry.userIds) {
            const {orderId,visitId,date,start,end,kind,minutes,id} = entry;
            const before = changed.find(r=>r.userId===userId);
            next.push({id:before?.id||uid('ht'),tripId:id,userId,orderId,visitId,date,start,end,kind,minutes,
              pauseStart:'',pauseEnd:'',note:vehicleName(entry.vehicleId)});
          }
        }
      } else {
        check(!c.signed && mayRecord(c,entry.userId) && (!old || old.userId===entry.userId) &&
          ['work','internal'].includes(entry.kind),'Cette feuille est verrouillée ou le technicien a changé.');
        check((entry.kind==='internal')===(old?.kind==='internal'),'Utilisez le bon personnel pour le temps interne.');
        check(entry.kind!=='internal' || entry.note?.trim(),'Précisez le motif du temps interne.');
        if(entry.userId!==who().id) warnings.add('Saisie pour '+name(entry.userId)+'. Cette personne recevra un avis.');
        next.push(entry);
      }
      for (const h of next) {
        for (const r of payrollRows3068(db().hours,db().notices)) {
          if (changed.some(old=>old.id===r.id) || r.userId!==h.userId || !overlap(h,r)) continue;
          check(h.orderId!==r.orderId,'Deux plages de ce bon se chevauchent pour '+name(h.userId)+'.');
          warnings.add('Chevauchement pour '+name(h.userId)+' avec '+(O.order(r.orderId)?.number||'un autre bon')+
            '. Les deux plages restent sur les bons. Les minutes communes ne sont payées qu’une fois.');
        }
      }
    }
    check(entry || !(c.signed && old?.estimate), 'Confirmez ce retour estimé avant de terminer le bon.');
    if (preview) return [...warnings].join(' ');
    const touched = [...changed,...next];
    invalidate(touched);
    db().hours = db().hours.filter(r=>!changed.includes(r)).concat(next);
    if (trip) {
      db()[key] = db()[key].filter(t=>t.id!==old?.id);
      if (entry) db()[key].push(entry);
    }
    for (const id of new Set(touched.map(h=>h.userId))) {
      const s = findSheet(c.v.id,id);
      if (s) s.done = false;
      if (id!==who().id) notify(c.o.number + ' · Heures à vérifier', 'time', c.ids, [id]);
    }
  }


  const stack = body => `<div class="stack">${body}</div>`;
  const card = body => `<section class="card stack">${body}</section>`;
  const row = body => `<div class="row">${body}</div>`;
  const split = (a,b) => `<div class="split">${a}${b}</div>`;
  const cols = (a,b) => `<div class="grid2 hr-columns">${stack(a)}${stack(b)}</div>`;
  const inactive = () => card('Cette visite est introuvable ou non affectée à votre compte.' + link('Voir mes bons','orders',{},'','bon'));
  const field = (label, html) => `<label class="field">${label}${html}</label>`;
  const input = (key,label,type,value='',attrs='') => field(label,`<input name="${key}" type="${type}" value="${esc(value||'')}" ${attrs}>`);
  const options = (key,label,items,value) => field(label,`<select name="${key}">${items.map(([id,name])=>
    `<option value="${esc(id)}"${value===id?' selected':''}>${esc(name)}</option>`).join('')}</select>`);
  const twin = (x,y) => `<div class="hr-twin">${x}${y}</div>`;
  const note = (msg,cls='muted') => `<div class="hr-note ${cls}">${msg}</div>`;
  const kpis = (...pairs) => `<div class="hr-kpis">${pairs.map(([title,n])=>`<div><b>${esc(n)}</b><span>${title}</span></div>`).join('')}</div>`;
  const summary = c => {
    const t = O.totals(c.o.id,c.v.id);
    return card(split(`<div><span class="kicker">${esc(fmtDate(c.v.date))}</span><h2>${esc(c.o.number)} · ${esc(c.o.title)}</h2></div>`,link('Voir le bon','order',c.ids,'small','bon'))+
      kpis(['Équipe',fmt(t.minutes)],['Dont route',fmt(t.travel)],['Sur le bon',kmText(t.km)])+
      (t.km!==t.physicalKm ? note('Kilomètres réels ajoutés au parc · '+kmText(t.physicalKm)+'. Les portions communes sont déjà comptées sur le trajet d’origine.') : '')+
      (c.signed ? (correctionReady()?note('La copie signée est conservée. Toute correction des heures exige un motif.','accent'):
        note(esc(unavailableHours('hourChanges')),'warn')) :
        !c.open ? note('Bon transmis. Les saisies sont en lecture seule.') : '')+
      (t.estimates ? note('Retour à confirmer en plus du cumul · '+fmt(t.estimatedMinutes)+' et '+kmText(t.estimatedKm),'warn') : ''));
  };
  const tabs = (c, screen) => `<nav class="hr-tabs" aria-label="Visite">`+[
    ['time','Heures','time'],['trips','Trajets','move'],['dayEnd','Fin de journée','save']
  ].map(([key,label,ic])=>link(label,key,c.ids,key===screen?'primary':'',ic)).join('')+'</nav>';
  const getValue = (el,k) => el.closest('[data-hr]').querySelector(`[name="${k}"]`)?.value.trim()||'';
  const original = (c,trip,id) => db()[trip?'trips':'hours'].find(r=>atVisit(c,r) && r.id===id);
  const distanceToConfirm=new WeakSet();
  function entryForm(c,trip,r,preferred) {
    const mode = trip?'trips':'time';
    const opts = {...c.ids,mode,id:r?.id||''};
    const users = trip ? c.v.userIds : c.v.userIds.filter(id=>mayRecord(c,id) && (!r || id===r.userId));
    if (!users.length) return card(note('Affectez une équipe à cette visite pour commencer.') + link('Modifier la visite','appointment',c.ids,'','team'));
    const currentUser = office() && users.includes(preferred) ? preferred : users.includes(who().id) ? who().id : users[0];
    const nextDay = shift(c.v.date,1);
    const title = r ? r.estimate ? 'Confirmer le retour' : trip ? 'Modifier le trajet' : 'Modifier la plage' : trip ? 'Nouveau trajet' : 'Nouvelle plage';
    // L'aller d'un premier véhicule n'est pas celui du deuxième. Privilégier
    // le trajet déjà commencé par cet occupant, puis un véhicule sans aller.
    const rides=trip?db().trips.filter(t=>atVisit(c,t)):[];
    const recorded=(id,leg)=>rides.some(t=>t.vehicleId===id&&t.kind===leg);
    const suggestedLeg=id=>c.signed||recorded(id,'out')?'back':'out';
    let truck='';
    if(trip){
      const ids=c.v.vehicleIds,usual=db().users.find(u=>u.id===currentUser)?.vehicleId;
      const started=rides.find(t=>t.kind==='out'&&t.userIds.includes(currentUser)&&
        (ids.includes(t.vehicleId)||!t.vehicleId)&&!recorded(t.vehicleId,'back'));
      const free=ids.filter(id=>!recorded(id,c.signed?'back':'out'));
      truck=r?.vehicleId??started?.vehicleId??(free.includes(usual)?usual:free[0])??ids[0]??'';
    }
    const kind = trip ? suggestedLeg(truck) : 'work';
    const allowedKinds = trip ? (c.signed ? ['back'] : ['out','back']) : (r?.kind==='internal'?['internal']:['work']);
    const user = !trip ? options('user','Technicien',users.map(id=>[id,name(id)]),r?.userId||currentUser) : '';
    const days = options('date','Jour du départ ou du début',[[c.v.date,fmtDate(c.v.date)],[nextDay,fmtDate(nextDay)]],r?.date||c.v.date);
    const type = options('kind','Activité',allowedKinds.map(id=>[id,kinds[id]]),r?.kind||kind);
    const vehicle = trip ? options('vehicle','Véhicule',[...c.v.vehicleIds.map(id=>[id,vehicleName(id)]),['','Sans véhicule facturé']],truck) : '';
    const targets = trip ? db().trips.filter(t=>!t.estimate && !t.sharedTripId && t.vehicleId &&
      t.orderId!==c.o.id && O.canSee(t.orderId) && c.v.vehicleIds.includes(t.vehicleId) &&
      t.userIds.some(u=>users.includes(u)) && Math.abs(epoch(t.date)-epoch(c.v.date))<=2*86400000) : [];
    const shared = targets.length ? options('sharedTripId','Trajet physique',[
      ['','Nouveau trajet du véhicule'],...targets.map(t=>[t.id,'Portion de '+O.order(t.orderId).number+' · '+
        vehicleName(t.vehicleId)+' · '+fmtDate(t.date)+' '+t.start+'–'+t.end+' · '+kmText(t.km)])
    ],r?.sharedTripId||'')+note('Deux clients sur la même route ? Indiquez la portion commune pour ce bon. Les kilomètres du camion ne seront comptés qu’une fois.') : '';
    const people = trip ? `<fieldset class="hr-people"><legend>Occupants à confirmer</legend>`+users.map(id=>
      `<label><input type="checkbox" name="occupant" value="${esc(id)}" ${(r?r.userIds.includes(id):id===currentUser)?'checked':''}>${esc(name(id))}</label>`).join('')+'</fieldset>' : '';
    const plan=trip&&!r&&c.v.roadPlan&&c.o.location!=='Atelier'&&
      (O.effectiveContact(O.client(c.o.clientId))?.address||'')===c.v.roadPlan.address?c.v.roadPlan:null;
    const proposed=(leg,truck,shared)=>!truck?'0':!plan||shared||
      recorded(truck,leg)?'':String(plan[leg]??'');
    const initial=r?.km??proposed(kind,truck);
    if(trip)O.after(()=>{
      const control=document.querySelector('[data-hr] [name=km]');
      if(!control)return;
      const box=control.closest('[data-hr]');
      let automatic=r?null:String(initial),manualLeg=!!r;
      box.addEventListener('input',event=>{
        if(event.target===control){automatic=null;distanceToConfirm.delete(box);}
      });
      box.addEventListener('change',event=>{
        if(!['vehicle','kind','sharedTripId'].includes(event.target.name))return;
        if(event.target.name==='kind')manualLeg=true;
        if(control.value!==automatic&&control.value!==''){distanceToConfirm.add(box);return;}
        if(event.target.name==='vehicle'&&!manualLeg)
          box.querySelector('[name="kind"]').value=suggestedLeg(getValue(control,'vehicle'));
        distanceToConfirm.delete(box);
        automatic=proposed(getValue(control,'kind'),getValue(control,'vehicle'),getValue(control,'sharedTripId'));
        control.value=automatic;
      });
    });
    const km = trip ? input('km','Distance de ce trajet (km)','text',String(initial),'inputmode="decimal" maxlength="8" placeholder="0"')+
      (plan?note('Distance prévue au départ du bureau. Confirmez les kilomètres du trajet.'): '') : '';
    const estimate = trip && !c.signed && (!r || r.estimate) ?
      options('estimate','Confirmation',[['no','Trajet réel'],['yes','Retour estimé · exclu des heures']],'no') : '';
    const pause = !trip ? `<details ${r?.pauseStart?'open':''}><summary>Déduire une pause</summary>`+
      twin(input('pauseStart','Début de pause','time',r?.pauseStart),input('pauseEnd','Fin de pause','time',r?.pauseEnd))+note('Pour deux pauses, enregistrez les périodes travaillées séparément.')+'</details>'+
      input('note',allowedKinds.includes('internal')?'Tâche ou motif obligatoire en temps interne':'Tâche effectuée','text',r?.note,'maxlength="240"') : '';
    return `<section class="card stack hr-fields" data-hr>`+
      `<h2>${title}</h2>` + user+type+days+
      twin(input('start','Début','time',r?.start),input('end','Fin','time',r?.end))+
      note('Une fin plus tôt que le début indique le lendemain.')+
      pause+vehicle+shared+km+people+estimate+
      (trip?note('Chaque occupant reçoit son temps de route. Les kilomètres ne comptent qu’une fois.'):note('Enregistrez la route dans Trajets. Une présence planifiée ne crée aucune heure.'))+
      (!trip&&!r?internalLink(who().id,c.v.date):'')+
      button(r?.estimate?'Enregistrer le retour':trip?'Enregistrer le trajet':'Enregistrer les heures','hrSave',opts,'','save')+
      (r ? row(link('Annuler',mode,c.ids,'','cancel')+(c.signed?'':button('Supprimer','hrRemove',opts,'danger','delete'))) : '')+'</section>';
  }
  // Une seule sauvegarde locale pour la rectification, son motif et l'avis.
  const correctionAllowed=(c,r,trip)=>c.signed && !r.estimate && !r.tripId &&
    (trip ? office() || r.userIds.includes(who().id) : mayRecord(c,r.userId));
  const currentTime=(r,trip,active=amendmentMap3068(db().notices))=>
    amended3068(r,active.get(timeKey3068(trip||r.tripId?'trips':'time',r.tripId||r.id)));
  const statusText=n=>n.read.some(id=>db().users.some(u=>u.id===id&&u.role==='bureau'&&id!==n.params.author))?
    'Lu par le Bureau':O.requestConfirmed?.(n.id)?'Transmis au Bureau':'Enregistré ici · à synchroniser';
  function changeRecord(n){
    const label=office()?'Correction après signature':statusText(n);
    return '<div class="hr-record">'+note(esc(n.message))+'<small data-correction-status="'+esc(n.id)+'">'+esc(label)+'</small></div>';
  }
  O.paintReview=()=>{
    if(!db()||!document.querySelector?.('[data-correction-status]')||office())return;
    for(const box of document.querySelectorAll?.('[data-correction-status]')||[]){
      const n=db().notices.find(x=>x.id===box.dataset.correctionStatus);
      if(n)box.textContent=statusText(n);
    }
  };
  O.reportAmendments=report=>{
    const rows=db().notices.filter(n=>n.params?.change?.reportId===report.id&&n.params.order===report.orderId&&
      (office()||n.params.author===who().id));
    return rows.length?card('<h3>Heures corrigées après signature</h3>'+
      note('Note interne au dossier. La copie signée du client est intacte.')+rows.map(changeRecord).join('')):'';
  };
  function correctionReady(){
    if(!O.team?.active)return true
    const scope=O.remoteScope?.()||O.remote?.()?.scope
    return !!scope&&scope.actor===who().id&&scope.role===who().role&&O.sync?.hourChangesAllowed?.(scope)===true
  }
  const unavailableHours=key=>(O.sync?.serviceMessage?.(key)||(key==='internalTime'?
    'Service du bon interne indisponible.':'Service de correction après signature indisponible.'))+
    ' Gardez votre brouillon sur cet appareil et réessayez avec une session compatible.'
  function correctionForm(c,source,trip){
    if(!correctionAllowed(c,source,trip))return inactive();
    const mode=trip?'trips':'time',r=currentTime(source,trip);
    return '<section class="card stack hr-fields" data-hr><h2>'+(trip?'Modifier le trajet':'Modifier les heures')+'</h2>'+
      note(esc(fmtDate(r.date)+' · '+r.start+' – '+r.end+' · '+(trip?r.userIds.map(name).join(', '):name(r.userId))))+
      twin(input('start','Début','time',r.start),input('end','Fin','time',r.end))+
      (trip?input('km','Kilométrage','text',String(r.km),'inputmode="decimal"'):
        twin(input('pauseStart','Début de pause','time',r.pauseStart),input('pauseEnd','Fin de pause','time',r.pauseEnd)))+
      field('Pourquoi modifier les heures après la signature ?','<textarea name="reason" rows="3" required maxlength="240" placeholder="Motif obligatoire"></textarea>')+
      (correctionReady()?note('La correction prend effet dès l’enregistrement. Le Bureau recevra votre explication avec le rapport. La copie signée reste intacte.'):
        note(unavailableHours('hourChanges'),'warn'))+
      (correctionReady()?button('Enregistrer la correction','hrCorrection',{...c.ids,id:r.id,mode,basis:r.amendmentId||''},'primary','save'):'')+
      link('Annuler',mode,c.ids,'','cancel')+'</section>';
  }
  act('hrCorrection',async el=>{
    const p=el.dataset,c=context(p),trip=p.mode==='trips',source=c&&original(c,trip,p.id);
    check(source&&correctionAllowed(c,source,trip),'Cette correction n’est pas disponible.');
    check(correctionReady(),unavailableHours('hourChanges'));
    const val=k=>getValue(el,k);
    const value={start:val('start'),end:val('end'),pauseStart:val('pauseStart'),pauseEnd:val('pauseEnd'),
      reason:val('reason'),basis:p.basis||''};
    if(trip){
      check(/^\d{1,4}(?:[.,]\d{1,2})?$/.test(val('km')),'Vérifiez les kilomètres.');
      value.km=Number(val('km').replace(',','.'));
    }
    const change=amendment3068(db(),source,trip,who().id,value,check);
    const effect=impact3068(db(),{notices:[{...change,id:uid('preview')},...db().notices]});
    if(effect.length)invalidate(effect);
    notify(change.message,change.page,change.params,[]);
    await save('Correction après signature · '+c.o.number+' · '+source.id,{form:el.closest('[data-hr]')});
    go(p.mode,c.ids);
    toast('Correction enregistrée. L’avis au Bureau suit la synchronisation.');
  });
  function correctionAction(c,mode,r){
    const n=db().notices.find(n=>n.id===r.amendmentId);
    return (n?changeRecord(n):'')+link(!correctionReady()?'Préparer une correction':mode==='trips'?'Modifier le trajet':'Modifier les heures',mode,
      {...c.ids,correct:r.id},'small','rename');
  }
  function entryList(c,trip) {
    const mode = trip?'trips':'time';
    const rows = db()[trip?'trips':'hours'].filter(r=>atVisit(c,r)).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
    const active=amendmentMap3068(db().notices);
    const body = rows.map(source=>{
      const r=currentTime(source,trip,active);
      const label = trip ? vehicleName(r.vehicleId) : name(r.userId);
      const details = trip ? r.userIds.map(name).join(', ') + ' · ' + kmText(r.km) : r.note;
      const action = canEdit(c,r,trip) ? link(r.estimate?'Confirmer':'Modifier',mode,{...c.ids,edit:r.id},'small','rename') :
        (r.tripId ? link('Trajet','trips',c.ids,'small','move') :
          correctionAllowed(c,r,trip) ? correctionAction(c,mode,r) : '');
      const durationText = fmt(r.minutes) + (r.estimate?' prévue':'');
      return `<div class="hr-record">`+split(`<b>${esc(label)}</b>`,`<strong class="${r.estimate?'warn':'accent'}">${durationText}</strong>`)+
        `<div>${kinds[r.kind]} · ${r.date===c.v.date?'':esc(fmtDate(r.date))+' · '}${esc(r.start)} – ${esc(r.end)}${r.end<r.start?' (+1 j)':''}</div>`+
        (r.pauseStart?note(`Pause de ${esc(r.pauseStart)} à ${esc(r.pauseEnd)}`):'')+
        (details?note(esc(details)):'')+action+'</div>';
    }).join('');
    const detail=trip&&O.roadVehicles(c.o.id,c.v.id);
    return card(`<h2>${trip?'Trajets du véhicule':'Temps de l’équipe'}</h2>`+(detail?note(esc(detail)):'')+(body||note(trip?'Aucun trajet pour cette visite.':'Aucune plage enregistrée.'))+
      link(trip?'Voir les heures':'Voir les trajets',trip?'time':'trips',c.ids,'',trip?'time':'move'));
  }
  const inbox=()=>link('Corrections après signature','hourChanges',{},'small','time');
  O.hourChangesLink=()=>office()?inbox():'';
  function amendments(){
    return office()?db().notices.filter(n=>n.params?.change&&O.canSee(n.params.order)):[];
  }
  function correctionInbox(list){
    const rows=items=>items.map(n=>card(note(esc(n.message))+
      button('Consulter la correction','readNotice',{id:n.id},'small','time'))).join('');
    const unread=list.filter(n=>!n.read.includes(who().id)),seen=list.filter(n=>n.read.includes(who().id));
    return stack(card(split('<h2>Corrections après signature</h2>',link('Retour aux avis','alerts',{},'small','bell'))+
      note('Les heures sont déjà corrigées. Ces avis sont informatifs.'))+
      '<h2>À lire · '+unread.length+'</h2>'+(rows(unread)||card('Aucun nouvel avis.'))+
      (seen.length?'<details><summary>Déjà lus · '+seen.length+'</summary>'+rows(seen)+'</details>':''));
  }
  route('hourChanges','Corrections après signature','bell',()=>office()?correctionInbox(amendments()):
    card('Accès réservé au bureau.'+link('Mes heures','hours',{},'','time')));
  function correctionDetails(p,c,trip){
    const n=amendments().find(n=>n.id===p.correctionId&&n.page===(trip?'trips':'time')&&
      n.params.order===c.o.id&&n.params.visit===c.v.id&&n.params.source===p.source);
    const r=n&&original(c,trip,n.params.source);
    if(!r||!c.signed)return card('Cet avis ne correspond plus à cette visite.'+inbox());
    const current=currentTime(r,trip);
    return stack(card(split('<h2>Heures corrigées · '+esc(c.o.number)+'</h2>',inbox())+
      note('Plage signée · '+esc(r.start+' – '+r.end))+
      note('Heures actuelles · '+esc(current.start+' – '+current.end)+' · '+fmt(current.minutes),'accent')+
      '<strong>Explication de '+esc(name(n.params.author))+'</strong>'+note(esc(n.message))+
      note('Déjà appliqué. La copie signée reste inchangée.')+
      row(link('Ouvrir le bon','order',c.ids,'small','bon')+
        link('Rapport de service','report',{order:c.o.id,id:n.params.change.reportId,visit:c.v.id,fromNotice:n.id},'small','report')))+
      card('<h2>Feuilles concernées</h2>'+(trip?r.userIds:[r.userId]).map(user=>
        link(name(user),'hours',{user,date:r.date,fromNotice:n.id},'small','time')).join('')));
  }
  function returnNotice(p){
    if(!p.fromNotice||!office())return '';
    const n=amendments().find(n=>n.id===p.fromNotice);
    return n?link('Retour à la correction',n.page,{order:n.params.order,visit:n.params.visit,
      source:n.params.source,correctionId:n.id},'small','back'):'';
  }
  O.returnToCorrection=returnNotice;
  function entryPage(p,trip) {
    const c=context(p);
    if (!c) return inactive();
    if(p.correctionId&&office())return correctionDetails(p,c,trip);
    if (p.user && office() && !c.v.userIds.includes(p.user))
      return card(note('Ce technicien n’est plus affecté à la visite. Vérifiez la feuille avant de poursuivre.','warn')+link('Mes heures','hours',{user:p.user,date:c.v.date}));
    if(p.correct) {
      const line=original(c,trip,p.correct);
      return line ? correctionForm(c,line,trip) : inactive();
    }
    const r=original(c,trip,p.edit);
    const editable=c.open && (trip||!c.signed);
    const estimated=c.signed&&db().trips.find(t=>atVisit(c,t)&&t.estimate&&canTrip(c,t));
    const left = editable && (!p.edit || (r && canEdit(c,r,trip))) ? entryForm(c,trip,r,p.user) :
      card((p.edit ? note('Cette ligne ne peut plus être modifiée.') : '')+link('Consulter les travaux','work',c.ids,'','note')+
        (estimated?link('Confirmer un retour','trips',{...c.ids,edit:estimated.id},'','move'):'')+
        link('Rapport de service','report',c.ids,'','report'));
    return stack(summary(c)+tabs(c,trip?'trips':'time')+cols(left,entryList(c,trip)+link('Mes heures de la semaine','hours',{date:c.v.date},'','time')));
  }
  route('time','Heures de la visite','time',p=>entryPage(p,false));
  route('trips','Trajets et kilomètres','move',p=>entryPage(p,true));

  function readEntry(el,c,trip,old) {
    const val = k=>getValue(el,k);
    const r = {id:old?.id||uid(trip?'trip':'hour'),orderId:c.o.id,visitId:c.v.id,
      date:val('date'),start:val('start'),end:val('end'),kind:val('kind')};
    if (trip) {
      check(r.start && r.end,'Indiquez l’heure de début et l’heure de fin.');
      check(/^\d{1,4}(?:[.,]\d{1,2})?$/.test(val('km')),'Entrez la distance en kilomètres ou 0.');
      const userIds = Array.from(el.closest('[data-hr]').querySelectorAll('input[name="occupant"]:checked'),n=>n.value);
      return {...r,...(val('sharedTripId')?{sharedTripId:val('sharedTripId')}:{}),vehicleId:val('vehicle'),userIds,km:Number(val('km').replace(',','.')),estimate:val('estimate')==='yes'};
    }
    return {...r,userId:val('user'),pauseStart:val('pauseStart'),pauseEnd:val('pauseEnd'),note:val('note')};
  }
  async function persistEntry(el,remove) {
    const p=el.dataset, trip=p.mode==='trips';
    if (remove && !await confirmAsk(trip?'Supprimer ce trajet et les heures de ses occupants ?':'Supprimer cette plage ?','Les feuilles concernées devront être confirmées de nouveau.')) return;
    const c=context(p);
    check(c?.open, 'Cette visite n’est pas modifiable.');
    const old=original(c,trip,p.id);
    check(!p.id || old, 'Cette ligne n’existe plus.');
    const entry=remove?null:readEntry(el,c,trip,old);
    const actor=who().id, originalRows=[db().hours,db().trips], warning=applyEntry(c,old,entry,trip,true);
    const reviewKm=trip&&entry&&distanceToConfirm.has(el.closest('[data-hr]'));
    const kmPrompt=reviewKm?'Confirmez la distance après le changement de trajet · '+vehicleName(entry.vehicleId)+' · '+kinds[entry.kind]+' · '+kmText(entry.km):'';
    if(warning||reviewKm) {
      if(!await confirmAsk('Confirmer cette saisie ?',[kmPrompt,warning].filter(Boolean).join(' '))) return;
      if(reviewKm)check(getValue(el,'kind')===entry.kind&&getValue(el,'vehicle')===entry.vehicleId&&
        getValue(el,'sharedTripId')===(entry.sharedTripId||'')&&getValue(el,'km')&&
        Number(getValue(el,'km').replace(',','.'))===entry.km,'Le trajet a changé. Vérifiez à nouveau les kilomètres.');
      const now=context(p);
      check(now?.open && now.v===c.v && now.signed===c.signed && who().id===actor &&
        db().hours===originalRows[0] && db().trips===originalRows[1] && el.isConnected!==false,
        'La visite a changé. Vérifiez à nouveau la saisie.');
    }
    applyEntry(c,old,entry,trip);
    if(entry && !trip && entry.userId!==actor)
      notify(c.o.number+' · '+name(actor)+' a saisi les heures de '+name(entry.userId)+' · '+fmtDate(entry.date)+' '+entry.start+'–'+entry.end,
        'time',{...c.ids,user:entry.userId},[]);
    await save(c.o.number+' · '+(trip?'Trajet':'Plage de temps')+(remove?' supprimé(e)':old?' modifié(e)':' enregistré(e)')+
      (entry&&!trip?' · '+name(entry.userId)+' · '+entry.id:''),{form:el.closest('[data-hr]')});
    go(trip?'trips':'time',c.ids);
    toast(remove?'Suppression enregistrée.':trip?'Trajet enregistré.':'Heures enregistrées.');
  }
  act('hrSave',el=>persistEntry(el,false));
  act('hrRemove',el=>persistEntry(el,true));


  const forPerson = (c,id) => payrollRows3068(db().hours.filter(r=>atVisit(c,r)&&r.userId===id),db().notices).reduce((m,r)=>m+r.minutes,0);
  function teamSheets(c,user) {
    return card('<h2>Feuilles de la visite</h2>'+c.v.userIds.map(id=>{
      const sheet = findSheet(c.v.id,id);
      const done = sheet?.done;
      const text = done ? (sheet.absence?'Absence confirmée':'Terminée') : 'À confirmer';
      return '<div class="hr-record">'+split(`<strong>${esc(name(id))}</strong>`,`<b>${fmt(forPerson(c,id))}</b>`)+
        split(note(text,done?'good':'warn'),(office() && user!==id) ? link('Consulter','dayEnd',{...c.ids,user:id},'small','users'):'')+
        (sheet?.next?note('Suite · '+esc(sheet.next) + (sheet.followVisitId?' · planifiée':sheet.nextDate?' · '+esc(fmtDate(sheet.nextDate)):' · à planifier')):'')+'</div>';
    }).join('')+
     row(link('Travaux et photos','work',c.ids,'','note')+link('Rapport et signature','report',c.ids,'','report')));
  }
  // Une relance ne donne aucun droit sur le bon. Reprendre les mêmes
  // destinataires que pour sa consultation, parmi les profils actifs.
  const canFollow = (o,u) => !!u && u.active!==false && (u.role==='bureau' || o.createdBy===u.id ||
    db().visits.some(v=>v.orderId===o.id && v.userIds.includes(u.id)));
  O.reviewFollowups = ({orderId,userId}) => {
    for (const s of sheets()) {
      if (!s.done || !s.next || !s.owner || s.followVisitId ||
          (orderId && s.orderId!==orderId) || (userId && s.owner!==userId)) continue;
      const o = O.order(s.orderId);
      if (o?.status!=='open' || canFollow(o,db().users.find(u=>u.id===s.owner))) continue;
      (s.ownerHistory ||= []).push({owner:s.owner,by:who().id,at:new Date().toISOString()});
      s.owner='';
      notify(o.number+' · Relance reprise par le bureau · '+fmtDate(s.reminder)+' · '+s.next,
        'plan',{order:o.id,date:s.nextDate||s.reminder},[]);
    }
  };
  function dayForm(c,user) {
    const sheet=findSheet(c.v.id,user)||{};
    const minutes=forPerson(c,user);
    const whoTitle=office() ? 'Journée de '+esc(name(user)) : 'Ma journée';
    const title=split(`<h2>${whoTitle}</h2>`,`<b class="accent">${fmt(minutes)}</b>`);
    if (!c.open || sheet.done) {
      return card(title+note(sheet.done?'Feuille confirmée':'Feuille non confirmée',sheet.done?'good':'warn')+
        (sheet.absence?note('Absence · '+esc(sheet.absence)):'')+
        note(esc(sheet.work||O.workSummary(c.v.id)||'Aucun travail indiqué.'))+
        (sheet.next&&!sheet.followVisitId&&c.open&&office()?link('Planifier la suite','appointment',{order:c.o.id,sheet:sheet.id,date:sheet.nextDate||today()},'','deadline'):'')+
        link('Mes heures de la semaine','hours',{date:c.v.date,user},'','time'));
    }
    const locked = c.signed && !sheet.done;
    const missing = !minutes ? input('absence','Motif obligatoire en cas d’absence','text',sheet.absence,'maxlength="200"') : '';
    const work = locked ? note('Les travaux du rapport sont conservés.') :
      field('Travail réalisé',`<textarea name="work" rows="3" maxlength="1000" placeholder="Précisions sur votre intervention">${esc(sheet.work||'')}</textarea>`)+
      note('Ce texte apparaît dans le rapport du client si le résumé des travaux est vide.');
    const pending = db().trips.find(t=>atVisit(c,t)&&t.estimate&&t.userIds.includes(user));
    const follow = sheet.followVisitId?note('La visite suivante est déjà planifiée.') :
      `<details ${sheet.next?'open':''}><summary>Prévoir une autre visite</summary><div class="stack">`+
      input('next','Suite à donner','text',sheet.next,'maxlength="280"')+
      input('nextdate','Date souhaitée si connue','date',sheet.nextDate)+
      input('reason','Motif si la date est inconnue','text',sheet.reason,'maxlength="200"')+
      options('owner','Responsable du suivi',[['','Bureau'],...db().users.filter(u=>canFollow(c.o,u)).map(u=>[u.id,u.name])],sheet.owner||'')+
      input('reminder','Date de relance','date',sheet.reminder)+'</div></details>';
    const action = pending ? note('Un retour doit être confirmé avant de terminer la journée.','warn')+link('Confirmer le retour','trips',{...c.ids,edit:pending.id},'','move') :
      button('Terminer la journée et garder le bon ouvert','hrFinish',{...c.ids,user},'','save');
    return `<section class="card stack hr-fields" data-hr>${title}`+
      (minutes?'':note('Aucune durée saisie. Enregistrez les heures ou indiquez le motif de l’absence.','warn'))+
      (O.workSummary(c.v.id)?note(esc(O.workSummary(c.v.id))):'')+
      work+missing+follow+note('Les autres feuilles restent indépendantes. Les heures enregistrées comptent déjà dans la semaine.')+action+'</section>';
  }
  route('dayEnd','Fin de journée','save',p=>{
    const c=context(p);
    if (!c) return inactive();
    const user = allowed(c,p.user) ? p.user : office() ? c.v.userIds[0] : who().id;
    return stack(summary(c)+tabs(c,'dayEnd')+cols(user?dayForm(c,user):card('Aucun technicien affecté.'),teamSheets(c,user)));
  });
  const validDay = d => /^(?:19|20|21)\d\d-\d\d-\d\d$/.test(d) && Number.isFinite(epoch(d)) && shift(d,0)===d;
  act('hrFinish',async el=>{
    const {user}=el.dataset, c=context(el.dataset);
    check(c?.open && allowed(c,user) && !O.visitDone(c.v.id,user), 'Cette feuille ne peut plus être modifiée.');
    check(c.v.date<=today(),'Une visite à venir ne peut pas être terminée.');
    check(!db().trips.some(t=>atVisit(c,t)&&t.estimate&&t.userIds.includes(user)), 'Le retour doit être confirmé.');
    const val=k=>getValue(el,k);
    const before=findSheet(c.v.id,user);
    const work=c.signed ? (before?.work||'') : val('work');
    const absence=val('absence');
    check(forPerson(c,user) || absence,'Saisissez les heures ou précisez le motif d’absence.');
    const s={...before,id:before?.id||uid('sheet'),orderId:c.o.id,visitId:c.v.id,userId:user,work,absence,done:true,ended:new Date().toISOString(),confirmedBy:who().id};
    if (!before?.followVisitId) {
      const next=val('next'), reason=val('reason'), nextDate=val('nextdate'), reminder=val('reminder'), owner=val('owner');
      if (next || reason || nextDate || reminder || owner) {
        check(next, 'Précisez la suite à donner.');
        check(nextDate?validDay(nextDate)&&nextDate>=c.v.date:reason,'Choisissez une date après le début de la visite ou indiquez le motif d’attente.');
        check(validDay(reminder) && reminder>=c.v.date,'Précisez la date de relance.');
        check(!owner || canFollow(c.o,db().users.find(u=>u.id===owner)),'Choisissez le bureau ou une personne active ayant accès à ce bon.');
      }
      Object.assign(s,{next,reason,nextDate,reminder,owner});
    }
    db().daySheets = sheets().filter(x=>x.id!==s.id).concat(s);
    notify(c.o.number+' · Journée de '+name(user)+' terminée', 'dayEnd', {...c.ids,user}, []);
    if (s.next && !s.followVisitId) notify(c.o.number+' · Relance du '+fmtDate(s.reminder)+' · '+s.next, 'plan',{order:c.o.id,date:s.nextDate||s.reminder}, s.owner?[s.owner]:[]);
    await save(c.o.number+' · Journée du '+c.v.date+' terminée pour '+name(user));
    go('order',c.ids);
    toast('Journée enregistrée. Le bon reste ouvert.');
  });

  const decisions = {pending:'À approuver',approved:'Approuvée',returned:'À corriger',revised:'Modifiée depuis la demande'};
  const records = () => db().hourApprovals||[];
  const request = (user,week) => records().filter(a=>a.week===week && a.userId===user).at(-1);
  const details = a => `<div class="hr-record">`+
    split(`<b>${esc(name(a.userId))}</b>`,`<span class="badge ${a.status==='approved'?'good':'warn'}">${decisions[a.status]}</span>`)+
    note(esc(fmtDate(a.week))+' · '+fmt(a.minutes)+' au total')+
    (a.minutes>2400?note('Payer '+fmt(a.pay)+' · Mettre en banque '+fmt(a.bank),'accent'):'')+
    (a.reason?note(esc(a.reason)):'')+
    (a.status==='revised' ? note((a.previous==='approved'?'Approbation annulée':'Demande annulée')+' après modification par '+esc(name(a.revisedBy))+' le '+esc(fmtDate(a.revisedAt.slice(0,10)))):'')+
    (a.decidedBy?note('Décision de '+esc(name(a.decidedBy))):'')+'</div>';

  const localClock=t=>{
    const parts=Object.fromEntries(zone.formatToParts(t*60000).map(p=>[p.type,p.value]));
    return parts.hour+':'+parts.minute;
  };
  const gapText=day=>day.gaps.map(([a,b])=>localClock(a)+'–'+localClock(b)+' ('+fmt(b-a)+')').join(', ');
  // Un bon interne permanent par titulaire. Aucun client ni visite nécessaires.
  const personal=r=>r.kind==='internal'&&r.orderId===''&&r.visitId===''&&r.internalOrderId==='interne-'+r.userId;
  const internalReady=()=>O.internalReady?.()===true;
  const internalUser=id=>(id===who().id||office())&&db().users.find(u=>u.id===id);
  const internalLink=(user,date,edit='')=>link(edit?'Ouvrir':'Temps interne','internalHours',{user,date,edit},'small','time');
  function internalRow(h,date){
    const times=h.start+' – '+h.end+(h.end<h.start?' (+1 j)':'')+' · '+fmt(h.paid)+' comptées'+
      (h.actual!==h.paid?' sur '+fmt(h.actual)+' · chevauchement':'');
    return '<div class="hr-record">'+split('<div><b>'+(date?esc(fmtDate(date)):'Temps interne')+'</b>'+
      note(esc(h.note))+note(esc(times))+'</div>',internalLink(h.userId,h.date,h.id))+'</div>';
  }
  route('internalHours','Temps interne','time',p=>{
    const user=p.user||who().id,person=internalUser(user);
    const date=validDay(p.date)?p.date:today(),week=monday(date);
    const back=link('Feuille de la semaine','hours',{user,date},'small','time');
    if(!person)return card('Ce bon interne est réservé au titulaire et au Bureau.'+link('Mes heures','hours'));
    const r=p.edit&&db().hours.find(h=>h.id===p.edit&&personal(h)&&h.userId===user);
    if(p.edit&&!r)return card('Cette plage n’est plus disponible.'+back);
    const target={user,id:r?.id||''};
    const form='<section class="card stack hr-fields" data-hr data-internal-hours>'+
      '<h2>'+(r?'Modifier la plage':'Ajouter du temps interne')+'</h2>'+
      input('date','Date du début','date',r?.date||date,'max="'+esc(today())+'"')+
      twin(input('start','Début','time',r?.start),input('end','Fin','time',r?.end))+
      note('Une fin plus tôt que le début indique le lendemain.')+
      '<details '+(r?.pauseStart?'open':'')+'><summary>Déduire une pause</summary>'+
      twin(input('pauseStart','Début de pause','time',r?.pauseStart),input('pauseEnd','Fin de pause','time',r?.pauseEnd))+'</details>'+
      input('note','Travail effectué (obligatoire)','text',r?.note,'maxlength="240" placeholder="Ex. Entretien du camion"')+
      (internalReady()?'':note(unavailableHours('internalTime'),'warn'))+
      button('Enregistrer la plage','hrInternalSave',target,'','save')+
      (r?row(link('Annuler','internalHours',{user,date},'','cancel')+
        button('Supprimer','hrInternalRemove',target,'danger','delete')):'')+'</section>';
    const items=weekRows(user,date).flatMap(d=>d.entries.filter(personal).map(h=>internalRow(h,d.date)));
    return stack(card(split('<h2>Bon interne · '+esc(name(user))+'</h2>',back)+
        note('Même bon à chaque saisie. Ces heures comptent pour la paie et restent hors des documents clients.'))+
      cols(person.active===false?card('Compte inactif. Lecture seule.'):form,
        card('<h2>Semaine du '+esc(fmtDate(week))+'</h2>'+row([-7,7].map(n=>
          link(n<0?'Précédente':'Suivante','internalHours',{user,date:shift(date,n)},'small')).join(''))+
          (items.join('')||note('Aucune plage interne cette semaine.')))));
  });
  async function persistInternal(el,remove){
    const {user,id}=el.dataset,actor=who().id,person=internalUser(user),hours=db().hours;
    check(person&&person.active!==false,'Bon interne inaccessible.');
    check(internalReady(),unavailableHours('internalTime'));
    const before=id?hours.find(h=>h.id===id&&personal(h)&&h.userId===user):null;
    check(before||(!id&&!remove),'Cette plage n’est plus disponible.');
    const val=k=>getValue(el,k);
    let entry=null;
    if(remove){
      if(!await confirmAsk('Supprimer cette plage interne ?',fmtDate(before.date)+' · '+before.start+' – '+before.end+' · '+name(user)))return;
    }else{
      const date=val('date'),note=val('note');
      check(validDay(date)&&date<=today(),'Choisissez une date valide, au plus tard aujourd’hui.');
      check(note&&note.length<=240,'Décrivez brièvement le travail effectué.');
      entry={id:before?.id||uid('hour'),userId:user,kind:'internal',internalOrderId:'interne-'+user,
        date,note,orderId:'',visitId:'',start:val('start'),end:val('end'),pauseStart:val('pauseStart'),pauseEnd:val('pauseEnd')};
      entry.minutes=duration(entry);
      let duplicate=false;
      const first=shift(date,-1),last=shift(date,1);
      for(const h of payrollRows3068(hours,db().notices)){
        if(h.id===before?.id||h.userId!==user||h.date<first||h.date>last||!overlap(h,entry))continue;
        check(!personal(h),'Cette plage chevauche une autre entrée du même bon interne.');
        duplicate=true;
      }
      if(duplicate&&!await confirmAsk('Chevauchement avec un bon client','Les minutes communes seront payées une seule fois. Enregistrer quand même ?'))return;
      if(before&&Object.keys(entry).every(k=>before[k]===entry[k])){
        toast('Aucune modification à enregistrer.');return;
      }
    }
    check(internalReady(),unavailableHours('internalTime'));
    check(actor===who().id&&person===internalUser(user)&&person.active!==false&&
      db().hours===hours&&el.isConnected!==false,'La feuille a changé. Rouvrez le bon interne.');
    const date=(entry||before).date;
    invalidate([before,entry].filter(Boolean));
    db().hours=hours.filter(h=>h!==before).concat(entry?[entry]:[]);
    if(user!==actor)notify('Le Bureau a modifié votre bon interne.','hours',{user,date},[user]);
    await save('Bon interne · '+name(user)+' · '+date+' · '+(remove?'Suppression':before?'Modification':'Ajout'),{form:el.closest('[data-hr]')});
    go('hours',{user,date});
    toast(remove?'Plage interne supprimée.':'Temps interne enregistré sur cet appareil.');
  }
  act('hrInternalSave',el=>persistInternal(el,false));
  act('hrInternalRemove',el=>persistInternal(el,true));

  function entryDay(day) {
    const entries = day.entries.map(r=>{
      if(personal(r))return internalRow(r);
      const o=O.order(r.orderId);
      const label = (o?.number||'Bon archivé')+' · '+kinds[r.kind]+(r.amendmentId?' · Heures corrigées':'');
      const desc = `${esc(r.start)} – ${esc(r.end)}${r.end<r.start?' (+1 j)':''}`;
      const dest = r.tripId?'trips':'time';
      const canOpen = context({order:r.orderId,visit:r.visitId});
      return `<div class="hr-record">${split(`<div><b>${esc(label)}</b>${note(desc+' · '+fmt(r.paid)+' comptées'+(r.actual!==r.paid?' sur '+fmt(r.actual)+' · chevauchement':''))}</div>`,
        canOpen?link('Ouvrir',dest,{order:r.orderId,visit:r.visitId,user:r.userId},'small',r.tripId?'move':'time'):'')}</div>`;
    }).join('');
    const date=esc(fmtDate(day.date));
    if (!entries) return `<div class="hr-day muted">${date}<span>—</span></div>`;
    return `<details><summary>${date}<b class="accent">${fmt(day.minutes)}</b></summary>${day.gaps.length?note('Temps non compté, pauses comprises · '+gapText(day),'warn'):''}${entries}</details>`;
  }
  function newRequest(user,week,total) {
    const extra=Math.max(0,total-2400);
    const splitInput = !extra ? '' : `<div class="stack"><strong>${fmt(extra)} supplémentaires</strong>`+
      options('choice','Répartition',[['pay','Tout faire payer'],['bank','Tout mettre en banque'],['split','Répartir les heures']],'pay')+
      `<div class="hr-bank" hidden>`+twin(input('bh','Heures en banque','number','0','min="0" max="168"'),input('bm','Minutes','number','0','min="0" max="59"'))+
      '<output class="accent" aria-live="polite"></output></div></div>';
    if (extra) O.after(()=>{
      const el = document.querySelector('#hr-request');
      if (!el) return;
      const box = el.querySelector('.hr-bank');
      const calc=()=>{
        box.hidden = getValue(el,'choice')!=='split';
        const bank=Number(getValue(el,'bh'))*60+Number(getValue(el,'bm'));
        box.querySelector('output').textContent = bank<0 || bank>extra || !Number.isInteger(bank) ? 'Répartition invalide.' : 'À payer · '+fmt(extra-bank);
      };
      el.addEventListener('input',calc);
      el.addEventListener('change',calc);
    });
    return `<section id="hr-request" data-hr class="card stack"><h2>Approbation de la semaine</h2>${splitInput}`+
      note('Une correction prend effet immédiatement. Si elle touche une semaine déjà soumise, renvoyez la feuille hebdomadaire au Bureau.')+
      button('Soumettre au bureau','hrRequest',{user,week},'','send')+'</section>';
  }
  route('hours','Mes heures','time',p=>{
    const user=office() && db().users.some(u=>u.id===p.user)?p.user:who().id;
    const week=monday(validDay(p.date)?p.date:today());
    const days=weekRows(user,week), total=days.reduce((m,d)=>m+d.minutes,0);
    // Ce rappel d'équipe est informatif. Il ne détermine ni paie ni facturation.
    const threshold=O.settings?.values().weeklyReminder || 0;
    const weeklyAlert=threshold && total>=threshold*60
      ? '<p class="accent" data-team-reminder>Rappel du bureau · '+threshold+' h atteintes. Vérifie tes heures et tes trajets.</p>' : '';
    const header=card(split(`<h2>${esc(name(user))}</h2>`,office()?link('Approbations','approvals',{},'small','office'):'')+
      `<strong>${esc(fmtDate(week))} au ${esc(fmtDate(shift(week,6)))}</strong>`+
      internalLink(user,validDay(p.date)?p.date:today())+
      row([[-7,'Précédente'],[0,'Cette semaine'],[7,'Suivante']].map(([n,label])=>
        link(label,'hours',{user,date:n?shift(week,n):today()},'small')).join(''))+
      kpis(['Semaine',fmt(total)],['Normales',fmt(Math.min(total,2400))],['Au-delà de 40 h',fmt(Math.max(0,total-2400))]) + weeklyAlert);
    const pending = db().visits.filter(v=>v.userIds.includes(user) && (v.date>=week || O.onVisitDay(v,week)) && v.date<shift(week,7) && !O.visitDone(v.id,user) && O.order(v.orderId)?.status==='open');
    const reminders = pending.length ? card('<h2>Feuilles à confirmer</h2>'+pending.map(v=>
      link(O.order(v.orderId).number+' · '+fmtDate(v.date),'time',{order:v.orderId,visit:v.id,user},'','time')).join('')) : '';
    const a=request(user,week), current=a && ['pending','approved'].includes(a.status);
    const history = records().filter(r=>r.userId===user && r.week===week).reverse();
    const action = current ? card(details(a)+(office()&&a.status==='pending'?decisionForm(a):'')) :
      total ? newRequest(user,week,total) : card(note('Aucune heure saisie cette semaine.')+link('Consulter la planification','plan',{date:week},'','deadline'));
    const other = history.filter(r=>!current||r.id!==a.id);
    const selector = office() ? `<div class="card stack" data-hr>`+options('user','Consulter une autre feuille',db().users.map(u=>[u.id,u.name]),user)+'</div>' : '';
    if(office())O.after(()=>{
      // Choisir un employé navigue directement vers sa feuille de la semaine.
      const sel=document.querySelector('[data-hr] select[name="user"]');
      if(sel)sel.addEventListener('change',()=>go('hours',{date:week,user:sel.value}));
    });
    return stack(returnNotice(p)+header+cols(card('<h2>Heures par jour</h2><div class="hr-week">'+days.map(entryDay).join('')+'</div>'+note('Les plages de nuit sont partagées à minuit. Les pauses et les trous ne comptent pas. Les minutes communes sont comptées une fois par personne.'))+reminders,
      action+(other.length?card('<h2>Historique</h2>'+other.map(details).join('')):'')+selector));
  });
  act('hrRequest',async el=>{
    const {user,week}=el.dataset;
    check((office()||user===who().id) && validDay(week) && week===monday(week),'Feuille non disponible.');
    const minutes=O.weekMinutes(user,week), extra=Math.max(0,minutes-2400);
    check(minutes && !['pending','approved'].includes(request(user,week)?.status),'Demande déjà traitée ou feuille vide.');
    const mode=getValue(el,'choice');
    const h=Number(getValue(el,'bh')), m=Number(getValue(el,'bm'));
    const bank=mode==='bank'?extra:mode==='split'?h*60+m:0;
    check(mode!=='split' || (Number.isInteger(h)&&h>=0 && Number.isInteger(m)&&m>=0&&m<60&&bank<=extra),
      'La durée en banque doit être comprise entre zéro et '+fmt(extra)+'.');
    const days=weekRows(user,week);
    const gaps=days.filter(d=>d.gaps.length).map(d=>fmtDate(d.date)+' · '+gapText(d));
    const rows=days.flatMap(d=>d.entries.map(r=>({id:r.id,date:d.date,start:r.start,end:r.end,paid:r.paid,orderId:r.orderId,visitId:r.visitId})));
    const a={id:uid('week'),week,userId:user,minutes,bank,pay:extra-bank,status:'pending',submittedBy:who().id,submittedAt:new Date().toISOString(),rows};
    db().hourApprovals=records().concat(a);
    notify(name(user)+' · '+fmt(minutes)+' à approuver'+(gaps.length?' · Intervalles non comptés, pauses comprises · '+gaps.join(' / '):''), 'hours',{user,date:week},[]);
    await save('Semaine du '+week+' soumise pour '+name(user));
    O.redraw();
    toast('La demande apparaît dans Approbations.');
  });
  function decisionForm(a) {
    return `<div data-hr class="stack">` + input('why','Commentaire du bureau','text','','maxlength="300"')+
      row(button('Approuver','hrDecide',{id:a.id,choice:'approved'},'','save')+
        button('Retourner pour correction','hrDecide',{id:a.id,choice:'returned'},'','back'))+'</div>';
  }
  act('hrDecide',async el=>{
    check(office(),'Accès réservé au bureau.');
    const {id,choice}=el.dataset;
    const a=records().find(r=>r.id===id);
    check(a?.status==='pending' && a.minutes===O.weekMinutes(a.userId,a.week) && ['approved','returned'].includes(choice),'La demande a changé. Vérifiez la feuille.');
    const reason=getValue(el,'why');
    check(reason || choice==='approved','Précisez la correction demandée.');
    Object.assign(a,{status:choice,decidedBy:who().id,decidedAt:new Date().toISOString(),reason});
    notify('Semaine du '+fmtDate(a.week)+' · '+decisions[choice],'hours',{user:a.userId,date:a.week},[a.userId]);
    await save(decisions[choice]+' · '+name(a.userId)+' · '+a.week);
    O.redraw();
    toast('Décision enregistrée.');
  });
  route('approvals','Approbations','office',(p={})=>{
    if (!office()) return card('Accès réservé au bureau.'+link('Mes heures','hours',{},'','time'));
    if(p.corrections==='1')return correctionInbox(amendments());
    if(p.user && validDay(p.date) && db().users.some(u=>u.id===p.user)) {
      const week=monday(p.date);
      return card('<h2>'+esc(name(p.user))+' · '+esc(fmtDate(week))+'</h2>'+
        link('Examiner cette semaine','hours',{user:p.user,date:week},'','time')+
        records().filter(a=>a.userId===p.user && a.week===week).reverse().map(details).join('')+
        link('Toutes les approbations','approvals',{},'small','office'));
    }
    const pending=records().filter(a=>a.status==='pending');
    const item = a=>card(details(a)+link('Examiner la semaine','hours',{user:a.userId,date:a.week},'small','time'));
    const done=records().filter(a=>a.status!=='pending').reverse();
    return cols(`<h2>Feuilles à traiter · ${pending.length}</h2>`+(pending.map(item).join('')||card('Aucune demande en attente.'))+
      link('Consulter les feuilles de temps','hours',{},'','time'),'<h2>Historique</h2>'+(done.map(item).join('')||card('Aucune décision enregistrée.')));
  });

})();

;
// CDQ One • Rapport d’intervention. L’original ne dépend plus du bon courant.
(() => {
  'use strict';
  const O = window.One;
  const { route, act, db, save, go, button, link, esc, icon, uid, toast, confirmAsk, fmtDate, who, office, notify } = O;
  const MB = 1024 * 1024, maxFile = 2 * MB;
  const reports = oid => (db().reports || []).filter(r => r.orderId === oid);
  const files = (oid, vid) => (db().attachments || []).filter(f => f.orderId === oid && f.visitId === vid);
  const visits = oid => db().visits.filter(v => v.orderId === oid)
    .sort((a,b) => (a.date + a.start).localeCompare(b.date + b.start));
  const visitOf = (oid, vid) => visits(oid).find(v => v.id === vid);
  const viewable = oid => O.order(oid) && O.canSee(oid);
  const canWrite = (o, v) => o.status === 'open' && v && v.orderId === o.id && (office() || v.userIds.includes(who().id));
  const notFound = () => '<div class="empty">Ce dossier est introuvable ou inaccessible.</div>' + link('Mes bons','orders',{},'','bon');
  const byUser = id => db().users.find(u => u.id === id)?.name || 'Technicien';
  const hrs = min => Math.floor(min/60) + ' h ' + String(min%60).padStart(2,'0');
  const fmt = n => Number(n).toLocaleString('fr-CA',{maximumFractionDigits:3});
  const dateTime = date => new Date(date).toLocaleString('fr-CA',{timeZone:'America/Toronto', dateStyle:'medium',timeStyle:'short'});
  const visitDate = v => fmtDate(v.date) + ' · ' + v.start;
  const stateName = {signed:'Signé',refused:'Signature refusée',absent:'Client absent'};
  const sum = (rows,key) => rows.reduce((n,row) => n + Number(row[key]), 0);
  const latest = (oid,vid) => reports(oid).reverse().find(r => r.visitIds.includes(vid));
  O.signed = (oid,vid) => Boolean(latest(oid,vid));
  O.accepted = (oid,vid) => reports(oid).some(r => r.status === 'signed' && r.visitIds.includes(vid));
  O.workSummary = vid => O.visit(vid)?.work?.summary ||
    (db().daySheets || []).filter(s => s.visitId === vid && s.work).map(s => s.work).join('\n');

  function fail(message) { toast(message,'error'); }
  const dirty = () => document.querySelector('#rep-work form[data-dirty],#rep-sign[data-dirty],#rep-mail[data-dirty],[data-part-edit][data-dirty]');
  const guard = O.guard;
  O.guard = () => {
    if (guard?.() === false) return false;
    const current = dirty();
    if (!current || current.dataset.draftReady) return true;
    if (!window.confirm('Quitter sans enregistrer les modifications de cette visite ?')) return false;
    delete current.dataset.dirty;
    return true;
  };
  window.addEventListener('beforeunload', e => {
    if (dirty()) { e.preventDefault(); e.returnValue = ''; }
  });
  act('repDiscard',async el => {
    const form = el.closest('form');
    if (!form || !await confirmAsk('Abandonner la saisie ?', 'Les informations déjà enregistrées seront conservées.')) return;
    if (form.isConnected) { await O.discardDraft?.(form); delete form.dataset.dirty; O.redraw(); }
  });
  const reset = () => button('Abandonner la saisie','repDiscard',{},'ghost small rep-reset','cancel');
  function attachmentSize(f) { return fmt(Math.ceil(f.size / 1024)) + ' ko'; }
  function readAsURL(file) {
    return new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(Error('Lecture du fichier impossible.'));
      reader.readAsDataURL(file);
    });
  }
  // Décoder avant de conserver les photos. Aucune adresse distante ni fichier actif dans le DOM.
  async function attachment(file, orderId, visitId) {
    if (!file.size || file.size > 24 * MB) throw Error('Choisir un fichier de 24 Mo ou moins.');
    let name = file.name.replace(/[\\/\u0000-\u001f]/g,'-').slice(0,140);
    let blob = file;
    if (file.type === 'application/pdf') {
      if (file.size > maxFile || !(await file.slice(0,5).text()).startsWith('%PDF-')) {
        throw Error('Choisir un PDF valide de 2 Mo ou moins.');
      }
      if (!/\.pdf$/i.test(name)) name += '.pdf';
    } else {
      if (!['image/png','image/jpeg','image/webp'].includes(file.type)) {
        throw Error('Choisir une image JPEG, PNG ou WebP, ou un PDF.');
      }
      const image = new Image();
      const url = URL.createObjectURL(file);
      try {
        image.src = url;
        await image.decode();
        const ratio = Math.min(1, 1600 / Math.max(image.width,image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1,Math.round(ratio * image.width));
        canvas.height = Math.max(1,Math.round(ratio * image.height));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(image,0,0,canvas.width,canvas.height);
        blob = await new Promise(resolve => canvas.toBlob(resolve,'image/jpeg',.84));
      } catch (_) { throw Error('Photo illisible. Choisir une autre image.'); }
      finally { URL.revokeObjectURL(url); }
      name = (name.replace(/\.[^.]*$/,'') || 'Photo') + '.jpg';
    }
    if (!blob || blob.size > maxFile) throw Error('Le fichier converti dépasse 2 Mo.');
    return {id:uid('pj'),orderId,visitId,name,type:blob.type,data:await readAsURL(blob),
            created:new Date().toISOString(),include:false,size:blob.size};
  }

  function validFile(f) {
    return ['image/jpeg','application/pdf'].includes(f.type) && typeof f.data === 'string' &&
      f.data.startsWith('data:' + f.type + ';base64,') && /^[A-Za-z0-9+/]+={0,2}$/.test(f.data.slice(f.data.indexOf(',')+1));
  }
  O.readFile = attachment;
  O.validFile = validFile;
  function fileRows(rows, editable) {
    return rows.map(f => {
      const image = validFile(f) && f.type === 'image/jpeg';
      const meta = '<span>' + esc(f.name) + '<small>' + attachmentSize(f) + '</small></span>';
      return '<div><div class="rep-file">' +
        (validFile(f) ? '<a download="' + esc(f.name) + '" href="' + esc(f.data) + '">' +
         (image ? '<img alt="Photo" src="' + esc(f.data) + '">' : icon('pdf',40)) + meta + icon('download',24) + '</a>' : meta) +
        (editable && f.type==='image/jpeg' && !O.visit(f.visitId)?.delivery?.receipts.some(r=>r.proof===f.id) ? '<button type="button" class="btn small" data-unfile="' + esc(f.id) + '" aria-label="Retirer ' + esc(f.name) + '">' + icon('delete',30) + '</button>' : '') +
        '</div>' + (editable && f.type==='image/jpeg' ? '<label class="rep-check"><input type="checkbox" data-include="' + esc(f.id) + '"' +
         (f.include?' checked':'') + '>Citer le fichier dans le rapport</label>' :
          '<small>' + (f.type==='application/pdf'?'Document antérieur conservé':f.include?'Cité dans le rapport':'Interne') + '</small>') + '</div>';
    }).join('');
  }

  function taskRow(task, editable) {
    return '<div class="rep-task"><label class="rep-check"><input type="checkbox" data-task="' + esc(task.id) + '"' +
      (task.done?' checked':'') + (editable?'':' disabled') + '><span>' + esc(task.text) + '</span></label>' +
      (editable?'<button type="button" class="btn small" data-untask aria-label="Retirer la tâche">' + icon('close',24) + '</button>':'') +
      '</div>';
  }
  function editor(root, oid, vid) {
    const form = root.querySelector('form');
    const actor = who().id;
    const initial = files(oid,vid).map(f => ({...f}));
    let pending = initial.slice(), loading = false;
    const changed = event => {
      form.dataset.dirty = '1';
      if(!event)form.saveDraft?.();
      root.querySelector('[data-work-state]').textContent = 'Modifications à enregistrer';
      root.querySelector('[data-work-state]').classList.add('rep-danger');
    };
    form.addEventListener('input',changed);
    const tasks = form.querySelector('[data-tasks]');
    const draft = form.elements.newtask;
    function addTask() {
      if (!draft.value.trim()) return false;
      tasks.insertAdjacentHTML('beforeend',taskRow({id:uid('task'), text:draft.value.trim(), done:false},true));
      draft.value = ''; changed(); return true;
    }
    draft.addEventListener('keydown',e => {
      if (e.key === 'Enter') { e.preventDefault(); if (!addTask()) draft.focus(); }
    });
    form.querySelector('[data-addtask]').onclick = () => { if(!addTask()) fail('Inscrire une tâche.'); draft.focus(); };
    tasks.onclick = e => {
      const remove = e.target.closest('[data-untask]');
      if (remove) { remove.closest('.rep-task').remove(); changed(); }
    };
    const rows = form.querySelector('[data-files]');
    function paintFiles() { rows.innerHTML = fileRows(pending,true); }
    form.captureDraft=()=>({pending:pending.map(f=>({...f})),tasks:[...tasks.querySelectorAll('[data-task]')].map(box=>({
      id:box.dataset.task,text:box.nextElementSibling.textContent,done:box.checked
    }))});
    form.restoreDraft=extra=>{
      if(!extra)return;
      if(extra.pending.some(f=>f.orderId!==oid||f.visitId!==vid||!validFile(f)))throw Error('Vérifie les pièces de cette visite.');
      pending=extra.pending;paintFiles();
      tasks.innerHTML=extra.tasks.map(t=>taskRow(t,true)).join('');
      form.dataset.dirty='1';
      root.querySelector('[data-work-state]').textContent='Brouillon repris';
    };
    rows.addEventListener('change',e => {
      const f = pending.find(f => f.id === e.target.dataset.include);
      if (f) f.include = e.target.checked;
    });
    rows.addEventListener('click',async e => {
      const target = e.target.closest('[data-unfile]');
      if (!target || loading) return;
      const f = pending.find(f => f.id === target.dataset.unfile);
      if (f?.type==='image/jpeg' && !O.visit(vid)?.delivery?.receipts.some(r=>r.proof===f.id) && await confirmAsk('Retirer ce fichier de la visite ?',f.name)) {
        pending = pending.filter(item => item.id !== f.id); paintFiles(); changed();
      }
    });
    function busy(on) {
      loading = on;
      form.querySelectorAll('input[type=file], button[type=submit]').forEach(el => {el.disabled = on;});
    }
    for (const input of form.querySelectorAll('[type=file]')) {
      input.onchange = async () => {
        const incoming = [...input.files]; input.value = '';
        if (!incoming.length || loading) return;
        busy(true);
        try {
          const otherFiles = db().attachments.filter(f => f.orderId !== oid || f.visitId !== vid);
          for (const item of incoming) {
            if(!['image/png','image/jpeg','image/webp'].includes(item.type))
              throw Error('Les rapports restent dans Étalonnage. Choisis une photo de l’intervention.');
            const f = await attachment(item,oid,vid);
            if (!form.isConnected) return;
            if (pending.some(old => old.data === f.data)) { fail('Ce fichier est déjà joint à cette visite.'); continue; }
            if (!(O.team?.active && O.sync.separateFiles()) &&
                !O.sync.localFits({...db(),attachments:otherFiles.concat(pending,f)})) {
              throw Error('Limite locale des pièces jointes atteinte. Aucun fichier existant n’a été remplacé.');
            }
            pending.push(f); paintFiles(); changed();
          }
        } catch (error) { fail(error.message); }
        finally { busy(false); }
      };
    }
    form.onsubmit = async e => {
      e.preventDefault();
      if (loading) return;
      const o = O.order(oid), v = visitOf(oid,vid);
      if (!viewable(oid) || actor !== who().id || !canWrite(o,v) || O.signed(oid,vid)) return fail('Cette visite n’est plus modifiable.');
      addTask();
      const fields = Object.fromEntries(['problem','po','equipment','summary','follow','privateNote']
        .map(k => [k,form.elements[k].value.trim()]));
      fields.tasks = [...tasks.querySelectorAll('[data-task]')].map(box => ({
        id:box.dataset.task, text:box.nextElementSibling.textContent, done:box.checked
      }));
      const preview = e.submitter?.value === 'preview';
      busy(true);
      try {
        if(v.work?.deferred?.length)fields.deferred=v.work.deferred;
        v.work = fields;
        db().attachments = db().attachments.filter(f => f.orderId !== oid || f.visitId !== vid).concat(pending);
        await save('Travaux et documents · ' + o.number,{form});
        if (!form.isConnected) return;
        delete form.dataset.dirty;
        toast('Travaux enregistrés.');
        go(preview?'report':'order',{order:oid,visit:vid});
      } catch (error) { fail(error.message); }
      finally { busy(false); }
    };
  }

  route('work','Travaux et documents','note',p => {
    const oid = p.order, vid = p.visit, o = O.order(oid), v = visitOf(oid,vid);
    if (!viewable(oid) || !v) return notFound();
    const w = v.work || {equipment:o.equipment || '',po:o.po || ''}, editable = canWrite(o,v) && !O.signed(oid,vid);
    const ro = editable ? '' : ' readonly';
    const field = (name,label,rows=0,placeholder='') => {
      const val = esc(w[name] || ''), attrs = ' name="' + name + '" placeholder="' + esc(placeholder) + '"' + ro;
      return '<label>' + label + (rows?'<textarea rows="' + rows + '" maxlength="3000"' + attrs + '>' + val +
        '</textarea>':'<input maxlength="120"' + attrs + ' value="' + val + '">') + '</label>';
    };
    const upload = (name,attrs,ic) => '<label class="btn rep-upload">' + icon(ic,28) + name +
      '<input type="file" aria-label="' + name + '" ' + attrs + '></label>';
    O.after(() => {
      const el = document.querySelector('#rep-work');
      if (el && editable) editor(el,oid,vid);
      else if (el) el.querySelector('form').onsubmit = e => e.preventDefault();
    });
    const attached = files(oid,vid);
    return `<div id="rep-work" class="rep-col">
      <div class="split"><div><h2>${esc(O.client(o.clientId)?.name || o.number)}</h2><div class="muted">${esc(o.number)} · ${esc(visitDate(v))}</div></div>
        <span class="badge" data-work-state>${editable ? 'En saisie' : 'Lecture seule'}</span></div>
      ${O.partAction?.(o,v)||''}
      <form class="rep-col"><div class="rep-grid">
        <div class="card rep-col">
          <h3>Rapport au client</h3>
          <div class="rep-fields">${field('equipment','Équipement',0,'P. ex. Balance B-02')}${field('po','Commande (PO)')}</div>
          ${field('problem','Problème signalé',2)}${field('summary','Travaux effectués',5,'Résumé pour le client. Si vide, le travail des feuilles de journée est repris.')}${field('follow','Recommandations et suivi',2)}
        </div>
        <div class="rep-col">
          <div class="card rep-col"><h3>Suivi interne</h3>
            ${v.delivery?.reference?'<div>Commande de livraison · '+esc(v.delivery.reference)+'</div><small>Référence interne. Vérifiez séparément le PO du client.</small>':''}
            <div class="rep-col" data-tasks>${(w.tasks || []).map(t => taskRow(t,editable)).join('')}</div>
            ${editable?'<div class="rep-task"><input aria-label="Nouvelle tâche" name="newtask" maxlength="220" placeholder="Nouvelle tâche"><button type="button" class="btn small" data-addtask aria-label="Ajouter la tâche">'+icon('add',28)+'</button></div>':''}
            ${field('privateNote','Note interne',2,'Pour l’équipe seulement')}
            <small>Les tâches et la note interne sont exclues du rapport.</small>
          </div>
          <div class="card rep-col"><h3>Photos et documents</h3>
            ${editable?'<div class="rep-flex">'+upload('Caméra','accept="image/*" capture="environment"','photo')+upload('Importer','accept="image/jpeg,image/png,image/webp" multiple','folder')+'</div><small>Les photos sont réduites. Seuls les noms cochés figurent sur le rapport.</small>':''}
            <div class="rep-col" data-files>${fileRows(attached,editable)}</div>
          </div>
        </div>
      </div>
      <div class="rep-flex">${editable ?
        '<button type="submit" value="save" class="btn">'+icon('save')+'Enregistrer</button><button type="submit" value="preview" class="btn">'+icon('report')+'Enregistrer et voir le rapport</button>' :
        link('Rapport de service','report',{order:oid,visit:vid},'','report') + link('Retour au bon','order',{order:oid,visit:vid},'','bon')}</div>
      ${editable ? reset() : ''}
      </form></div>`;
  });

  // N’emporter que les données destinées au client. Les notes du bureau, le
  // temps interne et les conditions commerciales restent hors de l’original.
  function snapshot(o, selected) {
    const client = O.effectiveContact(O.client(o.clientId));
    const days = selected.map(v => {
      const w = v.work || {equipment:o.equipment || '',po:o.po || ''}, atVisit = row => row.orderId === o.id && row.visitId === v.id;
      const time = db().hours.filter(row => atVisit(row) && ['work','out','back'].includes(row.kind))
        .map(h => ({id:h.id, person:byUser(h.userId), kind:h.kind, date:h.date, start:h.start, end:h.end,
          pause:h.pauseStart && h.pauseEnd ? h.pauseStart + '–' + h.pauseEnd : '', minutes:h.minutes}))
        .sort((a,b) => (a.date+a.start).localeCompare(b.date+b.start));
      const trips = db().trips.filter(atVisit).map(t => ({
        id:t.id,vehicle:db().vehicles.find(car => car.id === t.vehicleId)?.name || 'Trajet',
        from:t.start,to:t.end,km:t.km,kind:t.kind,estimate:!!t.estimate,minutes:t.minutes * t.userIds.length
      }));
      const items = db().lines.filter(atVisit).map(l => ({
        id:l.id, name:l.name, detail:l.detail, qty:l.qty, unit:l.unit, ugs:l.ugs, ref:l.ref
      }));
      // Les quantités remises viennent des reçus successifs, jamais des quantités chargées.
      const delivered=(v.delivery?.items||[]).map((item,i)=>{
        const qty=v.delivery.receipts.reduce((n,r)=>n+r.delivered[i],0);
        const series=(v.deliverySerials||[]).filter(row=>row.item===i).flatMap(row=>row.values);
        return qty?qty+' × '+item.name+(series.length?' · Nº '+series.join(', '):''):'';
      }).filter(Boolean);
      const count=new Set([...(v.calibrations||[]),...files(o.id,v.id)].filter(a=>a.scaleId)
        .map(a=>a.scaleId.trim().normalize('NFC').toUpperCase())).size;
      const calibration=o.kind==='calibration'?count+' balance'+(count===1?'':'s')+' étalonnée'+(count===1?'':'s')+'.':'';
      const deferred=(w.deferred||[]).map(r=>'Étalonnage reporté · '+r.scaleId+' — '+r.reason);
      const summary=[calibration,O.workSummary(v.id),...deferred,delivered.length?'Livraison · '+delivered.join(', '):''].filter(Boolean).join('\n');
      const docs = files(o.id,v.id).filter(f => f.include && f.type==='image/jpeg').map(f => ({id:f.id,name:f.name}));
      return {
        id:v.id,date:v.date,start:v.start,end:v.end, equipment:w.equipment || '',po:w.po || '',
        ...(o.kind==='calibration'?{calibrationCount:count}:{}),
        problem:w.problem || '',summary,follow:w.follow || '',time,trips,items,docs
      };
    });
    const previouslySigned = reports(o.id).filter(r => r.status === 'signed').map(r => r.number);
    return {order:o.number, title:o.title, client:client.name, address:client.address,
      site:client.site, contact:client.contact, phone:client.phone, days, previouslySigned};
  }

  function totals(days) {
    const time = days.flatMap(d => d.time);
    const trips = days.flatMap(d => d.trips);
    return {
      minutes:sum(time,'minutes'), travel:sum(time.filter(t => t.kind !== 'work'),'minutes'),
      km:sum(trips.filter(t => !t.estimate),'km')
    };
  }
  const label = {work:'Sur place',out:'Aller',back:'Retour'};
  const txt = str => esc(str ?? '');
  const band = (title,right='') => '<div class="rep-band"><strong>' + txt(title) + '</strong><span>' + txt(right) + '</span></div>';
  const bodyLine = (name, value, colored=false) => value ?
    '<div class="rep-body' + (colored?' rep-tint':'') + '">' + (name?'<b>'+txt(name)+'</b> · ':'') + txt(value) + '</div>':'';
  const qty = row => [fmt(row.qty),row.unit].filter(Boolean).join(' ');
  const totalText = t => hrs(t.minutes) + ' · ' + fmt(t.km) + ' km';
  function dayHtml(d) {
    const rows = d.time.map(t => '<tr><td>' + txt(t.person) + '</td><td>' + txt(label[t.kind]) +
      (t.date !== d.date ? ' · '+txt(fmtDate(t.date)):'') + '<br>' + txt(t.start) + '–' + txt(t.end) +
      (t.end < t.start?' (+1 j)':'') + (t.pause?'<br>Pause ' + txt(t.pause):'') + '</td><td>' + hrs(t.minutes) + '</td></tr>').join('');
    return band(fmtDate(d.date),'RDV ' + d.start + ' – ' + d.end) +
      bodyLine('Équipement', d.equipment) + bodyLine('Commande', d.po) + bodyLine('Demande',d.problem) +
      bodyLine('Travaux',d.summary || 'À compléter') + bodyLine('Suivi',d.follow,true) +
      (rows?'<table><thead><tr><th>Technicien</th><th>Intervention</th><th>Durée</th></tr></thead><tbody>' +
        rows + '</tbody></table>':bodyLine('Heures','À confirmer')) +
      d.trips.map(t => t.estimate ?
        bodyLine('Retour estimé',t.vehicle + ' · ' + hrs(t.minutes) + ' et ' + fmt(t.km) + ' km exclus du cumul',true) :
        bodyLine(label[t.kind],t.vehicle + ' · ' + t.from + '–' + t.to + ' · ' + fmt(t.km) + ' km')).join('') +
      d.items.map(row => bodyLine(qty(row),[row.name,row.detail,row.ugs].filter(Boolean).join(' · '))).join('') +
      (d.docs.length ? bodyLine('Documents associés',d.docs.length>3 ? d.docs.length+' photos associées à cette visite' : d.docs.map(f => f.name).join(', ')):'') +
      '<div class="rep-totals">Visite · ' + totalText(totals([d])) + '</div>';
  }
  function signBlock(title, name, png, at) {
    const valid = typeof png === 'string' && /^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/.test(png);
    return '<div class="rep-sig"><div class="rep-sig-title">' + title + '</div><div class="rep-sig-body">' + txt(name) +
      (valid?'<img alt="Signature" src="' + esc(png) + '"><div class="rep-stamp">' + txt(dateTime(at)) + '</div>':'') +
      '</div></div>';
  }
  function countText(days) {
    if (!days.length || !days.every(d=>Number.isInteger(d.calibrationCount) && d.calibrationCount>=0)) return '';
    const n=sum(days,'calibrationCount');
    return n+' balance'+(n===1?'':'s')+' étalonnée'+(n===1?'':'s')+' sur '+days.length+
      (days.length===1?' visite.':' visites.');
  }
  function documentHtml(s,r) {
    const t = totals(s.days);
    return '<article class="rep-doc"><div class="rep-brand"><img src="./assets/report-brand-v2864/logo.svg" alt="Balance Centre-du-Québec"><div>' +
      '<strong>Rapport de service</strong><span>' + txt(r?.number || 'Brouillon') + ' · ' + txt(s.order) + '</span></div></div>' +
      band(s.client,r ? stateName[r.status] : 'Aperçu') +
      bodyLine('',[s.site,s.address].filter(Boolean).join(' · ')) + bodyLine('',[s.contact,s.phone].filter(Boolean).join(' · ')) +
      bodyLine('Intervention',s.title) +
      (s.previouslySigned.length?bodyLine('Déjà signé',s.previouslySigned.join(', ') + ' · hors cumul'):'') +
      (countText(s.days)?bodyLine('Bilan',countText(s.days)):'') +
      s.days.map(dayHtml).join('') +
      band('Cumul confirmé',s.days.length + (s.days.length > 1 ? ' visites' : ' visite')) +
      '<div class="rep-totals">' + totalText(t) + ' · dont ' + hrs(t.travel) + ' de route</div>' +
      (r ? bodyLine('Commentaire du client',r.comment) + bodyLine('Suivi demandé',r.reason) +
        '<div class="rep-sigs">' + signBlock('Technicien',r.tech,r.techSig,r.techAt) +
          signBlock('Client',r.status === 'signed' ? r.name : stateName[r.status],r.clientSig,r.clientAt) +
        '</div>' : '') +
      '<div class="rep-contact">Balance Centre-du-Québec · 2365, rue Canadien, Drummondville, QC J2C 7W1 · (819) 857-0555</div></article>';
  }

  // Les retours confirmés après la signature complètent le dossier sans
  // changer les heures du document présenté au client.
  function supplement(r) {
    const ids = r.snapshot.days.flatMap(d => d.time.map(t => t.id));
    const tripIds = r.snapshot.days.flatMap(d => d.trips.filter(t => !t.estimate).map(t => t.id));
    const match = t => t.orderId === r.orderId && r.visitIds.includes(t.visitId) && t.kind === 'back';
    const time = db().hours.filter(t => match(t) && !ids.includes(t.id));
    const trips = db().trips.filter(t => match(t) && !t.estimate && !tripIds.includes(t.id));
    if (!time.length && !trips.length) return '';
    const extra = totals([{time,trips}]), base = totals(r.snapshot.days);
    return '<aside class="card rep-col"><h3>Complément après signature</h3><strong class="rep-confirm">+ ' +
      totalText(extra) + '</strong>' + time.map(t => '<div>' + txt(fmtDate(t.date)) + ' · ' + txt(byUser(t.userId)) +
        ' · ' + txt(t.start) + '–' + txt(t.end) + '</div>').join('') +
      '<div>Cumul avec retour · ' + totalText({minutes:base.minutes+extra.minutes,km:base.km+extra.km}) +
      '</div><small>L’original imprimé conserve les heures et kilomètres confirmés lors de la signature.</small></aside>';
  }


  // Export lettre autonome. Seules les données de l’aperçu passent dans le
  // document. Texte WinAnsi encodé en hexadécimal, images JPEG réencodées.
  const printData = new WeakMap();
  async function letterPdf(preview,s,r,bill,remote=false) {
    const navy = '0.01 0.09 0.17',blue = '0 0.34 0.72',ink = '0.025 0.13 0.25',pale = '0.91 0.95 1',white = '1 1 1';
    const objs = [null,'<< /Type /Catalog /Pages 2 0 R >>',null];
    const put = obj => objs.push(obj) - 1;
    for (const face of ['Helvetica','Helvetica-Bold']) {
      put('<< /Type /Font /Subtype /Type1 /BaseFont /'+face+' /Encoding /WinAnsiEncoding >>');
    }
    const screen = document.createElement('canvas').getContext('2d');
    function jpg(c) {
      const image = atob(c.toDataURL('image/jpeg',.93).split(',')[1]);
      return put('<< /Type /XObject /Subtype /Image /Width '+c.width+' /Height '+c.height+
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+image.length+' >>\nstream\n'+image+'\nendstream');
    }
    async function picture(el,w,h,bg) {
      if (!el) return null;
      await el.decode();
      const c = document.createElement('canvas'); c.width = 3*w; c.height = 3*h;
      const ctx = c.getContext('2d'); ctx.fillStyle = bg; ctx.fillRect(0,0,c.width,c.height);
      const scale = Math.min(c.width/el.naturalWidth,c.height/el.naturalHeight);
      const width = el.naturalWidth * scale, height = el.naturalHeight * scale;
      ctx.drawImage(el,(c.width-width)/2,(c.height-height)/2,width,height);
      return jpg(c);
    }
    // Décor commun aux pages de service, extrait par scripts/cdq_service_brand.py.
    // Conserver la photographie, le profil ICC et tous les tracés à leur résolution d’origine.
    const profileData = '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';
    const wavesData = '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAIBAQIBAQICAgICAgICAwUDAwMDAwYEBAMFBwYHBwcGBwcICQsJCAgKCAcHCg0KCgsMDAwMBwkODw0MDgsMDAz/2wBDAQICAgMDAwYDAwYMCAcIDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAz/wgARCALUCHwDAREAAhEBAxEB/8QAGgABAQEBAQEBAAAAAAAAAAAAAAECAwQFCP/EABoBAQEBAQEBAQAAAAAAAAAAAAABAgMEBQb/2gAMAwEAAhADEAAAAfxH+g+OAAAAAAAAAAAAAAAAAAAAAACFBCkKAAACFAAAAAAAAAAABCgAAAAAgBQJFpAUKQAAkCigCFoAIAAAAAQoAAAAAAQoAAAAhSEKUAAAAAICgCCLYUhYQ0AhQAAABCFKAAAAAAAAAAhSFJFQoUAAAAAAAAAAAAAghLQLJVAAAAAAAAAAAAAAAABCgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAZBoAAAAAAAAAAAAAAAAAAAAAAMmgAQAoAAAAAAAABCApQAAAAAQhSgAAAAAAAAAAAAhQAAAAAAAAACFAAAAgCSrLQAAAEKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAoAAAAAAAAABCgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAixBYtAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQFAAAAAAAAAIUEKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACFAAAAMqQItUAAAEKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQoAAAAAAAIUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEKZNAAAAAAAAAAhQAAAAAAAAAAAAAAAAAAAAAAAAADIUVBQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABCLYi2S6gAhAaAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIUAAAAAAAEAKAAAAAAAAAAQoAAAAAAAAAAAAAAAAAAAAAAAAIULJIti6gEIAAUoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIUAAAAAAAAAAAAAAAAAAAAAhQAAAAAAAAAAAAAAAAAAAAAAAACFIsQClBCAAFKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQoAAAAAAAAAAAAAAAAAAAAAAAAAABCgAAAAAAAAhABKXVyBCgAAAAAAAAAAAAAAAAAAAAhQAAAAAAAAAAAAAAAAAAAAAAAACFAAAAAAAAIUAAEKAAAQoAAAABCgAAEKAAAAAAAAACAFAAIUAAAAAAhQAAAAAAAAAAAAAAAAAAAAAAAAQgKUAAAAgKAAADJSKl1cgAAAAAAAAAAAAAAAAAAAACFIUhQAQoAAAIUgABQCAoAIUAAAhQAAAQoIAUAAAAAAAAAEBQACFAAAAAAAAIUEKQoAAAAIUAAEBAClAIUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAhQAAQgBoAAAAAAAAAQM2pdXIAAAAAAAAAAAAAAAAAAAAAgKQoAABCgAAAgBQAAAAAQoAAIUAAEAKCApCgAAAAAEKAAAAAAQoAAAAAAIUAAAAhQAAAAAAQgAKCgAAAAAAAEKAAAAAAAAQoBCgAhSFAAAAAAAAAAAABCgAAAAAAAARCW1KAAAAAAAAAAAAAAACFABCgAAAAAAEKAAAAAAAAAACFICgAAhQCFBACgAAAAAAAAAgKAAAAAACFAAAAAAIUAAAAEKAAAAFIMgAoKAQoAAAAAAAAAAAAAAAAIUhQQoAAAAAAAAAAAAAAAAAAAAAAAEDN1ZLYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABCggAKAQoAAAABCgAAAAAAAAAAAAAAAAAEKAAAAAAAAAAAAAAAAAAAADKpdXIAoIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACkAAIUAAAAAAAAAAAAAAAAAAAAhQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADMq3TIApTIAAAAAAAAAABAUAAAAAAAAAAAAAAAAAAAEBQAAAAAAAAAAAAAAAAAAAAAAUpkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAyqXVyABSAAAAAAAAAAAyAUoAAAAAAAAAAAIUAAAAAAEKACFAAAAAAAAAAAAAAAAAAAAAKQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWMUa1MqAAAAAAAAAAAAAhAUoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABCgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEKAAAAAAAAAAQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAMhaVAAAAAAAAAAAAAAICgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEKAAAAAAAAAAAAAAAAAAAACFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMxVtgAAAAAAAAAAAAAAAAAAAAAAgKAAAAAAAAAAAAAAAAAAAAAAAAAQoAAAAAAAAAAABCgAAAAAAAAAAAAyCgAoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAJCpLYuoAAAAAAAAAAAAAAAAAAAAAAMg0AAAAAAAAAAAAAAQoAAAAAAAAAIUAAAAAAAAAAAAAAhQAAAAAAAACApCAGiENAAAAEKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAASFUAAAAAAAAAAAAAAAAAAAAAAAyClAAAAAAAAABACgEKQFAAAAAAAAICgAAAAAAAAAAgBQAAAAAQoAAAAAAIQAAApQAAQFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABCFKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADIKUAAAAAAAAAhAUoABAUAAAAAAAAAEKAAAAAAAAACFBAUAAAAAAAAAAAAhAAAClAAAAAAAAAAAIUAAAAAAAAAAAAAAAAAAAAAAAAAAAAEIUoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABCgAAAEBQAAAAAAAAQhSgEKQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIQpAAAaAAAIUAAAAEKAAAAAAAAACFAAABkpQAAAAAAAAAAAAAAACFAAAAAAAAAAAAAIUAAAAAAAAAAAAAAAAAAAGTQAAAAMlKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAoAAABAQFBAAaAAAAAAAAAAAAAAAAAAAAAAABCgAAAAAAAAAAAAAAAAAEKAAAAAAAAAAAWM1QAAAAAAAAAAAAAAAAAAAAAAAAAAAQoAAAAAAAAAAAAAAAAAAAAAAAAIUAAAAAAAAAAAAAAAAAAAAAgBQQgKUAAAAAAAAAAAAAAAAAAAAAhQAAAQAFAAAAAAAAAAAAAABAUAAAAAAAAAAkqwUAAAAAAAAAAAAAAAAAAAAAAAAAAhAUoAAAAAAAAAAAAAAAAAAAAAIUAAEKAAAAAAAAAAAAAAAAAAAAAAAQgKUAAAhSFAAAAAAAAAAAAAAAAAAAABkAFKAAAAAAAAAAAAAAAAAAAAAAAAASWLZGpQAAAAAACFAAAAAAAAAAAIAUi1ICGgACEBoAAAAAAAAAAAAAAAAAhClAABCgAAAAAAAAAAAAAAAAAAAAAAhQAAAQgBSgAAAAAAAAAAAAAAAAAAAAAAAAhCFBSgAAAAAAyCgFABCFKAAAAAAAAAAAABCoUAAAAAAAAAAAAAAAAAAAhAaIQAFKACEKCgAAAAAAAAAAAAAAAAgKAAACFAAAAAAAAAIUAAAAAgBQAAAACFAAABCApQAACFAAAAAAAAAAAAAAAAAAAAAIQoBQAAAACFAIQAoKAQhSgAAAAAAAAAAAAFIAAAAAAAAAAAAAAAAAAAAZAKsQAaAAIQoKAAAAAAAAAAAAAAAAAAAAACAFABCgAAAAAAEKAAACEBoAAAAEAIAUoBCA0AAAAQFAAAAAAAAAICgAAAAAAAAAEKAAAAAADIKUGQDQABCApQAAAAAAQoAAAABSAAAAAAAAAAAAAAAAAhQAAQgAAKUAAhCgoAAAAAAAAAAAAAAAAAAAAICAA0QpAAAUAAAAAAAAEKQhoAAAEBAAAClBCFKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQgKUAAhAUoAAAAAAAAAAABSAAAAAAAAAAAAAAAAAAAAEIAACrUAAEAKAAAAAAAAAAAAAAAAAAAACAgABQQAApQAAAAAAAAAAAAAAAQgAKUAhAClAAABAQpQAAAAAAACAoAAAAAAAAAAAAAAAAAAABCApQACEAKAUAAAAAAAAAAAAAAAAAAAAAAAEKAAAAAAAQgAAKUAAEBQAAAAAAAAAAQApCgEKACFIUAEABAAAACkBohQAAQAFAAAAAAIUAAEIAClABCAGgQoBAQA0AAAAAAQpCmQUoAAAAAAAIUAAAAAAgKQoAAIUgKQoAIQAAFBQAAAAAAAAISrZc0AAAAAhQAAAAAAAAAAAAAQgAKUAAhQCAoAAAAAAAAABCgAhQACFAAIUAgBSEAAKUEAKAAAAAAAAACFAAABAUhAClIUEIAUoABAACgAAAAhClIQApSFIUEKAACAoAAIUhSFAAIQpQAAAQoABCAAAAApQAAAQoAAAIoktZVQAAQFIUAAAAAAAAAAAAAAAhAUoBCgAAAAAAAAAgICgpAACgEKAQpCgAAAhQQAgAKUAAAAAgKAAAAAQpCgAAEABAUoIUhSEBoAAEAAKAAACFIQAAFWpCFBQAAAAAAAAQAAFAMgpQAACFBCkKCEBSAAAGgAAAFIAABFikRRZQAAACAoAAAAAAAIUAAAgBQADJSgAhQAAAAAAAADIABSgEAKAAQpCkKAAAAQpACAApQAAAAAQoAAAAICgAAAAAgBClIUEAIaBCgAEABQAAAQEAAAAAAKUAAAAEKAAQoIUAAAAAAAAgABQAAQgABSgAAAAAEICtEkWwCgAAEIAClAAAAAAAAAAIQFKAAAACFAAAAAAAAAMgAFKQEKUAAhQAAAAAAAAACEBoAAAAAAAAAAAAAAAAAAAhAaAAAIUAAAhQAAAAQoBCAAAAAApQAAAAQFAAAAAAAAAAAAMgApQAAQgABSgAAAAAGQpaRBZJRdBAABCAApQAAAAAAAAAAQEKUAAAAAAAgKAAAAQoBFIIUoIAUAAEKAAAAAAAAAAQoAAAAAAAAAAAAAAAAAIUhAAUoAAAAAAICgAAAAAAGQAAAClAAAAABkGgAAAAAAAAAAQFIACgEKCEAABSgAAAAAAEhaIgAq1AABCAFKAAAAAAAAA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AAAAAAAAAhAaAAAAAAAAAAAAAAAAABohAADRkAAAAAAAAAAAAAAAAAAAhQAAAAAAAAAAAAAAAAAAAAQoAAAAAAAICgAUgAAAAAAAAAAAAAAAAAAAAAAAAAACQqkKAAAAAAAAAAAAAAAAAAAAQoAAAABCgAAgBQAAAAAAAAAAAAAAAAACkAAKQAAAAAAAAAAAAAAAAAAAAAAAAEKAAAAAAAAAAAAAAAAAAAAAAADIKUCkBoyAAAAAAAAAAEKAAAAAAAAAAAAAADK1KAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACEBSgAAAAAAAAAApAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQoAAAAAAAAAAAAAAAAAAAAAAAAAAAABCLZLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAyAUoAAAAAAAAAAKQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFIAAAAAAAAAAAAAAAAAAQgNAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEIUoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABCA0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACgAgAAAIUAAAAAAAAAApAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQgjVAAAAAAAAAAAAAAAAAAAAAAAAAAACFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANAEIAAAQhoAAAAAAAAAApAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAARYg0AAAAACAoAAAAAAAAAAAAAABAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAhQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAoiI1QAAAAAEKAAAAAAAAAAAAACFIQFKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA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AAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAAAAggBIAAAkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAEAAAAAAAAAABAAAAAAAAAAAAAAAAEAAAAAAAAAgAWAEAAIIAAAAAAAAAABAAAAAAgAAAIAAAAAAAABABIAAAAAAAAAgAAAAAAAAgAAEAAAEAABAAEAAAEAAAAAAAAAAgAAAgAAQQIAgAAAAAAAAAAAAAAAAAAAAAAAAEQAAAAIkAAAAsOIAAAAIAAAAAAAAAABAAIAAgggAMAABAggkgIkAIgAAAoAAAEAggACCAAAIAAEgIAgAAABAABBgFEAAAAAhBANChAAoAAAAAAAAAAAAAAAAAAAAAAAAAAJIAgAIEAgAAAAAAAAASOIAABBBAAAAAAAAAAAAAIAAkEAIIFAAAAkgAIABIEAIAgAAEkAkEAACCABEAAQLAIEAAIDAAAoAAAAgABAAAAEAAEAIAAAABAEAAAAAAAAFAEAAggAAAABAAAAAAAEAAABAAAAAftAAAAIAAAAAIAAAABgAEAAAAAAAEJAAAAAAAAABokAAAgAgEkAAAAAAQAAAkAaBBAAAgACCABBgAAAAEAAAAIAAAkAEAAAAAIBAAAAAAAABAggEAAAAAAAAIAAAAAAAAAAAAAAAbDAAAAAIAAAAAAAAAABIAAAAAAAABAAAAAAIAAAAAAAAAAAAAAAIAAAAAAAAAAAAAAAAAIAAAACAAAAAAAAAAEAgEAEAAAAAEAAAAAAAAAAAAIAAAAAEAAAAAAAAAAAAAAAAAAAAAuIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAEBAAgAAAAAAAAAAAAAAAAAQAAgAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAA8IAgAAAAAAAAAAAEgAAAAAAAAAAABAAAAAAAEgAAAAAAAAAAAAAAAAAAAAAAEEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGIAAAAAAAAAAAAAgAAAAAAAAAAAAAgAAAAAAEAAgAAAAAAAAAAAAAAAAAAAAECAAAAAAAAAAAAAAAAAAAAAAIAAAAAAAAAABAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAACIYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIgAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAABAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAdAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAANAAAAAAAAAACAEAAAAAAAAAAAAAgEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA91AAAAAAAAAAAAAAAAAAAAIAAkAAAAAAAAAAAAAAEAAAAAAAAAAgAAAAAAAAAAEAAAgAAAAAAAEAlEAggAAAAEAAAAAAAAAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGpIAAAAAAAAAAAAAAAAAAAAAAAgAAAAAAAAAAEAEEgAAAAAAAAtAAAAAAAAAAAkgAAAAAEAAIAAAAgAAAgAAEgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAggAAAAAAAAAgAAAEgAAAAAAAAAEAAAAAAAAAAgEgAAAAAAAABIAAgAAAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAABAAAFAAAAEgAAAAAAAAEkAEEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAgAAAAAAAgAAAAEAAAAAQAAAAgAAAEgAAAAAAAAAAAAAAAAgAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAEAAAAAkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAAAAAkAAAgEgkgAAAAAAAAAAAAAAAACAAAAAAAAEAAAAAAAAAAAAAAAAAAEAAAAAAAAAAACgAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAIAAgAAAAAABAAAAAAAAAAAAAAgAAAgAAAAAAAAAAAAAAAAAAAAAgAAAEkAAAAAAAAAAAAAAAAoAAAAAAAAAB0oAAAAAAAAAAAAAAAAAAAAAAAAAAigAAAAAAAAAAAAAAAAAAAAAAgAAEAAAAAAQIAAAAAAAAAAAAAAAEAgAAAgoAAAAAAAAABAAAAAAAAAAECAAAAAAAAAAAAAAAAAAAAAAAAAADWoAAABAAAAAAAAAAAAAAAgghggAAgwAAAAAAAAAAIAAAAAAEgAAEAAAAAAAAAAAAAAAAAAAAAAAgAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAgQAAAAAAAkAgAAEAAAAAAAAAAAAAUoAAAAAAAAAAAAAAAABAAopIAEAAAFAAAAAAAAAAAAAAAAAEAAAAgAAAAAAAAAgAAAAAggAAAAAgAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAEgAAAAAAAAAkAAEAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAEFJAgAAgkAAAAAAAAAAAAAAAAAAAAAAgAIEAAAAAAAEAAAAggAAAAEAAEAAEAAAAEgAAAAAAAAAlAAAAAAAAAAEAAAAAAAggEABAEEgAAAAAAEAAAAAEAAAAAAAAAAAAAAAAAgAAEAAAAAAkAAAAAAAAAAAAAAAAAAAAAAsgEEAgAgAAAAAAAAEEgAAAEgAAEgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAAAAAAAAgAAgEAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAFAAAAAAEkAAAAAAAAAAAAAAAAAAAAAgAAgAAAAAAAABAAAAAAAAAAAAAAAgAAAAAEAgAAAAAAAAkAAAAAAAAAAAAAAAAAAAAEAgAAgAEgAAAAABAAAANAAAAABAAAAAAEAAAIAAAEABEJAAEgABAAAAIAAAFkEAFAAgoAEskAACAEggAAMtgIIAAAAgBEMIAgAAAAEAEkEAAAAAAFEEkBAIAAAAAhABABAAkEAAAgkEIAAAAAgAAAIJAAADaoAAAAAgAAAAAAAAAIAAAEgEgAAgJkAAAAAAAAABFAAgAAgAAgAkhkAAAEkAAAAAIAJAAgAAAFggEggEAEAAEkkAAAAAkgsBgggEIAAsAAAhggIAAAAAAEAAEkAAAAAAAANIAAAp3gAAEggAAAAAAAAAAIABAAkCAEAAIJIIAAABgkkEkkAEAEEAAAAhFsQZgAAAAAkJAAIAFEAAAEkkEAgoAAAAEkkBAAAggEoAFggAAAAAAAAEkkoA0gAAAgEEAEAgIAAAABCAAIEkUgAAAAAAAAAIAAAgAAAAgAAlAAgAAAAAAAAApAEAEkAAEEEAAAAEEgEgAAAAAAEIAAAAkAAAAAAkAggEkgEAAEkgAAAEgQAAhDEgAAAAEAAEAgAAAAAAAAgAgAABAAMAAAAAAChA9EAAAEAkgAAAAAAAAAAgEAAAAAgAAAAAAAAAoAAEEgAAgAAAAAAAAAAggAAAAAAAAAAAAAAAAAAAAgAAAgAAAgAAAAEAEAAAAAEgAAAAAgAAAAAAAAAAAAgAgAAEAAAAAAAAAFgFGBAAAAAAAAAAAAAAAAAEEgAAAAAAAkAAAAFIIIgAkgAAEAAAAAAAAAAEAAAAAAAAAAAAAAAAAAgkAEAAAAAAAkAAAAAAAEAAAAgAAAAAAgAAAAAAAAAAEggEAEAkAAkAAAAAAAPpMBIAAAAEAAAAAAAAAAAAEAAAAAAAEEAAAAEIAAEAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAAAgAAAEAAggAAEEAAAgAAAgAgAAAEAAAAAAAAAAAAgABAAAFoEAAAAAANABu1hNAAEkgAAAAAAAAAABAAAAAAAAgAAABIAAAAAEAABAAAAAAAAAoAAAgAAEkAAAAAAAAAAEgEEggQEAAAAEgEkgAAEAAAAAAAAEEAAgAEAgAAAAAAAAAAAAkAAAAEkAAAAElIENt0IFAAAAAAAAAAAAAAAAAAAAAAkAgAAAEkAAAAAkgAIAAEAAAAAAAAkgAAAEAAAAAAAAAAAAgAGA0EgoAAEgEAgkgAAEAAgAgAAAAAEAAAkAAkgAAgAAAEEkAAFsAAEgAAAgQAAAAtZgEAAAAAAAAAAAAAAAAAAAANAAAAAAAAAAAAgEEAAAAgAAAAAAAAgAkEEAkEAAAAAAAAAAAAgUBAAAAAgAAAAkEEEgEAEEEAAAAABgAEEgAgAAAAAAAAEAIAFIAAAEAAAEAAAAEHjAAAAAAAAAAAAAAAAAAAAAAgAAgAAAAAAAAEgEEAAAAAAAAAAAMAgkAAggAAAgAAAAAAAEAAAkgAAAAEEAAAEkkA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ABAAAAAAAAAAAMAAAAbsAAQAgAEAABgAAABgMAAAAEAAAAAAAQCAAABAAAJoABgAAAABCQAASQAAAAEACAAAAAAQAAAEAAABAAgBAAAEAAACSACQABBgAAAAAAAAAAJAAAAAAAAABgAIAAAQAAABAMAAABGAAAQABgAAAAAAAAABAAAAAAAAAAEgAACAAAAAAAAAAAAAAAAACCQAQQAAAAAAMEAAAAACIAABqAAAAAAACQAAUAAAgAQAAEQBAAAAAAEQAEAAAAAABgAABkAAAAAAAAAIBpAAADwwAAAMAAEEAAAAAAAJsAAAUAAAAAwgACiAAAAAAAAAAIAAAAAAAaAAQAAAAAAJFBgAAAAAAAAAAAAIAAwAAAMAMAAAAAAAAAFhAAAEAADCAFEgAAAAAAAAMgQAAAAAAAAAMAAAACUAAAAAAAAAAAAAAAABgAAAAAAAAAAAAAAASQAAAAAAAAAAAQAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAAAAAQAABgAAAAAAQAAAAAAAAAAAAAAAAAAWMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAQAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAAAAgAAAAAAAAAAAAAAAAAACAAAAAAAAAAAABAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACQAAAAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAAACASQAFgAAAAAAAAAAACQAAAAAAAAAAAAAAAAAAABgAAAAAAAAAAAAAAAAAAAAAAAAAEsAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAACAAAANASAAAAAAAABgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUggAAAAAQAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAACSAAAAAAAAAAAAABAAAAAAAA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';
    const letterheadData = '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';
    function resource(spec,data) {
      const bytes = atob(data);
      return put('<< '+spec+' /Length '+bytes.length+' >>\nstream\n'+bytes+'\nendstream');
    }
    const profile = resource('/N 3 /Alternate /DeviceRGB /Filter /FlateDecode',profileData);
    const waves = resource('/Type /XObject /Subtype /Image /Width 2172 /Height 724 /Filter /DCTDecode '+
      '/BitsPerComponent 8 /ColorSpace [/ICCBased '+profile+' 0 R]',wavesData);
    const paper = resource('/Type /XObject /Subtype /Form /BBox [0 0 612 792] /Filter /FlateDecode '+
      '/Resources << /XObject << /fzImg2 '+waves+' 0 R >> /ExtGState << /Waves05B << /Type /ExtGState /ca .98 >> >> >>',letterheadData);
    // Le bouton du bon n'a pas d'aperçu. Relire la signature du rapport figé.
    let savedTech;
    if(remote){
      if(!mayRequest(r)||s!==r.snapshot||bill)throw Error('Rapport indisponible pour la signature à distance.');
      savedTech=document.createElement('img');savedTech.src=r.techSig;
    }
    const tech = !bill && await picture(savedTech||preview.querySelector('.rep-sig:first-child img'),200,53,'#fff');
    const client = !bill && !remote && await picture(preview.querySelector('.rep-sig:last-child img'),200,53,'#fff');
    if (r && (!tech || (r.status==='signed' && !client))) throw Error('Vérifier les signatures avant de produire le PDF.');
    const pages = [];
    let ops,used,y;
    function rect(x,top,w,h,color) {
      ops.push(color+' rg '+x+' '+(792-top-h)+' '+w+' '+h+' re f');
    }
    function image(id,x,top,w,h) {
      used.add(id);
      ops.push('q '+w+' 0 0 '+h+' '+x+' '+(792-top-h)+' cm /I'+id+' Do Q');
    }
    const font = (size,bold) => (bold?'bold ':'') + size + 'px Arial,sans-serif';
    const narrow = s => String(s).normalize('NFC').replace(/[\t\u00a0\u202f]/g,' ').replaceAll('\r','');
    const chars = '€_‚ƒ„…†‡ˆ‰Š‹Œ_Ž__‘’“”•–—˜™š›œ_žŸ';
    function write(x,top,value,size=10,bold=false,tone=ink) {
      const text = narrow(value);
      if (!text) return;
      const codes = Array.from(text, c => c.charCodeAt(0) > 255 ? (chars.includes(c) ? 128 + chars.indexOf(c) : -1) : c.charCodeAt(0));
      if (codes.includes(-1)) {
        // Conserver les noms dans les alphabets absents de WinAnsi.
        const c = document.createElement('canvas');
        screen.font=font(size,bold);
        const w=Math.min(588-x, Math.ceil(screen.measureText(text).width)+3), h=size+5;
        c.width=w*3; c.height=h*3;
        const t=c.getContext('2d'); t.scale(3,3); t.font=screen.font;
        t.fillStyle=tone===white?'#02172c':'#fff'; t.fillRect(0,0,w,h);
        t.fillStyle=tone===white?'#fff':'#03182e'; t.fillText(text,0,size+1,w);
        image(jpg(c),x,top-size-1,w,h);
        return;
      }
      const hex = codes.map(n=>n.toString(16).padStart(2,'0')).join('');
      ops.push('BT /F'+(bold?2:1)+' '+size+' Tf '+tone+' rg '+x+' '+(792-top)+' Td <'+hex+'> Tj ET');
    }
    function wrap(value,width,size=10,bold=false) {
      screen.font=font(size,bold);
      const fit = s => screen.measureText(s).width <= width*.97;
      const rows=[];
      for(const para of narrow(value).split('\n')) {
        let line='';
        for(const word of para.trim().split(/\s+/)) {
          const joined=(line ? line+' ' : '')+word;
          if (fit(joined)) { line=joined; continue; }
          if (line) rows.push(line);
          line='';
          for(const ch of word) {
            if (!fit(line+ch)) { rows.push(line); line=''; }
            line+=ch;
          }
        }
        rows.push(line);
      }
      return rows;
    }
    function newPage() {
      ops=[]; used=new Set(); pages.push({ops,used});
      used.add(paper); ops.push('q /I'+paper+' Do Q');
      write(212,47,'RAPPORT DE SERVICE',16,true,white);
      rect(24,96,564,24,pale); rect(24,96,3,24,blue);
      write(35,112,'Bon de travail  ·  '+s.order,10,true);
      write(335,112,r?.number || 'Brouillon',10,true,blue);
      y=130;
    }
    const room = h => { if(y+h>749) newPage(); };
    function title(name,right='') {
      room(50); rect(24,y,564,20,navy); rect(24,y,5,20,blue);
      write(36,y+14,name,10,true,white); write(438,y+14,right,9,true,white); y+=24;
    }
    function line(label,value,bold=false) {
      if (!value) return;
      const lines=wrap(value, label?425:548,10,bold);
      room(Math.min(40,lines.length*14));
      lines.forEach((text,i) => {
        room(14);
        if(!i&&label) write(31,y+10,label,10,true,blue);
        write(label?151:31,y+10,text,10,bold);
        y+=14;
      });
      y+=3;
    }
    function total(label,value) {
      room(27); rect(24,y,564,20,pale); write(31,y+14,label,10,true);
      write(250,y+14,value,10,true,blue); y+=27;
    }
    // La facture utilise les objets graphiques du papier à en-tête de service.
    // Les montants proviennent exclusivement de la tranche enregistrée.
    function invoicePages({i,b,preview}){
      const tint='0.96 0.975 0.99',grey='0.24 0.36 0.46',border='0.8 0.86 0.93',accent='0 0.39 0.87'
      const red='0.68 0.04 0.15'
      const display=(n,fraction=0)=>new Intl.NumberFormat('fr-CA',{
        minimumFractionDigits:fraction,maximumFractionDigits:3
      }).format(n)
      const cash=n=>display(n/100,2)+' $'
      const date=(s,full=false)=>new Intl.DateTimeFormat('fr-CA',{timeZone:'UTC',day:'numeric',month:full?'long':'short',year:'numeric'}).format(new Date(s+'T12:00:00Z'))
      const width=(v,size,bold)=>{screen.font=font(size,bold);return screen.measureText(narrow(v)).width}
      function fit(x,top,text,w,size,bold,color=ink,right=false){
        const cw=width(text,size,bold)
        size=Math.min(size,size*w/Math.max(1,cw*1.035))
        if(size<6.8)throw Error('Libellé trop long pour le champ de la facture. Vérifie le numéro et les montants.')
        write(right?x-width(text,size,bold):x,top,text,size,bold,color)
      }
      function start(){
        ops=[];used=new Set([paper]);pages.push({ops,used})
        ops.push('q /I'+paper+' Do Q')
        write(preview?208:263,47,preview?'APERÇU DE FACTURE':'FACTURE',preview?14:16,true,white)
        rect(24,96,564,43,pale);rect(24,96,3,43,accent)
        const fields=[['Nº DE FACTURE',b.number,36,160],['DATE DE FACTURATION',date(b.date,true),209,149],['ÉCHÉANCE',date(b.dueDate,true),377,195]]
        for(const [k,v,x,w] of fields){
          if(x>36)rect(x-11,104,0.65,27,border)
          write(x,111,k,8,true,grey);fit(x,127,v,w,11,true)
        }
        y=150
      }
      const band=(n,text,hint='')=>{
        rect(24,y,564,19,navy);rect(24,y,28,19,accent)
        write(33,y+13,n,10,true,white);write(62,y+13,text,9,true,white)
        fit(578,y+13,hint,315,8.8,false,white,true);y+=19
      }
      const table=()=>{
        band('2','DÉTAIL DE LA FACTURE',i.partial?'Facturation partielle':'Bon '+b.job)
        rect(24,y,564,22,pale)
        for(const [right,value] of [[376,'QUANTITÉ'],[476,'PRIX UNITAIRE'],[578,'MONTANT']])
          fit(right,y+15,value,97,8.4,true,grey,true)
        write(33,y+15,'DESCRIPTION',8.4,true,grey);y+=22
      }
      const dates=b.dates, first=dates[0][0],last=dates.at(-1)[0]
      start()
      band('1','FACTURÉ À',first===last?date(first,true):date(first)+' – '+date(last))
      const left=[...wrap(b.customer,252,11,true).map(t=>[t,11,true]),...wrap(b.address,252,10).map(t=>[t,10,false])]
      const right=[['Références du client',11,true],...wrap('Bon de travail   '+b.job,250).map(t=>[t,10,false]),
        ...(b.po?wrap('Commande   '+b.po,250).map(t=>[t,10,false]):[])]
      const height=Math.max(left.length,right.length)*14+21
      rect(304,y+8,.65,height-16,border)
      for(const [column,x] of [[left,33],[right,320]])column.forEach(([v,size,bold],n)=>write(x,y+19+n*14,v,size,bold))
      y+=height
      const rows=i.lines.map(l=>{
        const label=wrap(l.name,233,10.5,true)
        // Rattacher un court suffixe (p. ex. « unité 12 ») au mot précédent.
        if(label.length>1&&label.at(-1).length<6){
          const a=label.at(-2).split(' '),tail=a.pop()+' '+label.at(-1)
          if(a.length&&width(tail,10.5,true)<=225)label.splice(-2,2,a.join(' '),tail)
        }
        const id=l.ugs&&l.ugs!==l.ref?String(l.ugs):''
        const desc=id?wrap(id,233,9):[]
        return {l,label,desc,height:Math.max(40,19+label.length*13+desc.length*12)}
      })
      if(y+41+rows[0].height>745)start()
      table()
      rows.forEach(({l,label,desc,height},index)=>{
        if(height>545)throw Error('Description trop longue pour la facture. Vérifie la ligne.')
        if(y+height>746){start();table()}
        if(index%2)rect(24,y,564,height,tint)
        label.forEach((v,k)=>write(33,y+18+k*13,v,10.5,true))
        desc.forEach((v,k)=>write(33,y+18+label.length*13+k*12,v,9,false,grey))
        const mid=y+height/2+3
        fit(376,mid,display(l.qty)+' '+l.unit,98,10,true,ink,true)
        fit(476,mid,display(l.price,2)+' $',91,10,false,ink,true)
        fit(578,mid,cash(l.amount),93,10.5,true,ink,true)
        y+=height;rect(24,y-.4,564,.4,border)
      })
      const notes=[]
      if(b.terms)notes.push(['Conditions',b.terms])
      const ids=[b.gstId?'TPS   '+b.gstId:'',b.qstId?'TVQ   '+b.qstId:''].filter(Boolean)
      if(ids.length)notes.push(['Numéros d’inscription',ids.join('\n')])
      const noteRows=notes.flatMap(([k,v])=>[[k,true],...wrap(v,260,9.5).map(t=>[t,false]),['',false]])
      const tall=Math.max(141,noteRows.length*13+14)
      if(y+tall>745)start()
      noteRows.forEach(([v,bold],n)=>write(33,y+20+n*13,v,bold?10.5:9.5,bold,bold?accent:ink))
      for(const [k,v] of [['Sous-total',b.subtotal],['TPS  ('+display(b.gstRate/1000)+' %)',b.gst],['TVQ  ('+display(b.qstRate/1000)+' %)',b.qst]]){
        write(328,y+21,k,10,true,grey);fit(578,y+21,cash(v),115,10.5,true,ink,true)
        y+=26;rect(328,y,250,.5,border)
      }
      rect(317,y+6,271,43,navy);rect(317,y+6,4,43,accent)
      write(328,y+31,'TOTAL  CAD',11,true,white);fit(578,y+33,cash(b.total),160,16,true,white,true)
      y+=tall-78
      const summary=dates.filter(([,n])=>n>0)
      if(summary.length){
        const lines=wrap(summary.map(([s,n])=>date(s)+'  ·  '+n+(n===1?' balance':' balances')).join('     /     '),543,9.5)
        if(y+65>743)start()
        band('3','ÉTALONNAGES DU BON',b.job)
        y+=5
        for(const text of lines){
          if(y+19>743){start();band('3','ÉTALONNAGES DU BON  ·  SUITE',b.job);y+=5}
          write(33,y+12,text,9.5);y+=15
        }
        y+=8
      }
      if(y+35<=743){
        rect(24,y+3,564,.5,border)
        write(33,y+21,'Pour toute question, appelez le (819) 857-0555 en précisant le numéro de facture.',9,false,grey)
      }
      for(const p of pages){
        ops=p.ops;used=p.used
        write(24,767,preview?'APERÇU INTERNE   /   Aucun paiement requis':'Facture '+b.number,8.4,true,preview?red:accent)
        fit(480,767,'Bon '+b.job,190,8.4,false,grey,true)
      }
    }
    if(bill)invoicePages(bill)
    else {
    newPage();
    title('CLIENT ET INTERVENTION',remote?'Copie à signer':r?stateName[r.status]:'Aperçu');
    line('Compagnie',s.client,true);
    line('Emplacement',[s.site,s.address].filter(Boolean).join(' · '));
    line('Contact',[s.contact,s.phone].filter(Boolean).join(' · '));
    line('Intervention',s.title);
    line('Bilan',countText(s.days),true);
    if (s.previouslySigned.length) line('Déjà signé, exclu',s.previouslySigned.join(', '));
    for (const d of s.days) {
      const day=fmtDate(d.date).toUpperCase();
      // Réserver la place de toute la visite quand elle tient sur une page.
      const lines = [d.equipment,d.po,d.problem,d.summary||'À compléter',d.follow].filter(Boolean);
      const textHeight=lines.reduce((h,value)=>h+wrap(value,425,10,false).length*14+3,0);
      const teamHeight=d.time.length ? 17+d.time.reduce((h,t)=>h+Math.max(1,wrap(t.person,155,9).length)*12+7,0) : 17;
      const attachments=d.docs.length>3?1:d.docs.length;
      const normalHeight=24+textHeight+teamHeight+3+17*(d.items.length+d.trips.length+attachments)+27;
      if(normalHeight<=619) room(normalHeight);
      else room(62);
      title(day,'RDV '+d.start+' – '+d.end);
      line('Équipement',d.equipment); line('Commande',d.po); line('Demande',d.problem);
      line('Travaux',d.summary || 'À compléter'); line('Suivi',d.follow);
      let fresh=true;
      if(!d.time.length) line('Heures','À confirmer');
      for(const t of d.time) {
        const person=wrap(t.person,155,9);
        const detail=wrap([label[t.kind],(t.date!==d.date?t.date+' ':'')+t.start+'–'+t.end+(t.end<t.start?' (+1 j)':''),
          t.pause?'Pause '+t.pause:''].filter(Boolean).join('   ·   '),306,9);
        const h=Math.max(person.length,detail.length)*12+7;
        if(y+h+(fresh?18:0)>749){ newPage(); title(day,'Suite'); fresh=true; }
        if(fresh){
          rect(24,y,564,17,'0.44 0.73 1');
          write(31,y+12,'Technicien',9,true); write(201,y+12,'Intervention',9,true); write(520,y+12,'Durée',9,true);
          y+=17; fresh=false;
        }
        person.forEach((text,i)=>write(31,y+12+12*i,text,9));
        detail.forEach((text,i)=>write(201,y+12+12*i,text,9));
        write(520,y+12,hrs(t.minutes),9,true); y+=h; rect(24,y-1,564,1,pale);
      }
      y+=3;
      for(const t of d.trips) line(t.estimate?'Retour estimé':label[t.kind],
        [t.vehicle,t.from+'–'+t.to,fmt(t.km)+' km',t.estimate?hrs(t.minutes)+' · hors cumul':''].filter(Boolean).join(' · '));
      for(const row of d.items) line(qty(row),[row.name,row.detail,row.ugs].filter(Boolean).join(' · '));
      if (d.docs.length>3) line('Pièces jointes',d.docs.length+' photos associées à cette visite');
      else for(const doc of d.docs) line('Document associé',doc.name);
      total('Cumul de la visite',totalText(totals([d])));
    }
    const t=totals(s.days);
    if(remote){
      const names=wrap(r.tech,220,10,true),height=Math.max(174,121+names.length*13);
      if(height>588)throw Error('Vérifie le nom du technicien avant de produire la copie.');
      room(27+height);
      total('Cumul confirmé',totalText(t)+' · dont '+hrs(t.travel)+' de route');
      rect(24,y,244,height,pale);rect(24,y,244,22,navy);
      write(34,y+15,'Signature du technicien',10,true,white);
      names.forEach((v,n)=>write(34,y+40+n*13,v,10,true));
      image(tech,46,y+height-87,200,53);
      write(34,y+height-12,dateTime(r.techAt),9);
      rect(278,y,310,height,pale);rect(278,y,310,22,navy);
      write(288,y+15,'Signature du client',10,true,white);
      write(288,y+39,'Nom et prénom',9,true,blue);
      write(468,y+39,'Date (AAAA-MM-JJ)',9,true,blue);
      write(288,y+83,'Signature électronique',9,true,blue);
      const fields=pages.at(-1).fields=[];
      function field(name,type,x,top,w,h,max){
        rect(x,y+top,w,h,white);rect(x,y+top+h,w,.6,blue);
        fields.push({name,type,x,bottom:792-y-top-h,w,h,max});
      }
      field('NomClient','Tx',288,44,170,22,110);
      field('DateClient','Tx',468,44,110,22,10);
      field('SignatureClient','Sig',288,88,290,height-119);
      write(288,y+height-12,'Enregistrez et retournez cette copie signée par courriel.',9);
    }else{
    if (r) room(168);
    total('Cumul confirmé',totalText(t)+' · dont '+hrs(t.travel)+' de route');
    if(r){
      line('Commentaire',r.comment); line('Suivi demandé',r.reason);
      const names=[wrap(r.tech,252,10,true),wrap(r.name || stateName[r.status],252,10,true)];
      const h=13*Math.max(...names.map(lines=>lines.length))+97;
      room(h);
      for(let i=0;i<2;i++){
        const x=24+i*287,id=i?client:tech;
        rect(x,y,277,h,pale);rect(x,y,277,19,navy);
        write(x+10,y+13,i?'Signature du client':'Signature du technicien',10,true,white);
        names[i].forEach((text,n)=>write(x+10,y+32+n*13,text,10,true));
        if(id){
          image(id,x+38,y+h-72,200,53);
          write(x+10,y+h-6,dateTime(i?r.clientAt:r.techAt),9);
        }
      }
    }
    }
    }
    const kids=[];
    for(const [i,p] of pages.entries()){
      ops=p.ops;
      rect(24,757,564,1,blue);
      if(!bill)write(24,768,(r?.number || 'Brouillon')+'  ·  '+s.order,8,true,blue);
      write(518,768,(i+1)+' / '+pages.length,9,true);
      const stream=ops.join('\n');
      const content=put('<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream');
      const images=[...p.used].map(id=>'/I'+id+' '+id+' 0 R').join(' ');
      const page=put('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << '+images+' >> >> /Contents '+content+' 0 R >>');
      // Les trois champs sont à la fois champs terminaux et annotations
      // de la dernière page. La signature du client n'a aucune valeur initiale.
      if(p.fields){
        const fields=p.fields.map(({name,type,x,bottom,w,h,max})=>{
          const appearance=put('<< /Type /XObject /Subtype /Form /BBox [0 0 '+w+' '+h+'] /Resources << >> /Length 3 >>\nstream\nq Q\nendstream');
          const text=max?' /MaxLen '+max+' /DA (/Helv 0 Tf 0 g)':'';
          const field=put('<< /Type /Annot /Subtype /Widget /F 4 /P '+page+' 0 R /FT /'+type+' /Ff 2 /T ('+name+')'+text+
            ' /Rect ['+[x,bottom,x+w,bottom+h].join(' ')+'] /BS << /W 0 >> /AP << /N '+appearance+' 0 R >> >>');
          return field+' 0 R';
        }).join(' ');
        objs[page]=objs[page].slice(0,-2)+'/Annots ['+fields+'] >>';
        const form=put('<< /Fields ['+fields+'] /SigFlags 1 /DR << /Font << /Helv 3 0 R >> >> /DA (/Helv 0 Tf 0 g) >>');
        objs[1]='<< /Type /Catalog /Pages 2 0 R /AcroForm '+form+' 0 R >>';
      }
      kids.push(page+' 0 R');
    }
    objs[2]='<< /Type /Pages /Count '+pages.length+' /Kids ['+kids.join(' ')+'] >>';
    let file='%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
    const xref=['0000000000 65535 f '];
    for(let id=1;id<objs.length;id++){
      xref.push(String(file.length).padStart(10,'0')+' 00000 n ');
      file+=id+' 0 obj\n'+objs[id]+'\nendobj\n';
    }
    const at=file.length;
    file+='xref\n0 '+objs.length+'\n'+xref.join('\n')+'\ntrailer\n<< /Size '+objs.length+' /Root 1 0 R >>\nstartxref\n'+at+'\n%%EOF\n';
    const bytes=new Uint8Array(file.length);
    for(let i=0;i<bytes.length;i++) bytes[i]=file.charCodeAt(i);
    return new Blob([bytes],{type:'application/pdf'});
  }
  O.makeInvoicePdf=(i,b,preview)=>letterPdf(null,null,null,{i,b,preview});
  // Copie destinée à un client absent, sans modification du rapport déposé.
  function mayRequest(r){
    return r?.status==='absent'&&office()&&viewable(r.orderId)&&
      reports(r.orderId).includes(r)&&!r.clientSig&&r.number&&r.tech&&
      /^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/.test(r.techSig)&&Number.isFinite(Date.parse(r.techAt))&&
      r.visitIds.length>0&&r.visitIds.every(id=>latest(r.orderId,id)===r&&!O.accepted(r.orderId,id))&&
      !O.remoteSignatureReturned?.(r);
  }
  const requestFilename=r=>r.number.replace(/[^A-Za-z0-9_-]/g,'-')+'-a-signer.pdf';
  function requestText(r){
    return 'Bonjour,\n\nVous trouverez en pièce jointe le rapport de service '+r.number+' du bon '+r.snapshot.order+
      '.\n\nMerci de vérifier le rapport et de remplir votre nom et la date sur la dernière page. Signez dans le cadre prévu à l’aide d’un lecteur PDF compatible, enregistrez le fichier et retournez la copie signée en réponse à ce courriel.\n\nMerci,\nBalance Centre-du-Québec';
  }
  O.remoteSignatureAction=r=>{
    if(!mayRequest(r))return '';
    const args={order:r.orderId,report:r.id};
    return '<div class="card rep-col" data-signature-request><h3>Signature à distance · '+txt(r.number)+'</h3>'+
      button('PDF à faire signer','repPdf',{...args,remote:'pdf'},'','pdf')+
      '<small>Joins le fichier '+txt(requestFilename(r))+' à ton courriel. Cette copie exclut le motif interne. Aucun envoi automatique.</small>'+
      '<details><summary>Courriel à copier</summary><div class="rep-col"><label>Message<textarea readonly rows="9">'+
      txt(requestText(r))+'</textarea></label>'+button('Copier le message','repPdf',{...args,remote:'mail'},'small','note')+
      '</div></details></div>';
  };
  async function remoteCopy(el){
    const {order,report,remote}=el.dataset,actor=who().id;
    const r=reports(order).find(x=>x.id===report);
    const current=()=>el.isConnected&&who().id===actor&&mayRequest(r);
    if(!current())throw Error('Vérifie le statut du rapport au Bureau.');
    if(remote==='mail'){
      const area=el.closest('[data-signature-request]')?.querySelector('textarea');
      if(!area)return;
      area.value=requestText(r);area.focus();area.select();
      try{await navigator.clipboard.writeText(area.value);toast('Message copié. Pense à joindre le PDF à faire signer.');}
      catch{toast('Utilise la commande Copier sur le texte sélectionné.');}
      return;
    }
    if(remote!=='pdf')return;
    const pdf=await letterPdf(null,r.snapshot,r,null,true);
    if(!current())throw Error('Le rapport a changé. Vérifie le suivi avant de télécharger la copie.');
    if(O.exportQuote)return O.exportQuote(requestFilename(r),pdf,current);
    return O.download(requestFilename(r),pdf);
  }
  act('repPdf',async el => {
    if(el?.dataset?.remote)return remoteCopy(el);
    const preview = document.getElementById('rep-preview');
    const {s,r} = printData.get(preview);
    const blob = await letterPdf(preview,s,r);
    if (preview.isConnected) O.download((r?.number || s.order+'-brouillon')+(r&&r.status!=='signed'?'-interne':'')+'.pdf',blob);
  });

  function startPrint() {
    const article = document.querySelector('#rep-preview .rep-doc');
    if (!article) return;
    finishPrint();
    const print = document.createElement('div');
    print.className = 'rep-print'; print.append(article.cloneNode(true));
    document.body.append(print); document.documentElement.classList.add('rep-printing');
  }
  function finishPrint() {
    document.documentElement.classList.remove('rep-printing');
    document.querySelector('body > .rep-print')?.remove();
  }
  window.addEventListener('beforeprint',startPrint);
  window.addEventListener('afterprint',finishPrint);
  act('repPrint',async () => {
    startPrint();
    try { await O.print(); }
    finally { window.setTimeout(finishPrint,60000); }
  });
  // Une copie HTML portable reste consultable hors ligne, même sans pilote d’impression.
  act('repCopy',el => {
    const orig = document.querySelector('#rep-preview .rep-doc');
    const out = orig.cloneNode(true), logo = orig.querySelector('.rep-brand img');
    try {
      const c = document.createElement('canvas'); c.width = logo.naturalWidth; c.height = logo.naturalHeight;
      c.getContext('2d').drawImage(logo,0,0); out.querySelector('.rep-brand img').src = c.toDataURL();
    } catch (_) { out.querySelector('.rep-brand img').replaceWith('Balance CDQ'); }
    let css = '';
    try {
      for (const sheet of document.styleSheets) {
        if (sheet.href && /\/report\.css(?:[?#]|$)/.test(sheet.href)) {
          css = [...sheet.cssRules].map(rule => rule.cssText).join('\n'); break;
        }
      }
    } catch (_) { /* fichier local, feuille de style inaccessible */ }
    const basic = 'body{max-width:820px;margin:0 auto;padding:14px;font:15px sans-serif;color:#001e42}img{max-width:120px}.rep-band{margin:12px 0;background:#def;padding:8px;display:flex;justify-content:space-between}.rep-sigs{display:flex;justify-content:space-around}.rep-sig-body{display:grid}.rep-totals{font-weight:bold}table{width:100%}td,th{text-align:left;border:1px solid #a4c3db;padding:4px}';
    const name = el.dataset.ref.replace(/[^A-Za-z0-9-]/g,'-');
    const html = '<!doctype html><html lang="fr-CA"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; img-src data:; style-src &apos;unsafe-inline&apos;">' +
      '<title>' + name + '</title><style>' + basic + css + '</style><body>' + out.outerHTML + '</body></html>';
    O.download(name + '.html',new Blob([html],{type:'text/html;charset=utf-8'}));
  });

  function signaturePad(section) {
    const canvas = section.querySelector('canvas'), ctx = canvas.getContext('2d');
    const undo = section.querySelector('[data-undo]'), clear = section.querySelector('[data-clear]');
    let pointer = null, trail = [], paths = [];
    const point = e => {
      const rect = canvas.getBoundingClientRect();
      return [(e.clientX - rect.left) * canvas.width/rect.width,(e.clientY - rect.top) * canvas.height/rect.height];
    };
    function line(points) {
      if (!points.length) return;
      ctx.beginPath(); ctx.moveTo(...points[0]);
      for (const p of points.slice(1)) ctx.lineTo(...p);
      ctx.strokeStyle = '#07335e'; ctx.lineWidth = 4; ctx.lineJoin = ctx.lineCap = 'round'; ctx.stroke();
    }
    function draw() {
      ctx.clearRect(0,0,canvas.width,canvas.height); paths.forEach(p => line(p.points));
      undo.disabled = clear.disabled = !paths.length;
    }
    canvas.onpointerdown = e => {
      if (pointer !== null || e.button !== 0) return;
      e.preventDefault(); canvas.setPointerCapture(e.pointerId); pointer = e.pointerId; trail = [point(e)];
    };
    canvas.onpointermove = e => {
      if (pointer !== e.pointerId) return;
      const [x,y] = point(e);
      if (x < 0 || x > canvas.width || y < 0 || y > canvas.height) return;
      trail.push([x,y]); line(trail.slice(-2));
    };
    canvas.onpointerup = e => {
      if (pointer !== e.pointerId) return;
      if (trail.length > 1) paths.push({points:trail,at:new Date().toISOString()});
      pointer = null; draw();
    };
    canvas.onpointercancel = canvas.onlostpointercapture = e => {
      if (pointer === e.pointerId) { pointer = null; draw(); }
    };
    undo.onclick = () => { paths.pop(); draw(); };
    const erase = () => { paths = []; pointer = null; draw(); };
    clear.onclick = erase;
    draw();
    return {erase, read() {
      if (pointer !== null || !paths.some(p => p.points.some(([x,y]) =>
        Math.hypot(x-p.points[0][0],y-p.points[0][1]) > 12))) return null;
      return {png:canvas.toDataURL('image/png'),at:paths.at(-1).at};
    }};
  }
  function pad(title,id) {
    return '<div id="' + id + '" class="rep-pad"><strong>' + txt(title) + '</strong>' +
      '<canvas width="840" height="280" aria-label="' + txt(title) + '"></canvas>' +
      '<div><button type="button" class="btn" data-undo>Annuler le trait</button>' +
      '<button type="button" class="btn" data-clear>Effacer</button></div></div>';
  }

  // Une signature fige aussi le rattachement des reçus. Le décompte de la
  // visite reste dans le formulaire, hors de l'original remis au client.
  function calibrationCheck(o,s) {
    const missing = O.calibrations?.missing(o);
    if (!missing) return {};
    const day = s.days[0];
    if (s.days.length !== 1 || !db().visits.some(v =>
      v.orderId === o.id && v.id !== day.id && !O.signed(o.id,v.id))) return {missing};
    return {count:O.calibrations.sheets(o).filter(r => r.visitId === day.id).length};
  }

  function capture(form,oid,original,count) {
    const ids = original.days.map(d => d.id), actor = who().id;
    const tech = signaturePad(form.querySelector('#rep-tech'));
    const customer = signaturePad(form.querySelector('#rep-client'));
    const present = form.querySelector('[data-present]'), missing = form.querySelector('[data-missing]');
    const action = form.querySelector('button[type=submit]');
    const status = form.elements.status;
    function checkCount() {
      if (count === undefined) return true;
      const input = form.elements.scaleCount, value = input.value;
      const ok = /^(0|[1-9]\d*)$/.test(value) && Number(value) === count;
      const message = ok || !value ? '' : (count === 1 ? 'Un résultat est rattaché' : count + ' résultats sont rattachés') +
        ' à cette visite. Vérifie le nombre et ajoute les résultats manquants au bon avant de signer.';
      input.setCustomValidity(message);
      form.querySelector('[data-count-note]').textContent = message;
      const fields = form.querySelector('[data-signatures]');
      fields.hidden = fields.disabled = !ok;
      return ok;
    }
    checkCount();
    form.oninput = e => {
      form.dataset.dirty = '1';
      if (e.target === form.elements.scaleCount) checkCount();
    };
    form.addEventListener('pointerdown',e => { if (e.target.tagName === 'CANVAS') form.dataset.dirty = '1'; });
    const alert = form.querySelector('[role=alert]');
    let busy = false;
    const error = text => { alert.textContent = text; alert.focus(); };
    function configure() {
      const signed = status.value === 'signed';
      present.hidden = !signed; missing.hidden = signed;
      form.elements.signer.required = signed;
      form.elements.reason.required = !signed;
      action.textContent = signed ? 'Confirmer les deux signatures' : 'Terminer le rapport sans signature client';
      if (!signed) customer.erase();
      alert.textContent = '';
    }
    status.onchange = configure;
    configure();
    form.onsubmit = async e => {
      e.preventDefault();
      if (busy) return;
      if (!checkCount()) return error('Vérifie le nombre de balances étalonnées pendant cette visite.');
      // Un reçu local n'est pas une nouvelle demande de sauvegarde. En cas
      // d'absence de réseau, seul un écart avéré interrompt la confirmation.
      const checked=ids.map(id=>visitOf(oid,id)).filter(v=>v?.calibrations?.length);
      if (checked.length && O.calibrations?.linkedChecks3078) {
        busy=true; action.disabled=true;
        try {
          const results=await Promise.all(checked.map(v=>O.calibrations.linkedChecks3078(v)));
          if (!form.isConnected || who().id!==actor) return;
          const stale=results.flat().find(x=>x.state==='deleted'||x.state==='newer');
          if (stale) return error(stale.scaleId+(stale.state==='deleted'?
            ' · Rapport supprimé. Restaure le rapport dans Étalonnage, puis actualise les résultats sur le bon.':
            ' · Une révision plus récente est disponible. Actualise les résultats sur le bon avant de confirmer.'));
          if (!checkCount()) return error('Vérifie le nombre de balances de cette visite.');
        } finally {busy=false;action.disabled=false;}
      }
      const techDrawing = tech.read(), clientDrawing = customer.read();
      const approved = status.value === 'signed';
      const value = name => form.elements[name].value.trim();
      if (!techDrawing) return error('La signature du technicien est requise.');
      if (approved && (!value('signer') || !clientDrawing)) return error('Inscrire le nom et recueillir la signature du client.');
      if (!approved && !value('reason')) return error('Inscrire le motif à transmettre au bureau.');
      const o = O.order(oid), selected = ids.map(vid => visitOf(oid,vid));
      if (!viewable(oid) || actor !== who().id || selected.some(v => !canWrite(o,v) || O.accepted(oid,v.id) ||
          (!approved && O.signed(oid,v.id))) || JSON.stringify(snapshot(o,selected)) !== JSON.stringify(original)) {
        return error('La visite a changé. Rouvrir le rapport et vérifier les données avant de le faire signer.');
      }
      const current = calibrationCheck(o,original);
      if (current.missing || current.count !== count)
        return error('Le suivi des balances a changé. Rouvre le bon et vérifie les résultats de cette visite.');
      const sequence = String(reports(oid).length + 1).padStart(2,'0');
      const record = {
        id:uid('rep'),orderId:oid,visitIds:ids,userId:actor,created:new Date().toISOString(),
        number:'REP-' + o.number.replace(/^BT-/,'') + '-' + sequence,
        status:status.value,tech:who().name,techSig:techDrawing.png,techAt:techDrawing.at,
        name:approved ? value('signer') : '',clientSig:approved ? clientDrawing.png : '',
        clientAt:approved ? clientDrawing.at : '',comment:approved ? value('comment') : '',
        reason:approved ? '' : value('reason'),snapshot:original
      };
      const target = {order:oid,id:record.id};
      busy = true; action.disabled = true;
      try {
        db().reports.push(record);
        notify(o.number + (approved?' · Rapport signé':' · Suivi demandé · '+stateName[record.status]),'report',target,[]);
        await save(record.number + ' · ' + stateName[record.status]);
        if (!form.isConnected) return;
        delete form.dataset.dirty;
        go(approved?'report':'order',approved?target:{order:oid,visit:ids[0]});
        toast(approved?'Original enregistré.':'Rapport conservé. Termine tes heures et transmets le bon au Bureau.');
      } catch (err) { error(err.message); }
      finally { busy = false; action.disabled = false; }
    };
  }

  function signatureForm(oid,s,count) {
    const pending = s.days.some(d => O.signed(oid,d.id));
    O.after(() => {
      const form = document.getElementById('rep-sign');
      if (form) capture(form,oid,s,count);
    });
    return `<form class="card rep-col" id="rep-sign">
      ${count === undefined ? '' : `<h3>Avant la signature</h3>
        <label>Combien de balances ont été étalonnées pendant cette visite ?
          <input name="scaleCount" inputmode="numeric" required autocomplete="off">
        </label>
        <small>Inscris 0 si aucune. Après la signature, tu ne pourras plus ajouter de résultat à cette visite.</small>
        <small data-count-note role="status" class="warn"></small>
        ${link('Vérifier les résultats sur le bon','order',{order:oid,visit:s.days[0].id},'small','pdf')}
        <fieldset data-signatures disabled hidden style="border:0;margin:0;padding:0;min-width:0"><div class="rep-col">`}
      <h3>Signatures</h3>
      <label>Présence du client<select name="status">
        <option value="signed">Le client signe</option>
        ${pending?'':'<option value="absent">Client absent ou signataire indisponible</option><option value="refused">Signature refusée</option>'}
      </select></label>
      ${pad('Technicien · ' + who().name,'rep-tech')}
      <div class="rep-col" data-present>
        <label>Nom du signataire<input name="signer" required autocomplete="off" maxlength="110"></label>
        <label>Commentaire du client<textarea name="comment" rows="2" maxlength="1500"></textarea></label>
        ${pad('Signature du client','rep-client')}
      </div>
      <div class="rep-col" hidden data-missing>
        <label>Motif du suivi<textarea name="reason" rows="3" maxlength="1000"></textarea></label>
        <small>Signe comme technicien et précise le motif. Tu pourras terminer ta visite et transmettre le bon. Le Bureau assurera le suivi.</small>
      </div>
      <small>La confirmation fige le contenu du rapport. Le retour réel pourra être ajouté séparément.</small>
      <div class="rep-danger" tabindex="-1" role="alert"></div>
      <button class="btn" type="submit">Confirmer les deux signatures</button>
      ${count === undefined ? '' : '</div></fieldset>'}
      ${reset()}
    </form>`;
  }
  function progress(o,s) {
    const gaps = [], edits = [];
    for (const d of s.days) {
      const v = visitOf(o.id,d.id), args = {order:o.id, visit:d.id};
      const mismatch = O.deliveryGaps?.(o,v);
      if (mismatch) gaps.push('<div class="rep-col"><b>'+txt(visitDate(v))+'</b>'+mismatch+'</div>');
      const noSummary = !String(d.summary).trim();
      // Un résumé automatique suffit pour signer. Garder la saisie accessible
      // au même endroit, y compris depuis le rapport de plusieurs journées.
      if(!noSummary){
        const action=O.workSummary(v.id)?.trim()?'Modifier les travaux':'Inscrire les travaux';
        edits.push(link(action+(s.days.length>1?' · '+visitDate(v):''),'work',args,'small','note'));
      }
      // Le motif de l'absence reste dans la feuille interne, jamais dans le rapport client.
      const absent = id => (db().daySheets || []).some(s =>
        s.orderId === o.id && s.visitId === d.id && s.userId === id &&
        s.done === true && typeof s.absence === 'string' && s.absence.trim());
      const missing = v.userIds.filter(id => !absent(id) && !db().hours.some(h =>
          h.orderId === o.id && h.visitId === d.id && h.userId === id && h.kind !== 'internal'));
      if (noSummary || missing.length || !d.time.length) {
        gaps.push('<div class="rep-col"><b>' + txt(visitDate(v)) + '</b>' +
          (noSummary ? link('Inscrire les travaux','work',args,'','note') : '') +
          (missing.length || !d.time.length ?
            '<small>Heures à confirmer · ' + txt(missing.map(byUser).join(', ')) + '</small>' +
            link('Vérifier les heures','time',args,'','time'):'') + '</div>');
      }
    }
    const {missing,count} = calibrationCheck(o,s);
    if (missing) gaps.push(link(missing,'order',{order:o.id,visit:s.days[0].id},'','pdf'));
    const editLinks=edits.join('');
    if (gaps.length) return '<div class="card rep-col"><h3>Avant la signature</h3>' + gaps.join('') + editLinks + '</div>';
    return editLinks+signatureForm(o.id,s,count);
  }

  // Le bon de référence est l’instantané signé, jamais le résumé du mandat courant.
  // Avant l’activation du partage, le brouillon n’est ni un envoi ni une demande
  // d’envoi automatique. Il ne contient pas de lien, de pièce ou de clé privée.
  const signedCopy = (oid,id) => viewable(oid) && reports(oid).find(r=>
    r.id===id && r.status==='signed' && r.clientSig && r.techSig && (office()||r.userId===who().id));
  const draftFor = r => (db().signedMail||[]).find(d=>d.reportId===r.id && d.by===who().id);
  const mailRef = r => [r.snapshot.site||r.snapshot.client,fmtDate(r.snapshot.days[0].date)].join(' · ');
  O.signedMailAction = r => r && signedCopy(r.orderId,r.id) ?
    link(draftFor(r)?'Revoir le brouillon du bon signé':'Envoyer le bon signé','signedMail',
      {order:r.orderId,id:r.id},'','send'):'';
  route('signedMail','Bon signé par lien','send',p=>{
    const r=signedCopy(p.order,p.id);
    if(!r)return notFound();
    const s=r.snapshot, o=O.order(r.orderId), draft=draftFor(r);
    const c=O.effectiveContact(O.client(o.clientId)), cc=db().settings.team?.serviceCopyEmail||'';
    const message=draft?.message||'Bonjour,\n\nMerci de votre confiance. Vous pouvez consulter le bon que vous avez signé pour notre visite du '+
      fmtDate(s.days[0].date)+' à '+(s.site||s.client)+'. Votre page client regroupe les rapports publiés pour vos balances.';
    const subject='Bon de travail signé nº '+s.order+' · '+mailRef(r);
    O.after(()=>{
      const box=document.getElementById('rep-mail');
      if(!box)return;
      const currentMessage=()=>{
        box.querySelector('[data-rep-to]').textContent=box.querySelector('[name=recipient]').value.trim()||'Adresse à compléter'
        box.querySelector('[data-rep-text]').textContent=box.querySelector('[name=message]').value.trim()
      }
      currentMessage()
      box.addEventListener('input',()=>{
        box.dataset.dirty='1';currentMessage();
        box.querySelector('[data-rep-check]')?.replaceChildren();
      });
    });
    return '<div class="stack"><div class="card stack" id="rep-mail">'+
      '<strong>'+esc(subject)+'</strong><p>'+esc(s.client)+' · '+esc(r.number)+' · Signé par '+esc(r.name)+'</p>'+
      '<label class="field">Destinataire<input type="email" name="recipient" maxlength="254" required value="'+esc(draft?.to||c.email||'')+'"></label>'+
      '<p>CC · Samuel · '+esc(cc||'Adresse à configurer au Bureau')+'</p>'+
      '<label class="field">Message au client<textarea name="message" rows="6" maxlength="2000" required>'+esc(message)+'</textarea></label>'+
      '<details class="card"><summary>Aperçu du courriel et du bon signé</summary>'+
      '<div class="stack"><p>À · <span data-rep-to></span><br>CC · '+esc(cc||'À configurer')+'</p>'+
      '<strong>'+esc(subject)+'</strong><div style="white-space:pre-line;overflow-wrap:anywhere" data-rep-text></div>'+
      '<details><summary>Consulter le bon signé</summary><div class="rep-preview">'+documentHtml(s,r)+'</div></details>'+
      '<button class="btn" disabled>Accéder à ma page client</button>'+
      '<small>La consultation externe du bon reste en attente. Aucune pièce jointe.</small>'+
      '<p>Si vous avez des questions, vous pouvez répondre à ce courriel. Bonne journée !<br>'+esc(r.tech)+' · Balance Centre-du-Québec</p>'+
      '</div></details>'+
      '<p class="warn">Brouillon seulement. La remise par lien est en attente d’activation. Rien ne sera envoyé automatiquement.</p>'+
      (draft&&O.team?.active&&O.sync.previewAllowed?.(O.remote().scope)?
        button('Vérifier le bon et la page client','repMailCheck',{id:r.id},'','report')+
        '<div role="status" data-rep-check></div>':'')+
      button('Enregistrer le brouillon','repMailSave',{id:r.id},'','save')+
      link('Revoir le bon signé','report',{order:r.orderId,id:r.id},'','report')+'</div></div>';
  });
  // Les données vérifiées restent en mémoire le temps de cet aperçu.
  // Un changement de texte, de compte ou de révision invalide le résultat.
  act('repMailCheck',async el=>{
    const p=O.current().params,r=signedCopy(p.order,p.id),box=el.closest('#rep-mail');
    const out=box?.querySelector('[data-rep-check]'),draft=r&&draftFor(r),m=O.remote();
    if(!out||!draft||r.id!==el.dataset.id||!box.isConnected||el.disabled)return;
    const {base,scope}=m,cc=db().settings.team?.serviceCopyEmail;
    const valid=()=>{
      const now=O.remote();
      return box.isConnected&&!box.dataset.dirty&&O.team.active&&O.team.status()==='synced'&&
        !now.dirty&&!now.reload&&!now.pending&&now.base===base&&now.scope?.actor===scope?.actor&&
        now.scope?.space===scope?.space&&now.scope?.role===scope?.role&&O.sync.previewAllowed(scope)&&
        signedCopy(p.order,p.id)===r&&draftFor(r)===draft&&cc===db().settings.team?.serviceCopyEmail&&
        box.querySelector('[name=recipient]').value.trim()===draft.to&&
        box.querySelector('[name=message]').value.trim()===draft.message;
    };
    if(!valid()||!navigator.onLine)return fail('Enregistre et synchronise le brouillon avant de le vérifier.');
    el.disabled=true;
    out.textContent='Vérification en cours…';
    try{
      const result=await O.sync.verifySigned(scope,base,r,draft,cc);
      if(!valid()){out.replaceChildren();return}
      const qr=document.createElement('img');
      qr.alt='Code QR de la page client';qr.width=190;qr.height=190;qr.src=result.qr;
      out.textContent=result.subject+' · Bon signé et page client vérifiés. '+result.published+' rapport'+(result.published===1?' publié vérifié.':'s publiés vérifiés.')+' Aucun envoi.';
      out.append(document.createElement('br'),qr);
      setTimeout(()=>{if(out.contains(qr))out.replaceChildren()},Math.min(60000,Math.max(0,O.sync.previewRemaining(scope))));
    }catch{
      if(box.isConnected&&!box.dataset.dirty)out.textContent='Vérification incomplète. Le brouillon est conservé. Aucun envoi.';
    }finally{el.disabled=false}
  });
  act('repMailSave',async el=>{
    const p=O.current().params, r=signedCopy(p.order,p.id), box=el.closest('#rep-mail');
    if(!box||!el.isConnected||!r||r.id!==el.dataset.id)return fail('Rouvre le bon signé.');
    const recipient=box.querySelector('[name=recipient]'), message=box.querySelector('[name=message]').value.trim();
    const to=recipient.value.trim();
    if(!recipient.reportValidity()||!/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/u.test(to)||!message)
      return fail('Vérifie l’adresse et le message.');
    if(to.toLowerCase()===db().settings.team?.serviceCopyEmail?.toLowerCase())
      return fail('Samuel est déjà en copie. Indique l’adresse du client.');
    const prior=draftFor(r), draft={id:prior?.id||uid('mail'),orderId:r.orderId,reportId:r.id,by:who().id,
      at:new Date().toISOString(),to,message};
    if(prior)Object.assign(prior,draft);
    else (db().signedMail||=[]).push(draft);
    await save('Brouillon du bon signé · '+r.number);
    if(!box.isConnected||who().id!==draft.by)return;
    if(recipient.value.trim()!==to||box.querySelector('[name=message]').value.trim()!==message){
      box.dataset.dirty='1';
      return toast('Première saisie enregistrée. Enregistre aussi tes dernières modifications.');
    }
    delete box.dataset.dirty;
    go('report',{order:r.orderId,id:r.id});
    toast('Brouillon enregistré. Aucun envoi.');
  });

  route('report','Rapport de service','report',p => {
    const oid = p.order, o = O.order(oid);
    if (!viewable(oid)) return notFound();
    const all = visits(oid), records = reports(oid).reverse();
    const unresolved = all.filter(v => !O.accepted(oid,v.id));
    const visit = p.visit ? visitOf(oid,p.visit) : null;
    if ((p.visit && !visit) || (p.id && !records.some(r => r.id === p.id))) return notFound();
    if (!all.length) return '<div class="card rep-col"><h2>' + txt(o.number) + '</h2><p>Ajoutez une visite pour produire un rapport.</p>' +
      link('Retour au bon','order',{order:oid},'','bon') + '</div>';
    const record = p.id ? records.find(r => r.id === p.id) :
      visit ? latest(oid,visit.id) : unresolved.length ? null : records[0];
    const selected = visit ? [visit] : unresolved;
    const active = p.resume === '1' && visit && !O.accepted(oid,visit.id);
    const frozen = active ? null : record;
    const s = frozen ? frozen.snapshot : snapshot(o,selected);
    const single = s.days.length === 1 ? s.days[0].id : '';
    const oneVisit = single ? visitOf(oid,single):null;
    const params = {order:oid,...(single ? {visit:single}:{})};
    const internalCopy = frozen && frozen.status !== 'signed';
    const editable = !frozen && selected.every(v => canWrite(o,v));
    const archived = frozen && records.length > 1;
    const canResume = frozen && frozen.status !== 'signed' && oneVisit && !O.accepted(oid,oneVisit.id) && canWrite(o,oneVisit);
    const picker = all.length > 1 ? '<label>Portée du rapport<select id="rep-scope">' +
      (frozen && (!single || p.id)?'<option value="" selected disabled>' + txt(frozen.number) + ' · ' + stateName[frozen.status] + '</option>':'') +
      (unresolved.length ? '<option value="overall"' + (!frozen && !visit?' selected':'') +
        '>Résumé final · ' + unresolved.length + (unresolved.length > 1?' visites':' visite') + ' à signer</option>':'') +
      all.map(v => '<option value="' + txt(v.id) + '"' +
        (visit?.id === v.id && !p.id && single?' selected':'') + '>' + txt(visitDate(v)) +
        (O.signed(oid,v.id)?' · '+txt(stateName[latest(oid,v.id).status]):'') + '</option>').join('') +
      '</select></label>':'';
    if (picker) O.after(() => {
      const scope = document.getElementById('rep-scope');
      if (scope) {
        const current = scope.selectedIndex;
        scope.onchange = () => {
          if (O.guard() === false) { scope.selectedIndex = current; return; }
          go('report',scope.value === 'overall'?{order:oid}:{order:oid,visit:scope.value});
        };
      }
    });
    O.after(() => {
      const preview = document.getElementById('rep-preview');
      if (preview) printData.set(preview,{s,r:frozen});
    });
    const history = records.length && (!frozen || archived) ?
      '<div class="card rep-col"><h3>Originaux conservés</h3>' +
        records.map(r => r === frozen?'<strong>' + txt(r.number) + ' · Document ouvert</strong>' :
          link(r.number + ' · ' + stateName[r.status] + ' · ' + dateTime(r.created),'report',{order:oid,id:r.id},'','history')).join('') +
      '</div>' : '';
    return `<div class="rep-grid">
      <div class="rep-col">
        ${picker}
        ${internalCopy?'<small class="warn">Original interne avec le motif du suivi. Ne le transmets pas au client.</small>':''}
        <div class="rep-preview" id="rep-preview">${documentHtml(s,frozen)}</div>
        <div class="rep-flex">
        ${button(internalCopy?'Télécharger l’original interne':'Télécharger le PDF','repPdf',{},'','pdf')}
        ${O.androidHost?'':button('Imprimer','repPrint',{},'','report')}
        ${O.androidHost?'':button('Copie hors ligne','repCopy',{ref:frozen?.number || o.number + '-brouillon'},'','download')}
        </div>
      </div>
      <div class="rep-col">
        ${frozen ? (O.returnToCorrection?.(p)||'')+(O.reportAmendments?.(frozen)||'')+O.signedMailAction(frozen)+O.remoteSignatureAction(frozen)+supplement(frozen) : ''}
        ${frozen&&frozen.visitIds.length>1?'<div class="card rep-col"><h3>Heures par visite</h3>'+all.filter(v=>frozen.visitIds.includes(v.id)&&(office()||v.userIds.includes(who().id))).map(v=>link(visitDate(v),'time',{order:oid,visit:v.id},'small','time')).join('')+'</div>':''}
        ${editable ? progress(o,s) : ''}
        ${canResume ? link('Recueillir la signature manquante','report',{...params,resume:'1'},'','rename'):''}
        ${frozen && frozen.status !== 'signed' && !single && unresolved.length && o.status === 'open' ?
          link('Reprendre les visites à signer','report',{order:oid},'','report'):''}
        ${!editable && !frozen ? '<div class="card muted">Consultation seulement. Le bon doit être ouvert et le signataire affecté aux visites retenues.</div>':''}
        <div class="card rep-col"><h3>${txt(o.number)}</h3>
          ${single && oneVisit ?
            (editable?'':link('Travaux et documents','work',params,'','note')) +
            link('Heures et trajets','time',params,'','time') +
            link('Pièces et services','lines',params,'','inventory'):''}
          ${link('Retour au bon','order',params,'','bon')}
        </div>
        ${history}
      </div>
    </div>`;
  });
})();

;
;(() => {

  'use strict';
  const O=window.One;
  const {db,who,office,canSee,esc,button,link,route,act,uid,today,fmtDate,money,notify,save,go,after}=O;
  const check=(ok,msg)=>{if (!ok) throw new Error(msg)};
  const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
  const card=body=>`<section class="card stack ex-card">${body}</section>`;
  const title=(txt,end='')=>`<div class="split"><h2>${txt}</h2>${end}</div>`;
  const hint=txt=>`<p class="muted ex-detail">${txt}</p>`;
  const stack=body=>`<div class="stack">${body}</div>`;
  const row=body=>`<div class="row">${body}</div>`;
  const cols=(a,b)=>`<div class="grid2 ex-cols">${stack(a)}${stack(b)}</div>`;
  const field=(label,control)=>`<label class="field">${label}${control}</label>`;
  const input=(label,key,value='',type='text',attr='')=>field(label,`<input name="${key}" type="${type}" value="${esc(value)}" ${attr}>`);
  const area=(label,key,value='')=>field(label,`<textarea name="${key}" rows="4" maxlength="1500">${esc(value)}</textarea>`);
  const select=(label,key,items,value)=>field(label,`<select name="${key}">${items.map(([id,t])=>
    `<option value="${esc(id)}"${value===id?' selected':''}>${esc(t)}</option>`).join('')}</select>`);
  const val=(root,key)=>root.querySelector('[name="'+key+'"]')?.value.trim()||'';
  const day=d=>/^(?:19|20|21)\d\d-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;
  const decimal=s=>/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(s)?Number(s.replace(',','.')):NaN;
  const numeric=(label,key,value)=>input(label,key,value,'text','inputmode="decimal" maxlength="16"');
  const pair=(a,b)=>`<div class="ex-pair">${a}${b}</div>`;
  const categories=['Essence','Repas','Hébergement','Stationnement','Matériel','Autre'];
  const lists=type=>db()[type]||[];
  const visible=r=>office() || r.userId===who().id;
  const ofUser=id=>db().users.find(u=>u.id===id)?.name||'Ancien membre';
  const nameOf=r=>r.vendor||r.subject;
  const allowOrder=id=>!id||canSee(id);
  const state={pending:'À traiter',approved:'Approuvée',returned:'À corriger',closed:'Réponse reçue'};
  const chooseOrder=id=>select('Bon associé','order',[['','Aucun bon'],...db().orders.filter(o=>canSee(o.id)).map(o=>[o.id,o.number+' · '+o.title])],id);
  function attachment(file) {
    if (!file || !O.validFile(file)) return '';
    return `<a class="ex-file" href="${esc(file.data)}" download="${esc(file.name)}">`+
      (file.type==='image/jpeg'?`<img alt="Pièce justificative" src="${esc(file.data)}">`:O.icon('pdf',30))+
      `<span>${esc(file.name)}</span>${O.icon('download',26)}</a>`;
  }
  function editCard(type,p,existing) {
    const receipt=type==='expenses';
    const item=existing||{};
    const fields=receipt?
      input('Date du reçu','date',item.date||today(),'date',`max="${today()}"`)+
      input('Fournisseur','vendor',item.vendor,'text','maxlength="100"')+
      pair(select('Catégorie','category',categories.map(c=>[c,c]),item.category),
        numeric('Total ($ CA)','amount',item.cents?(item.cents/100).toFixed(2).replace('.',','):'')):
      input('Sujet','subject','','text','maxlength="120"')+area('Suggestion','message');
    const old=existing?.file;
    after(()=>{
      const form=document.querySelector('#ex-entry');
      if (!form) return;
      const output=form.querySelector('[data-filename]');
      const files=[...form.querySelectorAll('input[type=file]')];
      files.forEach(input=>input.addEventListener('change',()=>{
        if(input.files[0]) files.filter(other=>other!==input).forEach(other=>{other.value=''});
        const selected=files.find(x=>x.files[0]);
        output.textContent=selected?selected.files[0].name:'Aucun nouveau fichier';
      }));
    });
    const start=receipt?(existing?'Corriger le reçu':'Nouvelle dépense'):'Nouvelle suggestion';
    const note=receipt?'Joignez le reçu ou indiquez la raison de son absence. Les dépenses restent séparées des factures clients.':
      'Le bureau peut répondre dans cet espace. Utilisez la dictée de votre clavier au besoin.';
    return `<section id="ex-entry" class="ex-card card stack">`+
      title(start)+fields+chooseOrder(item.orderId||p.order)+
      '<div><strong>'+(old?'Remplacer le fichier':'Photo ou PDF')+'</strong>'+
      '<div class="ex-uploads"><label class="btn ex-upload">'+O.icon('photo')+'Photo<input type="file" name="camera" accept="image/*" capture="environment"></label>'+
      '<label class="btn ex-upload">'+O.icon('import')+'Importer<input type="file" name="file" accept="image/jpeg,image/webp,image/png,application/pdf"></label></div>'+
      '<small class="muted" data-filename aria-live="polite">Aucun nouveau fichier</small></div>'+
      (old?attachment(old)+`<label class="ex-check"><input type="checkbox" name="remove">Retirer le justificatif actuel</label>`:'')+
      (receipt?input('Motif si reçu manquant','absence',item.absence,'text','maxlength="300"'):'')+
      hint(note+' Fichiers d’essai seulement, 2 Mo par fichier après conversion.')+
      button(receipt?'Enregistrer la dépense':'Transmettre au bureau','exSubmit',{type,id:item.id||''},'',receipt?'save':'send')+
      (existing ? link('Annuler',type,{},'','cancel'):'')+'</section>';
  }


  function detail(type,item,open) {
    const receipt=type==='expenses';
    const info=receipt ? esc(item.category)+' · '+esc(money(item.cents/100)) : esc(fmtDate(item.date));
    const sub=esc(ofUser(item.userId))+(receipt?' · '+esc(fmtDate(item.date)):'');
    const earlier=item.history||[];
    const o=item.orderId && canSee(item.orderId)?O.order(item.orderId):null;
    const controls=item.status==='pending' && office() ?
      area(receipt?'Note au technicien':'Réponse du bureau','response')+
      row(receipt?
        button('Approuver','exReply',{id:item.id,type,choice:'approved'},'','save')+
        button('À corriger','exReply',{id:item.id,type,choice:'returned'},'','back'):
        button('Enregistrer la réponse','exReply',{id:item.id,type,choice:'closed'},'','send')) :
      (item.status==='returned' && item.userId===who().id ? link('Corriger le reçu',type,{edit:item.id},'','rename'):'');
    return `<details class="ex-card card" ${open?'open':''}><summary><strong>${esc(nameOf(item))}</strong>`+
      `<span class="accent">${info}</span><span class="badge">${esc(state[item.status])}</span></summary>`+
      stack(hint(sub)+
       (o ? link(o.number,'order',{order:o.id},'small','bon'):'')+
       (item.message?`<p class="ex-msg">${esc(item.message)}</p>`:'')+
       (item.file?attachment(item.file):item.absence?hint('Sans reçu · '+esc(item.absence)):'')+
       earlier.map(a=>hint('Correction demandée · '+esc(a.response))).join('')+
       (item.response?`<div class="ex-msg"><b>Réponse de ${esc(ofUser(item.by))}</b><p>${esc(item.response)}</p></div>`:'')+
       controls)+'</details>';
  }
  function records(type,p) {
    const receipt=type==='expenses', available=lists(type).filter(visible);
    const existing=p.edit ? available.find(r=>r.id===p.edit && r.status==='returned' && r.userId===who().id) : undefined;
    const picked=available.find(r=>r.id===p.id);
    const rows=available.filter(r=>p.filter!=='pending'||r.status==='pending').sort((a,b)=>
      Number(b.id===picked?.id)-Number(a.id===picked?.id)||Number(b.status==='pending')-Number(a.status==='pending')||b.created.localeCompare(a.created));
    const header=title(office()?'Dossiers de l’équipe':'Mon suivi',link(p.filter==='pending'?'Tout voir':'À traiter',type,p.filter==='pending'?{}:{filter:'pending'},'small','list'));
    const total=receipt && rows.length ? hint('Total de la sélection · '+esc(money(rows.reduce((sum,r)=>sum+r.cents,0)/100))) : '';
    const list=header+total+(rows.map(item=>detail(type,item,picked?.id===item.id)).join('')||card(hint('Aucune fiche dans cette sélection.')));
    // Les fiches déjà transmises et celles retournées restent traitables.
    if (receipt && !existing) return stack(hint('Pour un nouveau reçu, utilise la photo ou la lecture automatique dans Factures.')+list);
    const form=editCard(type,p,existing);
    return picked?cols(list,form):cols(form,list);
  }
  route('expenses','Reçus de dépenses','invoices',p=>records('expenses',p));
  route('feedback','Suggestions','note',p=>records('feedback',p));

  // Demandes de pièces. Aucune donnée de cette file n’entre dans le document signé.
  const partRows=()=>lists('partRequests').filter(r=>canSee(r.orderId)&&(office()||r.by===who().id))
  const forVisit=(o,v)=>partRows().filter(r=>r.visitId===v.id&&r.orderId===o.id)
  const mayAsk=(o,v)=>!!o&&!!v&&!office()&&o.status==='open'&&canSee(o.id)&&v.orderId===o.id&&
    v.userIds.includes(who().id)&&!O.signed(o.id,v.id)
  O.partAction=(o,v)=>{
    if(!v||v.orderId!==o.id||!canSee(o.id))return ''
    const rows=forVisit(o,v), left=rows.filter(r=>!r.identification).length
    if(!rows.length&&!mayAsk(o,v))return ''
    const text=left?'Pièces à identifier · '+left:rows.length?'Suivi des pièces · '+rows.length:'Pièce introuvable'
    return link(text,'partRequests',{order:o.id,visit:v.id},'small','inventory')
  }
  const delivery=O.deliveryPanel, cancel=O.cancelPanel, balances=O.toBill
  if(delivery)O.deliveryPanel=(o,v)=>delivery(o,v)+O.partAction(o,v)
  if(cancel)O.cancelPanel=o=>partRows().some(r=>r.orderId===o.id)?'':cancel(o)
  if(balances)O.toBill=()=>{
    const n=office()?partRows().filter(r=>!r.identification).length:0
    return (n?card(title('Pièces à identifier',link(n+' à traiter','partRequests',{},'small','inventory'))):'')+balances()
  }
  const partBack=(o,v)=>link('Retour au bon','order',{order:o.id,visit:v.id},'small','back')
  const watchEditor=()=>after(()=>document.querySelectorAll('[data-part-edit]').forEach(form=>{
    for(const type of ['input','change'])form.addEventListener(type,()=>{form.dataset.dirty='1'})
  }))
  function partDetail(r){
    const o=O.order(r.orderId),v=O.visit(r.visitId),done=r.identification
    if(!o||!v||v.orderId!==o.id)return ''
    const data=done?hint('Référence confirmée · '+esc(done.reference)+' · '+esc(done.name)+' · '+esc(ofUser(done.by))):
      office()?'<div data-part-edit class="stack">'+
        input('Référence de la pièce','reference','','text','maxlength="100"')+
        input('Désignation','partName','','text','maxlength="160"')+
        button('Confirmer l’identification','partIdentify',{id:r.id},'small','save')+'</div>':
        hint('En attente de la réponse du Bureau.')
    return card(title(esc(o.number)+' · '+esc(O.client(o.clientId).name),'<span class="badge">'+(done?'Identifiée':'À traiter')+'</span>')+
      hint(esc([fmtDate(v.date),v.start,ofUser(r.by)].join(' · ')))+
      '<p><b>'+esc(r.qty)+' × '+esc(r.description||'Photo de la pièce')+'</b></p>'+
      hint('Balance · '+esc(r.scale||'Non précisée'))+attachment(r.file)+data+partBack(o,v))
  }
  route('partRequests','Pièces à identifier','inventory',p=>{
    const o=O.order(p.order),v=O.visit(p.visit)
    if(p.order&&(!v||!o||v.orderId!==o.id||!canSee(o.id))||!p.order&&!office())
      return card(hint('Visite inaccessible.'))
    const rows=(o?forVisit(o,v):partRows()).slice().sort((a,b)=>
      Number(b.id===p.id)-Number(a.id===p.id)||Number(!!a.identification)-Number(!!b.identification)||b.at.localeCompare(a.at))
    const edit=mayAsk(o,v)
    watchEditor()
    const form=edit?card(title('Pièce introuvable')+hint(esc(o.number)+' · '+esc(O.client(o.clientId).name)+' · '+esc(fmtDate(v.date)))+
      '<div class="stack" data-part-edit id="part-entry">'+area('Description ou photo de l’étiquette','description')+
      '<label class="field">Photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label>'+
      pair(input('Quantité','qty','1','number','required min="1" max="9999" step="1" inputmode="numeric"'),
        input('Balance, si connue','scale','','text','maxlength="160" list="part-scales"'))+
      '<datalist id="part-scales">'+(O.calibrations?.sheets(o)||[]).map(x=>'<option value="'+esc(x.scaleId)+'"></option>').join('')+'</datalist>'+
      button('Demander l’identification au Bureau','partAsk',{order:o.id,visit:v.id},'','save')+'</div>'+partBack(o,v)):''
    return stack(hint('Suivi interne. La signature du bon reste disponible. Le Bureau vérifie séparément le tarif, le stock et la facturation.')+
      (O.remote()?.dirty||O.remote()?.pending?hint('En attente de synchronisation.'): '')+
      (office()&&o?link('Toutes les demandes','partRequests',{},'small','list'):'')+
      form+rows.map(partDetail).join('')+(!rows.length&&!edit?hint('Aucune demande accessible.'):''))
  })
  act('partAsk',async el=>{
    const o=O.order(el.dataset.order),v=O.visit(el.dataset.visit),by=who().id,f=el.closest('#part-entry')
    const current=()=>el.isConnected&&!!f&&O.order(o?.id)===o&&O.visit(v?.id)===v&&who().id===by&&mayAsk(o,v)
    check(current(),'Rouvre le bon de ta visite.')
    const description=val(f,'description'),scale=val(f,'scale'),qty=Number(val(f,'qty'))
    const photo=f.querySelector('[name=photo]').files?.[0]
    check(description||photo,'Décris la pièce ou ajoute une photo.')
    check(Number.isInteger(qty)&&qty>0&&qty<=9999,'Vérifie la quantité.')
    check(!photo||['image/png','image/jpeg','image/webp'].includes(photo.type),'Choisis une photo de l’étiquette.')
    const file=photo?await O.readFile(photo,'',''):null
    check(current(),'La visite a changé. Rouvre le bon.')
    const record={id:uid('piece'),orderId:o.id,visitId:v.id,clientId:o.clientId,by,at:new Date().toISOString(),
      description,scale,qty,...(file?{file}:{})}
    check(!forVisit(o,v).some(r=>!r.identification&&r.qty===qty&&fold(r.description)===fold(description)&&
      fold(r.scale)===fold(scale)&&r.file?.data===file?.data),'Cette pièce est déjà en attente pour cette visite.')
    const rows=[...lists('partRequests'),record]
    check(rows.filter(r=>r.by===by).reduce((n,r)=>n+(r.file?.size||0),0)<=3*1024*1024 &&
      O.sync.localFits({...db(),partRequests:rows}),'Espace insuffisant pour la photo. Conserve plutôt une description.')
    db().partRequests=rows
    notify('Pièce à identifier · '+o.number,'partRequests',{order:o.id,visit:v.id,id:record.id},[])
    await save('Pièce à identifier · '+o.number)
    delete f.dataset.dirty
    go('order',{order:o.id,visit:v.id})
    O.toast('Demande enregistrée. Le Bureau sera avisé à la synchronisation.')
  })
  act('partIdentify',async el=>{
    const r=partRows().find(x=>x.id===el.dataset.id),f=el.closest('[data-part-edit]'),by=who().id
    const current=()=>office()&&f&&el.isConnected&&who().id===by&&r&&!r.identification&&partRows().includes(r)
    check(current(),'Demande inaccessible ou déjà traitée.')
    const reference=val(f,'reference'),name=val(f,'partName'),o=O.order(r.orderId)
    check(reference&&name,'Indique la référence et la désignation sans prix.')
    if(!await O.confirmAsk('Confirmer la pièce sans la facturer ?',o.number+' · '+r.qty+' × '+reference+' · '+name))return
    check(current(),'La demande a changé.')
    r.identification={by,at:new Date().toISOString(),reference,name}
    notify('Pièce identifiée · '+o.number,'partRequests',{order:o.id,visit:r.visitId,id:r.id},[r.by])
    await save('Pièce identifiée · '+o.number)
    delete f.dataset.dirty
    O.redraw()
  })


  const collection=type=>check(type==='expenses'||type==='feedback','Section inconnue.');
  act('exSubmit',async el=>{
    const {id,type}=el.dataset;
    collection(type);
    const root=el.closest('#ex-entry'), get=k=>val(root,k);
    const userId=who().id, orderId=get('order');
    const receipt=type==='expenses';
    const old=id?lists(type).find(r=>r.id===id && r.userId===userId && r.status==='returned'):null;
    check(receipt ? old : !id,receipt?'Ouvre un reçu à corriger ou utilise Factures.':'Suggestion invalide.');
    check(allowOrder(orderId),'Le bon associé est inaccessible.');
    const base={id:id||uid('ex'),userId,orderId,date:today(),created:new Date().toISOString(),status:'pending',response:'',file:null};
    if (receipt) {
      const date=get('date'), vendor=get('vendor'), category=get('category'), amount=get('amount');
      check(day(date) && date<=today(),'Vérifiez la date du reçu.');
      check(vendor && categories.includes(category),'Indiquez le fournisseur et la catégorie.');
      check(/^\d{1,7}(?:[.,]\d{1,2})?$/.test(amount) && decimal(amount)>0,'Entrez un montant positif avec deux décimales au plus.');
      const cents=Math.round(decimal(amount)*100);
      Object.assign(base,{date,vendor,category,cents});
      if (old) base.history=[...(old.history||[]),{response:old.response,by:old.by,at:old.at}];
    } else {
      const subject=get('subject'), message=get('message');
      check(subject && message,'Précisez le sujet et le message.');
      Object.assign(base,{subject,message});
    }
    const file=root.querySelector('[name=file]').files[0]||root.querySelector('[name=camera]').files[0];
    if (file) base.file=await O.readFile(file,'','');
    else if (old?.file && !root.querySelector('[name=remove]')?.checked) base.file=old.file;
    if (receipt && !base.file) {
      base.absence=get('absence');
      check(base.absence,'Joignez le reçu ou indiquez le motif de son absence.');
    }
    const all=lists('expenses').concat(lists('feedback')).filter(r=>r.id!==id);
    const bytes=all.concat(base).reduce((n,r)=>n+(r.file?.size||0),0);
    check(bytes<=3*1024*1024,'Les pièces des dépenses et suggestions dépassent 3 Mo. Réduisez le fichier.');
    if (receipt) {
      const duplicate=all.some(r=>r.userId===userId && r.vendor && r.date===base.date && r.cents===base.cents && fold(r.vendor)===fold(base.vendor));
      if (duplicate && !await O.confirmAsk('Un reçu du même fournisseur existe déjà.','Confirmer une autre dépense du même montant à cette date ?')) return;
    }
    check(el.isConnected && userId===who().id && allowOrder(orderId),'Le dossier a changé. Reprenez la saisie.');
    db()[type]=lists(type).filter(r=>r.id!==id).concat(base);
    const label=(receipt?'Dépense':'Suggestion')+' · '+ofUser(userId);
    notify(label,type,{id:base.id},[]);
    await save(label);
    go(type,{id:base.id});
    O.toast('Fiche enregistrée pour le bureau.');
  });
  act('exReply',async el=>{
    const {id,type,choice}=el.dataset;
    collection(type);
    const item=lists(type).find(r=>r.id===id);
    const receipt=type==='expenses';
    check(office() && item?.status==='pending' && (receipt?['approved','returned'].includes(choice):choice==='closed'),'Le dossier ne peut plus être traité.');
    const response=val(el.closest('details'),'response');
    check(response || choice==='approved','Ajoutez votre réponse avant de confirmer.');
    Object.assign(item,{by:who().id,at:new Date().toISOString(),status:choice,response});
    const msg=(receipt?'Dépense':'Suggestion')+' · '+state[choice];
    notify(msg,type,{id},[item.userId]);
    await save(msg);
    go(type,{id});
    O.toast('Réponse enregistrée.');
  });



  O.orderDate=o=>{
    if(!o||!canSee(o.id))return '';
    const model=o.equipment?.trim()||'';
    const key=JSON.stringify([o.clientId,fold(model)]);
    const history=db().deadlines;
    const date=Array.isArray(history)&&history.find(r=>r?.key===key)?.date;
    if(typeof date!=='string'||!day(date))return '';
    return card('<span data-order-date>Ancienne date saisie au Bureau · '+esc(fmtDate(date))+'</span>'+
      (model?hint(esc(model)):''));
  };

})();

;
// Suivi commercial du bureau. La conversion crée un bon, sans transfert de notes ni de prix.
;(() => {
  'use strict'
  const O = window.One
  const {act,route,db,office,who,client,order,esc,link,button,after,today,save,go,toast,confirmAsk} = O
  const page = 'opportunities'
  const stages = {new:'Nouveau contact', contacted:'En discussion', negotiation:'Négociation', won:'Convertie en bon', lost:'Fermée'}
  const open = o => ['new','contacted','negotiation'].includes(o.stage)
  const rows = () => office() ? db().opportunities || [] : []
  const due = o => open(o) && o.due <= today()
  const owners = () => db().users.filter(u => u.role === 'bureau' && u.active !== false)
  const owner = o => owners().find(u => u.id === o.ownerId)
  const name = c => [c.name,c.site].filter(Boolean).join(' · ')
  const company = o => name(client(o.clientId))
  const fold = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ')
  const duplicate = x => rows().some(o => o.id !== x.id && open(o) && o.clientId === x.clientId && fold(o.title) === fold(x.title))
  const amount = o => o.cents === null ? 'Valeur à préciser' : esc(O.money(o.cents / 100))
  const options = (pairs,id) => pairs.map(([k,v]) =>
    '<option value="'+esc(k)+'"'+(k===id?' selected':'')+'>'+esc(v)+'</option>').join('')
  const all = () => link('Toutes les opportunités',page,{},'small ghost','list')
  const current = id => rows().find(x => x.id === id)
  const problem = msg => toast(msg,'error')
  const status = o => '<span class="badge op-'+o.stage+'">'+stages[o.stage]+'</span>'
  function summary(o) {
    const person = owner(o) || db().users.find(u => u.id === o.ownerId)
    const subtitle = open(o)
      ? '<span class="'+(due(o)?'accent':'muted')+'">Suivi · '+esc(O.fmtDate(o.due))+'</span>'
      : '<span class="muted">'+(o.orderId?esc(order(o.orderId).number):'Sans bon')+'</span>'
    return '<div class="stack op-summary"><div class="split">'+status(o)+'<strong>'+amount(o)+'</strong></div>'+
      '<div><h3>'+esc(o.title)+'</h3><p>'+esc(company(o))+'</p></div>'+
      '<div class="split">'+subtitle+'<small class="muted">'+esc(person?.name)+'</small></div>'+
      (open(o) && !owner(o) ? '<p class="warn">Responsable à remplacer</p>' : '')+'</div>'
  }

  function listing(p) {
    const list = [...rows()].sort((a,b) => Number(open(b))-Number(open(a)) ||
      (open(a) ? a.due.localeCompare(b.due) : b.updatedAt.localeCompare(a.updatedAt)))
    const count = list.filter(open).length, pending = list.filter(due).length
    const filters = [['','Toutes'],['open','En cours'],['due','À relancer'],['mine','Mes suivis'],...Object.entries(stages)]
    // Conserver la recherche lors d’une actualisation de la liste par le serveur.
    const previous = document.querySelector('.op-search')
    const sameScreen = previous?.dataset.source === location.hash
    const filter = sameScreen ? previous.querySelector('select').value : p.filter
    const term = sameScreen ? previous.querySelector('input').value : ''
    after(() => {
      const query = document.querySelector('#op-query'), stage = document.querySelector('#op-filter')
      const results = document.querySelector('#op-results')
      const show = () => {
        // Un filtre n’est pas une saisie à enregistrer.
        delete stage.dataset.teamEdit
        const search = fold(query.value), k = stage.value
        const found = list.filter(o => {
          if (k==='open' && !open(o) || k==='due' && !due(o) ||
              k==='mine' && (!open(o) || o.ownerId!==who().id) || Object.hasOwn(stages,k) && o.stage!==k) return false
          return fold([company(o),o.title,owner(o)?.name,order(o.orderId)?.number].join(' ')).includes(search)
        })
        results.innerHTML = found.map(o => '<a class="card op-item" href="'+esc(O.hash(page,{id:o.id}))+'">'+
          summary(o)+'<span class="op-more" aria-hidden="true">›</span></a>').join('') ||
          '<p class="empty">'+(list.length?'Aucune opportunité pour cette recherche.':'Crée une opportunité pour suivre une demande avant d’ouvrir un bon.')+'</p>'
      }
      query.addEventListener('input',show)
      stage.addEventListener('input',show)
      stage.addEventListener('change',show)
      show()
    })
    return '<div class="stack"><div class="split"><div><h2>'+count+' en cours</h2><p class="accent">'+pending+' à relancer</p></div>'+
      link('Nouvelle opportunité',page,{new:1},'','add')+'</div>'+
      '<div class="op-search" data-source="'+esc(location.hash)+'"><input id="op-query" type="search" aria-label="Rechercher une opportunité" value="'+esc(term)+'" placeholder="Client, projet, responsable ou bon">'+
      '<select aria-label="Filtrer les opportunités" id="op-filter">'+options(filters,filter)+'</select></div>'+
      '<div class="grid2" id="op-results"></div></div>'
  }

  const dirty = () => document.querySelector('#op-edit[data-dirty]')
  const previousGuard = O.guard
  O.guard = () => {
    if (previousGuard?.() === false) return false
    const form = dirty()
    if (!form) return true
    if (!window.confirm('Quitter sans enregistrer cette opportunité ?')) return false
    delete form.dataset.dirty
    return true
  }
  window.addEventListener('beforeunload',e => {
    if (dirty()) { e.preventDefault(); e.returnValue='' }
  })
  const requestById = id => office() && (db().equipmentRequests || []).find(r => r.id===id && r.clientId && client(r.clientId))
  const linkedTo = id => rows().find(o => o.requestIds?.includes(id))
  const eligible = (o,r) => o && r && open(o) && o.clientId===r.clientId
  const requestTitle = r => (r.spec.type || 'Demande de soumission')+' · '+O.fmtDate(r.date)+' · Qté '+r.qty
  const requestLink = r => link(requestTitle(r),'quotes',{equipment:r.id},'small ghost','price')
  function requestActions(r) {
    if (!office() || !r.clientId) return ''
    const existing = linkedTo(r.id)
    if (existing) return link('Ouvrir le suivi · '+existing.title,page,{id:existing.id},'small','opportunities')
    return (rows().some(o=>eligible(o,r)) ? link('Rattacher à un suivi existant',page,{rattacher:r.id},'small','opportunities') : '')+
      link('Créer un suivi commercial',page,{new:'1',demande:r.id},'small','add')
  }
  function chooseOpportunity(id) {
    const r = requestById(id)
    if (!r) return '<p class="empty">Demande sans fiche client ou introuvable.</p>'+all()
    if (linkedTo(id)) return requestActions(r)
    const choices = rows().filter(o=>eligible(o,r))
    return '<section class="stack" data-revision="'+db().revision+'"><h2>'+esc(company(r))+'</h2>'+requestLink(r)+
      '<p>Choisis le suivi en cours pour cette demande.</p>'+
      (choices.map(o=>'<div class="card stack">'+summary(o)+
        button('Rattacher à ce suivi','opAttach',{id:o.id,demande:id},'small','opportunities')+'</div>').join('') ||
        '<p class="empty">Aucun suivi en cours pour ce client.</p>')+
      link('Créer un suivi commercial',page,{new:'1',demande:id},'small','add')+'</section>'
  }
  act('opAttach', async el => {
    if (!fresh(el)) return
    const {id,demande} = el.dataset, actor = who().id
    const r = requestById(demande), o = current(id)
    const available = () => O.current().params.rattacher===demande && who().id===actor &&
      current(id)===o && requestById(demande)===r && eligible(o,r) && !linkedTo(demande)
    if (!available()) return problem('Demande déjà rattachée ou suivi indisponible.')
    if (!await confirmAsk('Rattacher la demande à ce suivi ?',company(o)+' · '+o.title+' — '+requestTitle(r))) return
    if (!fresh(el)) return
    if (!available()) return problem('Le suivi a changé. Rouvre la demande.')
    ;(o.requestIds ||= []).push(demande)
    o.updatedAt = new Date().toISOString()
    await save('Demande rattachée · '+o.title)
    go(page,{id})
    toast('Demande rattachée au suivi.')
  })
  function editor(p,o) {
    const clients = db().clients.map(c => [c.id,name(c)]).sort((a,b) => a[1].localeCompare(b[1],'fr-CA'))
    if (!clients.length) return '<section class="stack"><p>Aucune compagnie synchronisée depuis Étalonnage.</p>'+all()+'</section>'
    const request = !o && p.demande ? requestById(p.demande) : null
    if (!o && p.demande && !request) return '<p class="empty">Demande sans fiche client ou introuvable.</p>'+all()
    if (request && linkedTo(request.id)) return requestActions(request)
    const selected = o?.clientId || request?.clientId || p.client || ''
    const assigned = owners().map(u => [u.id,u.name])
    if (o && !owner(o)) assigned.unshift(['','Choisir un responsable actif'])
    const estimate = o?.cents == null ? '' : (o.cents / 100).toFixed(2).replace('.',',')
    after(() => {
      const form = document.querySelector('#op-edit')
      form.addEventListener('input',() => { form.dataset.dirty='1' })
      form.addEventListener('submit',e => {
        e.preventDefault()
        form.querySelector('[data-act="opSave"]').click()
      })
    })
    return '<form id="op-edit" class="card stack op-panel" data-revision="'+db().revision+'"><div class="split"><h2>'+
      (o?'Modifier le suivi':'Nouvelle opportunité')+'</h2>'+'</div>'+
      (request ? '<p>Demande à rattacher · '+esc(requestTitle(request))+'</p>' : '')+
      '<label class="field">Compagnie et site<select name="client" required'+(request || o?.requestIds?.length?' disabled':'')+'>'+
      options([['','Choisir une compagnie'],...clients],selected)+'</select></label>'+
      '<label class="field">Projet<input name="title" required maxlength="130" value="'+esc(o?.title||request?.spec?.type?.slice(0,130))+'" placeholder="Remplacement de la balance du quai"></label>'+
      '<div class="op-pair"><label class="field">Étape<select name="stage">'+
      options(Object.entries(stages).filter(([stage])=>open({stage})),o?.stage)+'</select></label>'+
      '<label class="field">Valeur estimée en $ CA (facultatif)<input name="estimate" inputmode="decimal" value="'+estimate+'" placeholder="0,00"></label>'+
      '<label class="field">Responsable du bureau<select name="owner" required>'+options(assigned,o?.ownerId || who().id)+'</select></label>'+
      '<label class="field">Prochain suivi<input type="date" name="due" required value="'+esc(o?.due || today())+'"></label></div>'+
      '<label class="field">Notes du bureau (facultatif)<textarea rows="3" name="note" maxlength="1800">'+esc(o?.note)+'</textarea></label>'+
      '<div class="row">'+button(request?'Créer et rattacher la demande':'Enregistrer','opSave',{demande:request?.id},'','save')+link('Annuler',page,o?{id:o.id}:{},'ghost','cancel')+'</div></form>'
  }
  function detail(o) {
    const id = o.id
    const follow = '<div class="row">'+link('Modifier le suivi',page,{id,edit:1},'','rename')+
      link('Demander une soumission','quotes',{equipment:'new',op:o.id},'small','price')+
      (owner(o) ? button('Créer le bon','opConvert',{id},'','bon') : '')+'</div>'+
      '<details class="op-close"><summary>Fermer sans créer de bon</summary><label class="field">Motif de fermeture'+
      '<input id="op-reason" maxlength="300" placeholder="Projet annulé"></label>'+button('Fermer l’opportunité','opClose',{id},'danger','close')+'</details>'
    const linked = o.orderId && order(o.orderId)
    const result = linked ? '<div class="row">'+link('Ouvrir '+linked.number,'order',{order:linked.id},'','bon')+
      link('Soumissions du bon','quotes',{order:linked.id},'','price')+'</div>' :
      '<div class="stack"><p>Motif de fermeture · '+esc(o.reason)+'</p>'+button('Rouvrir le suivi','opReopen',{id},'','back')+'</div>'
    return '<div class="stack op-panel">'+all()+'<section class="card stack" id="op-detail" data-revision="'+db().revision+'">'+
      summary(o)+link('Fiche client','client',{client:o.clientId},'small ghost','users')+
      (o.note ? '<div><h3>Notes du bureau</h3><p class="op-note">'+esc(o.note)+'</p></div>':'')+
      (o.requestIds?.length ? '<div class="stack"><h3>Demandes de soumission</h3>'+
        o.requestIds.map(requestById).filter(Boolean).map(requestLink).join('')+'</div>' : '')+
      '<hr>'+(open(o) ? follow : result)+'</section></div>'
  }
  route(page,'Opportunités','opportunities',p => {
    if (!office()) return '<p class="empty">Accès réservé au bureau.</p>'
    if (p.rattacher) return chooseOpportunity(p.rattacher)
    const o = current(p.id)
    if (p.id && !o) return '<p class="empty">Opportunité introuvable.</p>'+all()
    if (o) return p.edit==='1' && open(o) ? editor(p,o) : detail(o)
    return p.new==='1' ? editor(p) : listing(p)
  })

  function fresh(el) {
    const section = el.closest('[data-revision]')
    if (office() && el.isConnected && section && Number(section.dataset.revision)===db().revision && O.current().name===page) return true
    problem('Le dossier a changé. Rouvre l’opportunité.')
    return false
  }
  act('opSave', async el => {
    if (!fresh(el)) return
    const form = el.closest('form')
    if (!form?.reportValidity()) return
    const p = O.current().params, old = current(p.id)
    if (p.id ? !old || !open(old) : p.new!=='1') return
    const get = k => form.elements.namedItem(k).value.trim()
    const raw = get('estimate').replace(',','.')
    if (raw && !/^\d{1,12}(?:\.\d{1,2})?$/.test(raw)) return problem('Saisis un montant positif avec au plus deux décimales.')
    const [whole,fraction=''] = raw.split('.')
    const o = {id:old?.id || O.uid('op'), clientId:get('client'), title:get('title'), stage:get('stage'), ownerId:get('owner'),
      due:get('due'), note:get('note'), cents:raw ? Number(whole)*100 + Number(fraction.padEnd(2,'0')) : null,
      orderId:'',reason:'',updatedAt:new Date().toISOString()}
    if (!o.title || !client(o.clientId) || !owner(o) || !open(o) || !/^\d{4}-\d{2}-\d{2}$/.test(o.due))
      return problem('Précise le projet, le client, le suivi et son responsable.')
    if (old?.requestIds?.length && o.clientId!==old.clientId)
      return problem('Le suivi doit rester associé au client de la demande.')
    if (!old && (p.demande || el.dataset.demande)) {
      const r = requestById(p.demande)
      if (!r || r.id!==el.dataset.demande || !eligible(o,r) || linkedTo(r.id))
        return problem('Demande indisponible, déjà rattachée ou associée à un autre client.')
      o.requestIds = [r.id]
    }
    if (duplicate(o)) return problem('Un suivi du même nom est déjà ouvert pour ce client.')
    if (old) Object.assign(old,o)
    else (db().opportunities ||= []).push(o)
    await save((old?'Suivi modifié':'Opportunité créée')+' · '+o.title)
    delete form.dataset.dirty
    go(page,{id:o.id})
    toast(old?'Suivi enregistré.':'Opportunité enregistrée.')
  })
  async function decide(el,next) {
    const id = el.dataset.id, o = current(id)
    if (!fresh(el) || O.current().params.id !== id || !o || o.orderId) return
    const reopen = next==='contacted', convert = next==='won'
    if (reopen ? o.stage!=='lost' : !open(o)) return
    if (reopen && duplicate(o)) return problem('Ce client a déjà un suivi ouvert du même nom.')
    if (convert && !owner(o)) return problem('Choisis un responsable actif avant de créer le bon.')
    const reason = next==='lost' ? document.querySelector('#op-reason').value.trim() : ''
    if (next==='lost' && !reason) return problem('Précise le motif de fermeture.')
    const number = convert ? O.nextOrderNumber() : ''
    const title = convert ? 'Créer '+number+' à planifier ?' : reopen ? 'Rouvrir le suivi ?' : 'Fermer cette opportunité ?'
    const info = convert ? 'Seuls le client et le titre passent au bon. Aucune facturation.' :
      reopen ? 'Le prochain suivi sera fixé à aujourd’hui.' : reason
    if (!await confirmAsk(title,company(o)+' · '+o.title+' — '+info)) return
    if (!fresh(el) || current(id)!==o) return
    if (convert) {
      o.orderId = O.uid('bt')
      db().orders.push({id:o.orderId,number,clientId:o.clientId,title:o.title,description:'',equipment:'',
        priority:'Normale',location:'Site',created:today(),createdBy:who().id,status:'open'})
    }
    if (reopen) {
      o.due = today()
      if (!owner(o)) o.ownerId=who().id
    }
    Object.assign(o,{stage:next,reason,updatedAt:new Date().toISOString()})
    await save('Opportunité · '+o.title+' · '+(number || reason || 'Suivi rouvert'))
    if (convert) go('order',{order:o.orderId})
    else O.redraw()
    toast(convert ? number+' créé. Ajoute une visite pour l’attribuer.' : reopen ? 'Suivi rouvert.' : 'Opportunité fermée.')
  }
  act('opClose', el => decide(el,'lost'))
  act('opConvert', el => decide(el,'won'))
  act('opReopen', el => decide(el,'contacted'))
  O.opportunities = {
    requestActions,
    dueCount: () => rows().filter(due).length,
    orderLink(id) {
      const o = id && rows().find(x => x.orderId===id)
      return o ? link('Opportunité',page,{id:o.id},'small','opportunities') : ''
    }
  }
})()

;
/* Réglages partagés de l’équipe. Aucun effet sur les tarifs ni les approbations. */
;(() => {
  'use strict'
  const O = window.One
  const {db, office, who, esc, link, icon, button, act, save, redraw, toast} = O
  const defaults = Object.freeze({notice:'', contact:'', serviceCopyEmail:'', weeklyReminder:0})
  const values = () => ({...defaults,...db().settings.team})

  function notice() {
    const {notice,contact} = values()
    if (!notice && !contact) return ''
    return '<section class="card" style="margin-bottom:14px" data-team-notice>' +
      '<div class="row">'+icon('bell',26)+'<h2>Message du bureau</h2></div>' +
      (notice ? '<p style="white-space:pre-wrap;margin-top:8px">'+esc(notice)+'</p>' : '') +
      (contact ? '<p class="accent">Contact · '+esc(contact)+'</p>' : '') +
      '</section>'
  }

  function panel() {
    const current = values()
    if (!office()) {
      return notice() + (current.weeklyReminder ? '<p class="muted" style="margin-bottom:14px">Rappel dans Mes heures à partir de ' +
        esc(current.weeklyReminder) + ' h par semaine.</p>' : '')
    }
    const links = [
      ['Répartition','plan','deadline'],
      ['Clients et ententes','clients','folder'], ['Approbations','approvals','history'],
      ['Catalogue et tarifs','catalog','price'], ['Nouvelle pièce ou service','newItem','add'],
      ['Inventaire','inventory','inventory'],
      ['Opportunités','opportunities','opportunities'], ['Soumissions','quotes','price'],
      ['Facturation','invoices','invoices'],
      ...(O.canOpenDeadlines?.()===true ? [['Échéance','due','deadline']] : [])
    ]
    return '<section class="columns" style="margin-bottom:18px">' +
      '<div class="card stack" id="team-settings" data-author="'+esc(who().id)+'">' +
        '<div class="row">'+icon('settings',33)+'<h2>Réglages de l’équipe</h2></div>' +
        '<label class="field">Consigne pour Ma journée et Horaire' +
          '<textarea id="team-notice" maxlength="400" rows="3" placeholder="Message pour tous les techniciens">'+esc(current.notice)+'</textarea></label>' +
        '<label class="field">Contact du bureau' +
          '<input id="team-contact" maxlength="100" placeholder="Nom et coordonnées" value="'+esc(current.contact)+'"></label>' +
        '<label class="field">Copie des bons signés · Samuel' +
          '<input id="team-receipt-copy" type="email" maxlength="254" placeholder="Courriel professionnel" value="'+esc(current.serviceCopyEmail)+'"></label>'+
        '<label class="field">Rappel dans Mes heures (heures par semaine)' +
          '<input id="team-reminder" type="number" min="0" max="40" step="1" inputmode="numeric" placeholder="Désactivé" ' +
            'aria-describedby="team-help" value="'+esc(current.weeklyReminder || '')+'"></label>' +
        '<small id="team-help" class="muted">De 1 à 40 h. Laisse vide pour désactiver le rappel. Le calcul des heures supplémentaires reste inchangé.</small>' +
        button('Enregistrer les réglages','teamSettingsSave',{},'','save') +
      '</div>' +
      '<nav class="card stack" aria-label="Gestion du bureau"><h2>Gestion du bureau</h2>' +
        '<div class="grid2">'+links.map(([text,path,img])=>link(text,path,{},'small',img)).join('')+'</div>' +
        '<small class="muted">Pour modifier un tarif, ouvre la fiche de la pièce ou du service dans le catalogue.</small>' +
      '</nav></section>'
  }

  const read = (box,key='value') => ({
    notice:box.querySelector('#team-notice')[key].trim(),
    contact:box.querySelector('#team-contact')[key].trim(),
    serviceCopyEmail:box.querySelector('#team-receipt-copy')[key].trim(),
    weeklyReminder:Number(box.querySelector('#team-reminder')[key])
  })
  const same = (a,b) => Object.keys(defaults).every(k=>a[k]===b[k])
  const dirty = () => {
    const box=document.getElementById('team-settings')
    return !!box && (!same(read(box),read(box,'defaultValue')) ||
      !box.querySelector('#team-reminder').validity.valid)
  }
  const previousGuard=O.guard
  O.guard=() => previousGuard?.()!==false && (!dirty() || window.confirm('Quitter sans enregistrer les réglages de l’équipe ?'))
  window.addEventListener('beforeunload', e=>{
    if (dirty()) { e.preventDefault(); e.returnValue='' }
  })

  // Si un autre poste change la même consigne pendant la saisie, ne pas l’écraser.
  act('teamSettingsSave',async el=>{
    const box=el.closest('#team-settings')
    if (!office() || !box?.isConnected || box.dataset.author!==who().id)
      return toast('Seul le bureau peut modifier ces réglages.','error')
    if (!same(read(box,'defaultValue'),values()))
      return toast('Les réglages ont changé. Rouvre la page avant de les modifier.','error')
    const next=read(box)
    if (!box.querySelector('#team-reminder').checkValidity() || !Number.isInteger(next.weeklyReminder) ||
        next.weeklyReminder<0 || next.weeklyReminder>40)
      return toast('Saisis un nombre entier de 1 à 40, ou laisse vide.','error')
    if(!box.querySelector('#team-receipt-copy').reportValidity() ||
       next.serviceCopyEmail&&!/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/u.test(next.serviceCopyEmail))
      return toast('Vérifie le courriel professionnel de Samuel.','error')
    if (next.notice.length>400 || next.contact.length>100)
      return toast('Utilise au plus 400 caractères pour la consigne et 100 pour le contact.','error')
    if (same(next,values())) return toast('Les réglages sont déjà à jour.')
    db().settings.team=next
    await save('Réglages de l’équipe mis à jour')
    redraw()
    toast('Réglages enregistrés.')
  })
  O.settings=Object.freeze({values,notice,panel,dirty})
})()

;
// Le suivi se fait avec un reçu d’Étalonnage et le repère de la balance.
// Les anciens PDF restent lisibles. Aucune copie ne passe dans un nouveau bon.
;(() => {
  'use strict'
  const O=window.One
  const {db,esc,office,who,order,visit,act,save,redraw,confirmAsk,button,toast}=O
  const field=id=>document.getElementById('one-'+id)
  const flat=o=>(db().billingLines||[]).find(l=>l.orderId===o.id && l.ref==='CDQ-CAL-FLAT')
  const editable=o=>office()&&!['closed','cancelled'].includes(o.status)&&!db().invoices.some(i=>i.orderId===o.id)
  const status=r=>r.conformity==='nonconforming'?'Non conforme':r.conformity==='conforming'?'Conforme':'Historique'
  function sheets(o){
    const all=db().visits.filter(v=>v.orderId===o.id).flatMap(v=>(v.calibrations||[]).map(r=>({...r,visitId:v.id})))
    const previous=db().attachments.filter(a=>a.orderId===o.id&&a.scaleId).map(a=>({scaleId:a.scaleId,visitId:a.visitId}))
    return [...previous,...all]
  }
  function deferred(o){
    return db().visits.filter(v=>v.orderId===o.id).flatMap(v=>(v.work?.deferred||[]).map(r=>({...r,visitId:v.id})))
  }
  function missing(o){
    if(o?.kind!=='calibration'||o.status==='cancelled')return ''
    const n=o.scaleCount-sheets(o).length-deferred(o).length
    return n>0?'Balances à confirmer dans Étalonnage · '+n:''
  }
  function settlement(o){
    if(!office()||o.kind!=='calibration')return null
    const line=flat(o), receipts=sheets(o), count=receipts.length
    const duplicate=['scaleId','reportId','serial'].some(k=>{
      const ids=receipts.map(r=>r[k]).filter(Boolean)
      return new Set(ids).size!==ids.length
    })
    const included=line?.included??null, unit=line?.extraPrice??null
    const extras=included===null?null:Math.max(0,count-included)
    const validRate=n=>Number.isFinite(n)&&n>=0&&n<=999999&&Math.abs(n*100-Math.round(n*100))<1e-7
    const blocked=duplicate||!line||!validRate(line.price)||!line.price||!Number.isInteger(included)||included<0||
      included>999999||(extras>0&&!validRate(unit))
    const cents=blocked?null:extras?extras*Math.round(unit*100):0
    return {count,included,extras,unit,blocked,delta:blocked?null:cents/100,
      total:blocked?null:(Math.round(line.price*100)+cents)/100}
  }
  // Lecture seule. Une visite peut avoir été signée après la saisie du forfait.
  // Le montant estimé ne crée aucune ligne dans le bon ou dans une préparation.
  function supplement(o,t,previous){
    if(!office()||o.kind!=='calibration'||o.noBill||!['review','approved','closed'].includes(o.status)||
      !t||t.blocked||!t.extras||(db().billingLines||[]).some(l=>l.orderId===o.id&&l.ref==='CDQ-CAL-EXTRA'))return null
    const line=flat(o)
    if(!line)return null
    const prior=previous.find(l=>l.ref==='CDQ-CAL-EXTRA')
    return {id:prior?.id||'estimate-'+line.id,ref:'CDQ-CAL-EXTRA',orderId:o.id,clientId:o.clientId,
      visitId:line.visitId,name:'Balances supplémentaires',detail:t.included+' comprises au forfait',
      ugs:'CDQ-CAL-EXTRA',qty:t.extras,unit:'chaque',price:t.unit,date:line.date,version:'excess',
      extra:true,projected:true}
  }
  // Préparation déclenchée seulement avec une tarification autorisée au Bureau.
  // Une ligne déjà facturée ou un forfait déjà signé n'est jamais réécrit.
  function refresh(o){
    if(!editable(o)||o.kind!=='calibration')return
    const line=flat(o), t=settlement(o), rows=db().billingLines||[]
    const index=rows.findIndex(l=>l.orderId===o.id&&l.ref==='CDQ-CAL-EXTRA')
    if(t.blocked||!t.extras||!['review','approved'].includes(o.status)){
      if(index>=0)rows.splice(index,1)
      return
    }
    const before=rows[index]
    if(before && before.qty===t.extras && before.price===t.unit && before.visitId===line.visitId)return
    const next={id:before?.id||O.uid('sup'),ref:'CDQ-CAL-EXTRA',orderId:o.id,clientId:o.clientId,
      visitId:line.visitId,name:'Balances supplémentaires',detail:t.included+' comprises au forfait',
      ugs:'CDQ-CAL-EXTRA',qty:t.extras,unit:'chaque',price:t.unit,date:line.date,version:'excess',
      extra:true,at:new Date().toISOString(),by:who().id}
    if(index<0)rows.push(next)
    else rows[index]=next
  }
  function panel(o,v){
    if(o.kind!=='calibration'||!v||v.orderId!==o.id)return ''
    const rows=sheets(o), count=rows.length
    const canLink=o.status==='open'&&!O.signed(o.id,v.id)&&(office()||v.userIds.includes(who().id))
    const line=office()&&flat(o), t=office()&&settlement(o)
    const rates=editable(o)&&O.commerceReady?.()
    const check=canLink&&v.calibrations?.length
    if(check){
      const actor=who().id
      O.after(()=>refreshLinked3078(o,v,actor))
    }
    const recap=rows.map(r=>'<li>'+esc(r.scaleId)+' · '+(check&&r.visitId===v.id&&r.reportId?'Résultat inscrit · ':'')+status(r)+' · '+esc(O.fmtDate(visit(r.visitId)?.date||v.date))+
      (r.revision?' · rév. '+r.revision:'')+'</li>').join('')
    const skipped=deferred(o),remainder=Math.max(0,o.scaleCount-count-skipped.length)
    const postponed=skipped.map(r=>'<li>'+esc(r.scaleId)+' · '+esc(r.reason)+
      (canLink&&r.visitId===v.id?button('Reprendre','calResume',{scale:r.scaleId},'small','back'):'')+'</li>').join('')
    const progress=count+(o.status==='open'&&!O.signed(o.id,v.id)?' au bon':' confirmée'+(count===1?'':'s'))+
      ' · '+o.scaleCount+' annoncée'+(o.scaleCount===1?'':'s')
    return '<div class="card stack" id="one-mandate" data-visit="'+esc(v.id)+'"><div class="split"><strong>Balances du bon</strong><span class="badge">'+progress+'</span></div>'+
      (check?'<small id="one-linked-status" role="status">Vérification des reçus sur cet appareil…</small>':'')+
      (recap?'<details><summary>Résultats par visite</summary><ul>'+recap+'</ul></details>':'')+
      (postponed?'<details open><summary>'+skipped.length+' reportée(s) · hors du décompte facturable</summary><ul>'+postponed+'</ul></details>':'')+
      (canLink&&remainder?'<details><summary>Justifier une balance non faite</summary><div class="stack">'+
        '<label class="field">Repère ou numéro de série<input id="one-skip-scale" maxlength="160"></label>'+
        '<label class="field">Motif visible par le client<textarea id="one-skip-reason" maxlength="360"></textarea></label>'+
        button('Inscrire le report','calDefer',{},'small','save')+'</div></details>':'')+
      (canLink&&!remainder?O.link('Continuer vers les travaux','work',{order:o.id,visit:v.id},'primary','report'):'')+
      (canLink?'<small>Enregistre le rapport final dans Étalonnage, puis confirme la balance de cette visite. Le PDF reste dans CDQ Drive.</small>'+
        button('Étalonnage du client','oneCompany',{},'','etal')+
        button('Relever les résultats enregistrés','calReceipts',{},'','list')+
        '<div id="one-receipts" class="stack" aria-live="polite"></div>':'')+
      (editable(o)&&!rates?'<small>Forfait en lecture seule. La tarification du Bureau doit être activée sur le serveur.</small>':'')+
      (rates||line?'<details><summary>Forfait du Bureau · avant taxes</summary><div class="stack">'+
        (rates?'<div class="stack" id="one-rates"><label class="field">Montant négocié en CAD<input id="one-flat" inputmode="decimal" value="'+esc(line?.price??'')+'"></label>'+
          '<label class="field">Balances incluses dans l’entente<input id="one-included" inputmode="numeric" value="'+esc(line?.included??'')+'"></label>'+
          '<label class="field">Tarif par balance supplémentaire<input id="one-extra" inputmode="decimal" value="'+esc(line?.extraPrice??'')+'" placeholder="À confirmer"></label>'+
          button('Enregistrer le forfait','calFlat',{},'','save')+'</div>':esc(O.money(line.price)))+
        (t.blocked?'<small class="warn">Vérifie le forfait, la quantité incluse et le tarif des suppléments.</small>':
          '<strong>Estimation interne · '+(t.extras?t.extras+' × '+esc(O.money(t.unit))+' = '+esc(O.money(t.delta)):'Aucun supplément')+
          ' · Total '+esc(O.money(t.total))+'</strong>')+
        '<small>Les montants restent au Bureau. La réparation exige un autre bon.</small></div></details>':'')+'</div>'
  }
  function current(){
    const {order:oid,visit:vid}=O.current().params
    const o=order(oid),v=visit(vid||field('mandate')?.dataset.visit)
    if(!o||!O.canSee(oid)||o.kind!=='calibration'||!v||v.orderId!==oid)throw Error('Rouvre la visite.')
    return {o,v}
  }
  const valid=(o,v,actor,el)=>el.isConnected && O.current().name==='order' && who().id===actor &&
    o.status==='open' && order(o.id)===o && visit(v.id)===v && O.canSee(o.id) &&
    !O.signed(o.id,v.id) && (office()||v.userIds.includes(actor)) && field('mandate')?.dataset.visit===v.id
  const receipts=(v,id)=>parent.CDQOneQualification.calibrationReceipts(window,v.id,id)
  async function linkedChecks3078(v){
    let timer
    try{
      if(!v?.id||!visit(v.id)?.calibrations?.length)return []
      return await Promise.race([
        parent.CDQOneQualification.calibrationReceipts(window,v.id,'',true),
        new Promise(resolve=>{timer=setTimeout(()=>resolve([]),1500)})
      ])
    }catch{return []}
    finally{if(timer!==undefined)clearTimeout(timer)}
  }
  const pendingChecks=new WeakMap()
  async function refreshLinked3078(o,v,actor){
    const box=field('linked-status')
    if(!box||!valid(o,v,actor,box))return
    const flight=linkedChecks3078(v)
    pendingChecks.set(box,flight)
    const checks=await flight
    if(field('linked-status')!==box||pendingChecks.get(box)!==flight||!valid(o,v,actor,box))return
    const notes=[]
    for(const row of checks){
      if(row.state==='deleted')notes.push(row.scaleId+' · Suppression confirmée sur cet appareil. Restaure le rapport dans Étalonnage avant de relever les résultats.')
      if(row.state==='newer')notes.push(row.scaleId+' · Rév. '+row.localRevision+' disponible. Relève les résultats pour actualiser la révision '+row.revision+' du bon.')
      if(row.state==='pending')notes.push(row.scaleId+' · Synchronisation en attente. Vérifie les tâches dans Étalonnage.')
    }
    if(!checks.length||checks.some(row=>row.state==='unknown'))
      notes.push('Certains reçus sont à vérifier sur cet appareil. Les résultats inscrits au bon sont conservés.')
    box.className=notes.length?'warn':''
    box.textContent=notes.join(' ')||'Les révisions de cette visite correspondent aux reçus sur cet appareil.'
  }
  async function defer(el,remove){
    const {o,v}=current(),actor=who().id
    if(!valid(o,v,actor,el))throw Error('Cette visite n’est plus modifiable.')
    const scaleId=remove?el.dataset.scale:field('skip-scale').value.trim().normalize('NFC').toUpperCase()
    const reason=remove?'':field('skip-reason').value.trim()
    if(!scaleId||scaleId.length>160||(!remove&&(!reason||reason.length>360)))throw Error('Inscris le repère et le motif du report.')
    const list=v.work?.deferred||[]
    if(remove?!list.some(x=>x.scaleId===scaleId):!missing(o)||[...deferred(o),...sheets(o)].some(x=>x.scaleId===scaleId||x.serial===scaleId))
      throw Error('Vérifie le repère et le décompte. Cette balance est déjà traitée ou la liste a changé.')
    if(!await confirmAsk(remove?'Remettre cette balance à faire ?':'Reporter cette balance sans la compter comme étalonnée ?',scaleId+(reason?' · '+reason:'')))return
    if(!valid(o,v,actor,el))throw Error('Rouvre la visite pour vérifier les résultats.')
    v.work||={equipment:o.equipment||'',po:o.po||''}
    v.work.deferred=remove?list.filter(x=>x.scaleId!==scaleId):list.concat({scaleId,reason,by:actor,at:new Date().toISOString()})
    if(!v.work.deferred.length)delete v.work.deferred
    await save((remove?'Reprise':'Report')+' de la balance '+scaleId+' · '+o.number)
    redraw()
  }
  act('calDefer',el=>defer(el,false))
  act('calResume',el=>defer(el,true))
  const checkingReceipts=new WeakSet()
  async function showReceipts(el,refresh){
    const {o,v}=current(), actor=who().id, box=field('receipts')
    if(!box||!valid(o,v,actor,el)||el.disabled||checkingReceipts.has(box))return
    const here=()=>field('receipts')===box&&valid(o,v,actor,box)
    el.disabled=true
    checkingReceipts.add(box)
    const more=remaining=>button(remaining?'Vérifier les résultats suivants':'Actualiser depuis CDQ Drive','calRefresh',{},'small','list')
    try {
      box.textContent=refresh?'Vérification des rapports dans CDQ Drive…':'Lecture des confirmations de cet appareil…'
      let note='',remaining=0
      if(refresh){
        const result=await parent.CDQOneQualification.calibrationReceipts(window,v.id,'',false,true)
        if(!here())return
        remaining=result.remaining
        note='<small>'+esc(result.added?'Résultats récupérés ou actualisés · '+result.added+'. ':'Aucun nouveau résultat. ')+
          (result.unverified?esc(result.unverified+' rapport(s) à vérifier dans Étalonnage. '):'')+
          (remaining?esc(remaining+' à vérifier. '):'')+'Aucune balance ajoutée au bon.</small>'
      }
      const rows=await receipts(v)
      if(!here())return
      void refreshLinked3078(o,v,actor)
      box.innerHTML=note+(rows.length?'<label class="field">Rapport de la visite<select id="one-receipt"><option value="">Choisir un résultat</option>'+
        rows.map(r=>'<option value="'+esc(r.reportId)+'" data-revision="'+esc(r.revision)+'">'+esc(r.name)+' · rév. '+esc(r.revision)+' · PDF synchronisé</option>').join('')+
        '</select></label>'+button('Vérifier le résultat','calLink',{},'','select-all')+
        '<small id="one-receipt-issue" class="warn" role="alert" hidden></small>':
        '<small>Aucun reçu confirmé sur cet appareil. Pour un envoi inachevé, utilise « Réessayer la synchronisation » dans les copies locales d’Étalonnage.</small>')+more(remaining)
    }catch(error){
      if(here())box.innerHTML='<small>'+(error?.code==='LIST_RECEIPT_PENDING'?
        'La liste des balances est encore en préparation. Réessaie après sa publication.':
        'Vérification interrompue. Vérifie la connexion et les droits. Les résultats locaux sont conservés.')+'</small>'+more(0)
    }finally{checkingReceipts.delete(box);el.disabled=false}
  }
  act('calReceipts',el=>showReceipts(el,false))
  act('calRefresh',el=>showReceipts(el,true))
  act('calLink',async el=>{
    const {o,v}=current(), actor=who().id, input=field('receipt')
    if(!valid(o,v,actor,el)||el.disabled)return
    if(!input?.value){input?.focus();return toast('Choisis un rapport de la visite avant de vérifier le résultat.','error')}
    const id=input.value, rev=Number(input.selectedOptions[0].dataset.revision)
    const note=field('receipt-issue')
    if(note){note.hidden=true;note.textContent=''}
    input.disabled=true
    el.disabled=true
    try{
      const r=await receipts(v,id)
      if(!valid(o,v,actor,el))throw Error('La visite a changé. Rouvre le bon.')
      // Les quatre références forment un seul contrôle avant la confirmation.
      if(!r||r.clientId!==o.clientId||r.reportId!==id||r.revision!==rev||r.date!==v.date){
        if(!r||r.clientId!==o.clientId||r.reportId!==id)
          throw Error('Reçu du PDF indisponible. Relis les résultats de cette visite.')
        if(r.revision!==rev)throw Error('La révision '+rev+' a changé. Relis les résultats avant de confirmer.')
        throw Error('La date du rapport ne correspond pas à la visite.')
      }
      if(deferred(o).some(x=>x.scaleId===r.scaleId||x.scaleId===r.serial))
        throw Error('Cette balance est reportée. Clique sur Reprendre avant de la confirmer.')
      const previous=sheets(o).find(s=>s.reportId===id)
      if(previous&&(previous.visitId!==v.id||previous.scaleId!==r.scaleId||previous.serial!==r.serial))
        throw Error('Le rapport est déjà inscrit. Vérifie sa visite et son repère avec le Bureau.')
      if(previous&&previous.revision>=rev){redraw();return toast('Cette révision est déjà comptée.')}
      if(db().visits.some(other=>other.orderId!==o.id&&other.calibrations?.some(c=>c.reportId===id)) ||
         sheets(o).some(s=>s.reportId!==id&&(s.scaleId===r.scaleId||r.serial&&s.serial===r.serial)))
        throw Error('Cette balance ou ce rapport est déjà enregistré. Les deux dossiers sont conservés.')
      if(!await confirmAsk(previous?'Actualiser le résultat sans recompter la balance ?':'Confirmer cette balance ?',
        [o.number,O.fmtDate(v.date),r.scaleId,r.serial,status(r),'rév. '+rev].filter(Boolean).join(' · ')))return
      const check=await receipts(v,id)
      if(!valid(o,v,actor,el)||JSON.stringify(check)!==JSON.stringify(r))throw Error('Le résultat a changé. Relis les confirmations.')
      const row={...r,by:actor,at:new Date().toISOString()}
      const list=v.calibrations ||= []
      if(previous)list[list.findIndex(s=>s.reportId===id)]=row
      else list.push(row)
      await save('Décompte des balances · '+o.number)
      redraw()
      toast('Résultat enregistré sur ce bon.')
    }catch(error){
      if(error?.code!=='CDQ_CONCLUSION_UNKNOWN'||!note)throw error
      if(!valid(o,v,actor,el)||field('receipt')!==input||input.value!==id)return
      note.textContent=error.message
      note.hidden=false
      input.onchange=()=>{note.hidden=true;note.textContent='';input.onchange=null}
    }finally{el.disabled=false;input.disabled=false}
  })
  act('calFlat',async()=>{
    const {o,v}=current()
    if(!editable(o)||!O.commerceReady?.())throw Error('Forfait verrouillé.')
    const amount=field('flat').value.trim().replace(',','.')
    const inc=field('included').value.trim(), unit=field('extra').value.trim().replace(',','.')
    const rate=/^\d{1,6}(\.\d{1,2})?$/
    if(!rate.test(amount)||+amount<=0||+amount>999999||!/^\d{1,6}$/.test(inc)||
      unit&&(!rate.test(unit)||+unit>999999))throw Error('Vérifie le montant, le nombre inclus et le tarif.')
    if(!await confirmAsk('Confirmer le forfait de '+O.money(+amount)+' ?',o.number+' · '+inc+' balance(s) incluse(s).'))return
    if(!editable(o)||order(o.id)!==o||visit(v.id)!==v||!field('mandate'))throw Error('Rouvre le bon.')
    const before=flat(o)
    const l={id:before?.id||O.uid('flat'),ref:'CDQ-CAL-FLAT',orderId:o.id,clientId:o.clientId,
      visitId:before?.visitId||v.id,name:'Forfait d’étalonnage',detail:'',ugs:'CDQ-CAL-FLAT',qty:1,unit:'chaque',
      price:+amount,included:+inc,extraPrice:unit===''?null:+unit,date:before?.date||v.date,version:'flat',extra:true,at:new Date().toISOString(),by:who().id}
    if(before)Object.assign(before,l)
    else (db().billingLines ||= []).push(l)
    refresh(o)
    await save('Forfait d’étalonnage · '+o.number,{form:field('rates')})
    toast('Forfait enregistré sur cet appareil. Vérifie la synchronisation du bon.')
    redraw()
  })
  O.calibrations={panel,missing,deferred,settlement,supplement,refresh,sheets,linkedChecks3078}
})()

;
;(()=>{
 const O=window.One
 const {route,act,db,save,go,button,link,esc,icon,uid,today,toast,confirmAsk,money,fmtDate,who,office,notify,order,visit,client,canSee,redraw,after,hash}=O
 const $=q=>document.querySelector(q)
 const visitTime=v=>v.start.replace(':',' h ')+' – '+v.end.replace(':',' h ')+(v.end<v.start?' (+1 j)':'')
 const byTime=(a,b)=>(a.date+a.start).localeCompare(b.date+b.start)
 const visible=()=>db().orders.filter(o=>canSee(o.id))
 const assigned=()=>db().visits.filter(v=>order(v.orderId)&&order(v.orderId).status!=='cancelled'&&(office()||v.userIds.includes(who().id))).sort(byTime)
 const visits=id=>db().visits.filter(v=>v.orderId===id).sort(byTime)
 const stat=o=>({open:'Ouvert',review:'À vérifier',approved:'Approuvé',closed:'Fermé',cancelled:'Annulé'}[o.status])
 const duration=n=>Math.floor(n/60)+' h '+String(n%60).padStart(2,'0')
 const task=(text,sub,ic,path,p={},c='')=>'<a class="task '+c+'" href="'+esc(hash(path,p))+'">'+icon(ic,40)+'<span><strong>'+esc(text)+'</strong>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span><i aria-hidden="true">›</i></a>'
 const empty=(msg)=>'<div class="empty">'+esc(msg)+'</div>'
 const section=(title,action='')=>'<div class="split section"><h2>'+esc(title)+'</h2>'+action+'</div>'
 const addr=o=>O.effectiveContact(client(o.clientId))
 const notices=()=>db().notices.filter(n=>(n.to?.length?n.to.includes(who().id):office())&&(!n.params?.order||canSee(n.params.order)))
 const unread=()=>notices().filter(n=>!n.read.includes(who().id))
 // Même décompte pour l’en-tête de l'application et le sélecteur d’étalonnage.
 O.bellArt='<svg aria-hidden="true" focusable="false" width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"><path d="M5 24c0-3 3-3 3-11a8 8 0 1 1 16 0c0 8 3 8 3 11ZM16 3v2M13 27a3.5 3.5 0 0 0 6 0"/></svg>'
 O.noticeCount=()=>unread().length
 const headings=()=>({
   audit:office()?'Journal des activités':'Mon historique',
   feedback:office()?'Suggestions de l’équipe':'Mes suggestions',
   expenses:'Reçus antérieurs'
 })
 // Parcours ouvert depuis Ma journée ou l’horaire personnel. Le retour
 // normal de chaque onglet et les gardes des formulaires restent prioritaires.
 const visitPages=new Set(['order','trips','time','work','lines','report','dayEnd','drive'])
 let dayOrigin,dayFocus,dayJourney
 function observeVisit(p){
  const me=who().id,mode=office(),{name,params:r}=p
  if(name==='day'){
   const date=r.date||today()
   dayFocus=r.focusVisit||(dayJourney?.me===me&&dayJourney.mode===mode&&dayJourney.date===date?dayJourney.visit:'')
   dayOrigin={date,me,mode}
   dayJourney=null
   return
  }
  if(name==='plan'&&!mode){
   const date=r.date||today(),view=r.view==='week'?'week':'day'
   const plan={date,view,order:r.order||'',fromDay:r.fromDay==='1'?'1':undefined,
    fromWeek:view==='day'&&r.fromWeek==='1'?'1':undefined}
   dayOrigin={date,me,mode,plan,focusVisit:r.focusVisit}
   dayJourney=null
   return
  }
  const from=dayOrigin||dayJourney
  dayOrigin=null
  dayJourney=null
  if(!from||from.me!==me||from.mode!==mode||!visitPages.has(name)||!r.visit)return
  const v=visit(r.visit)
  // Un même rendez-vous peut apparaître deux fois dans la semaine. Retenir
  // le jour effectivement ouvert, sans prendre les droits dans l'adresse.
  const date=from.plan&&!from.visit?r.planDate:from.date
  if(!v||!date||r.order!==v.orderId||!v.userIds.includes(me)||!canSee(r.order)||
    (from.plan?.order&&from.plan.order!==r.order)||(from.visit&&from.visit!==v.id)||!O.onVisitDay(v,date))return
  dayJourney={...from,date,visit:v.id,order:r.order,viaOrder:from.viaOrder||name==='order'}
  if(name!=='order')after(()=>{
   const body=$('#content .body-wrap')
   if(body&&dayJourney?.visit===v.id)body.insertAdjacentHTML('afterbegin',
    '<div class="row">'+dayReturn(v)+'</div>')
  })
 }
 function returnTarget(from){
  const params={date:from.date,focusVisit:from.visit}
  return from.plan?['plan',{...from.plan,...params}]:['day',params]
 }
 function dayReturn(v){
  const from=dayJourney?.visit===v.id?dayJourney:{date:v.date,visit:v.id}
  const label=from.plan?(from.plan.view==='week'?'Retour à la semaine':'Retour à l’horaire'):'Ma journée'
  return link(label,...returnTarget(from),'small ghost','back')
 }
 const previousHostBack=O.hostBack
 O.hostBack=()=>{
  if(previousHostBack?.()===true)return true
  if($('dialog[open],#team-locked'))return false
  const plan=dayOrigin?.plan
  if(plan&&dayOrigin.me===who().id&&!office()){
   if(plan.fromWeek)go('plan',{...plan,view:'week',fromWeek:undefined,focusVisit:dayOrigin.focusVisit})
   else if(plan.fromDay)go('day',{date:plan.date,focusVisit:dayOrigin.focusVisit})
   else return false
   return true
  }
  const from=dayJourney
  if(!from||from.me!==who().id||from.mode!==office())return false
  if(O.back()==='root'){
   // « Heures » appartient à Ma journée. En y entrant depuis un bon,
   // le changement d’onglet a donc effacé le fil de ce bon.
   if(from.viaOrder&&O.current().name==='time')go('order',{order:from.order,visit:from.visit})
   else go(...returnTarget(from))
  }
  return true
 }
 O.chrome=(page,p)=>{
  observeVisit(p)
  const module=office()?'Bureau':'Terrain'
  const home=O.home(),count=O.noticeCount()
  const heading=headings()[p.name]||page.title
  document.title=heading+' · CDQ '+module
  $('#mast').innerHTML='<div class="mobile-head"><a class="mobile-mode" href="#settings">'+module+'</a></div><div class="topbar"><div class="page-title">'+icon(page.ic,39)+'</div><h1'+(heading.length>14?' data-long':'')+'>'+esc(heading)+'</h1><div class="head-actions"><a class="local" href="#queue"><i></i> Sauvegarde locale</a><a class="notify" href="#alerts" aria-label="Avis, '+count+' non lus">'+O.bellArt+(count?'<em aria-hidden="true">'+count+'</em>':'')+'</a><a href="#settings" class="switch">'+module+'</a></div></div>'
  O.team?.paint()
  selected()
  document.body.classList.toggle('bureau',office())
 }
 act('backOne',O.back)
 const mandate=o=>O.mandate(o)?'<div class="pl-mandate">'+esc(O.mandate(o))+'</div>':''
 function job(v,hero=false){
  const o=order(v.orderId),c=addr(o)
  return '<a class="slot '+(hero?'featured':'')+'" href="'+esc(hash('order',{order:o.id,visit:v.id}))+'"><div class="split"><strong>'+esc(visitTime(v))+'</strong><span>'+esc(o.number)+'</span></div><b>'+esc(c.name)+'</b>'+mandate(o)+'<div class="slot-end"><span>'+esc([o.title,O.deliveryState(v.delivery)].filter(Boolean).join(' · '))+'</span><i>›</i></div></a>'
 }
 // Les deux rôles ont des identifiants différents. Seul le serveur
 // authentifié peut confirmer l'autre profil. Jamais de rapprochement par nom.
 function daySlots(date,list,reply,state){
  const me=who().id,personal=[],others=[]
  for(const v of list){
   if(v.userIds.includes(me)||office()&&reply?.peer&&v.userIds.includes(reply.peer))personal.push(v)
   else if(office())others.push(v)
  }
  const local=new Set(personal.map(v=>v.id))
  const summaries=new Set()
  for(const row of reply?.visits||[]){
   if(local.has(row.id))continue
   summaries.add(row)
   personal.push(row)
  }
  personal.sort(byTime)
  function card(v,hero){
   if(!summaries.has(v))return job(v,hero)
   // Un résumé ne devient jamais un bon local, ni une autorisation de saisie.
   return '<article class="slot '+(hero?'featured':'')+'"><div class="split"><strong>'+esc(visitTime(v))+'</strong><span>'+esc(v.number)+'</span></div><b>'+esc(v.name)+'</b><div class="slot-end"><span>'+esc(v.title)+'</span></div><small>Affecté à ton profil Bureau. Pour ouvrir ce bon, passe en mode Bureau dans Réglages.</small></article>'
  }
  const focus=personal.find(x=>x.id===dayFocus&&!summaries.has(x)&&x.userIds.includes(me))
  const pending=x=>!summaries.has(x)&&order(x.orderId).status==='open'&&!O.visitDone(x.id,me)&&x.userIds.includes(me)
  const v=focus||personal.find(pending)||personal.find(x=>!summaries.has(x)&&
   order(x.orderId).status==='open'&&!O.visitDone(x.id,reply?.peer||me))||personal[0]
  let html=''
  if(v){
   html=card(v,true)
   if(!summaries.has(v)){
    const mine=v.userIds.includes(me),p={order:v.orderId,visit:v.id},o=order(v.orderId)
    const step=mine&&o.status==='open'?stepFor(o,v):null
    const estimated=step?.route==='trips'
    html+=O.visitContact(addr(o))+
     (step?link(step.label,step.route,{...p,...step.extra},'primary',step.ic):'')+
     '<div class="grid2 quick">'+
     (mine?((estimated?'':link('Trajets','trips',p,'','move'))+
       (step?.route==='time'?'':link('Mes heures','time',p,'','time'))):'<small>Affecté à ton profil Terrain</small>')+
     link('Ouvrir le bon','order',p,'','bon')+'</div>'
   }
   if(personal.length>1)html+=section('Autres visites')+personal.filter(x=>x!==v).map(x=>
    card(x,false)+(!summaries.has(x)&&x.userIds.includes(me)?
     link('Actions du bon '+order(x.orderId).number,'day',{date,focusVisit:x.id},'small','move'):'')).join('')
  }
  if(state==='pending')html+='<small class="muted">Vérification de ton autre profil…</small>'
  else if(state==='failed')html+='<div class="card stack">Horaire de l’autre profil indisponible. Seules les affectations de ce mode sont confirmées.'+button('Réessayer','dayRefresh',{},'small ghost')+'</div>'
  else if(!v)html+=empty('Aucune intervention à ton nom pour cette journée.')
  if(others.length&&state!=='pending'){
   html+=section(state==='failed'?'Autres affectations':'Autres visites de l’équipe',link('Répartition','plan',{date},'ghost small'))+
    others.map(x=>'<div class="stack"><small>'+esc(x.userIds.map(id=>{
     const u=db().users.find(row=>row.id===id)
     return u?u.name+' ('+(u.role==='bureau'?'Bureau':'Terrain')+')':'Profil inconnu'
    }).join(' · '))+'</small>'+job(x)+'</div>').join('')
  }
  return html
 }
 act('dayRefresh',()=>redraw())
 function personalDay(date,list){
  const paired=O.pairedDay?.()===true,actor=who().id,mode=office()
  if(paired)after(()=>{
   const box=$('#cdq-personal-day')
   let serial=0
   const refresh=async()=>{
    if(!box?.isConnected||!O.dayVisible())return
    const ticket=++serial
    const current=()=>ticket===serial&&box.isConnected&&O.dayVisible()&&
     box===$('#cdq-personal-day')&&actor===who().id&&mode===office()
    if(!O.pairedDay()){box.innerHTML=daySlots(date,list,null,'ready');return}
    if(ticket>1)box.innerHTML=daySlots(date,list,null,'pending')
    try{
     const reply=await O.loadPersonalDay(date)
     if(current())box.innerHTML=daySlots(date,list,reply,'ready')
    }catch{
     if(current())box.innerHTML=daySlots(date,list,null,'failed')
    }
   }
   box?.addEventListener('cdq:day-refresh',refresh)
   refresh()
  })
  return '<div class="stack" id="cdq-personal-day" aria-live="polite">'+daySlots(date,list,null,paired?'pending':'ready')+'</div>'
 }
 route('day','Ma journée','home',p=>{
  const date=p.date||today(),list=assigned().filter(v=>O.onVisitDay(v,date))
  const n=unread()[0],week=O.weekMinutes?.(who().id,date)||0
  return (O.settings?.notice()||'')+'<div class="columns"><section class="stack">'+section(fmtDate(date),link('Voir la semaine','plan',{date,view:'week',fromDay:office()?undefined:'1'},'ghost small'))+
   personalDay(date,list)+O.shiftPlan(list.filter(v=>v.userIds.includes(who().id)))+'</section><aside class="stack">'+section('Ma semaine')+task('Mes heures',duration(week)+' enregistrées','time','hours',{date})+
   task('Temps interne','Bon personnel · sans client','time','internalHours',{date,user:who().id})+
   (n?button(n.message,'readNotice',{id:n.id},'notice','note'):'')+
   section('Accès rapides')+task('Nouveau bon','Préparer une intervention','add','newOrder')+
   task('Appel de service','Créer un bon de réparation distinct','add','newOrder',O.serviceParams())+task('Étalonnage','Retrouver les dossiers et rapports','etal','calibration')+
   task('Pièces et services','Consulter le catalogue','catalogue','catalog')+'</aside></div>'
 })
 function extraSchedule(){
  if(!O.host||!O.team.active||!office()||new URLSearchParams(location.search).get('host')!=='pc')return ''
  // Rouvrir l'hôte. Il doit vérifier sa propre session. Aucun identifiant
  // de visite, de compte ou d'autorisation n'est transmis à la fenêtre.
  const dest=new URL(parent.location.href)
  dest.search=''
  dest.hash='cdq-one-horaire'
  after(()=>{
   const link=$('#one-plan-window')
   if(!link)return
   link.onclick=event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return
    const tab=window.open('about:blank','_blank','popup,width=1280,height=840')
    if(!tab)return
    event.preventDefault()
    tab.opener=null
    tab.location.replace(dest.href)
   }
  })
  return '<a id="one-plan-window" class="btn small" target="_blank" rel="noopener noreferrer" href="'+esc(dest.href)+'">'+
   icon('deadline')+'Horaire dans une autre fenêtre</a>'
 }
 route('seals','Bris de sceau','report',()=>{
  if(!office()||!O.canReadSeals?.())return empty('Accès réservé aux administrateurs du bureau.')
  after(()=>O.openSeals($('#cdq-bris-bureau')))
  return '<section id="cdq-bris-bureau" aria-label="Bris de sceau">Chargement des bris de sceau…</section>'
 })
 route('ops','Opérations','office',()=>{
  const all=visible(),unplanned=all.filter(o=>O.needsPlan(o)),rev=all.filter(o=>o.status==='review')
  const list=assigned().filter(v=>O.onVisitDay(v,today()))
  const stats=[[list.length,'Visites du jour','plan',{}],[unplanned.length,'À planifier','orders',{view:'waiting'}],[rev.length,'À vérifier','orders',{view:'review'}],[all.filter(o=>o.status==='approved').length,'Prêts à facturer','orders',{view:'approved'}]]
  return '<div class="stack">'+O.team.deliveryBox()+(O.quoteInbox?.()||'')+O.toBill()+section(fmtDate(today()),'<div class="row">'+link('Compagnies','clients',{},'','users')+link('Nouveau bon','newOrder',{},'','add')+'</div>')+
   '<div class="metrics">'+stats.map(([n,t,r,p])=>'<a href="'+esc(hash(r,p))+'"><b>'+n+'</b>'+t+'</a>').join('')+'</div><div class="columns"><section class="stack">'+section('Visites du jour',link('Répartition','plan',{},'small ghost','deadline'))+
   extraSchedule()+(list.map(v=>job(v)).join('')||empty('Aucune visite prévue aujourd’hui.'))+'</section><aside class="stack">'+section('À traiter')+
   [...rev,...unplanned].slice(0,4).map(orderRow).join('')+task('Heures de l’équipe','Vérifier et approuver les semaines','time','approvals')+task('Opportunités',(O.opportunities?.dueCount()||0)+' à relancer','opportunities','opportunities')+task('Soumissions','Préparer et suivre les demandes','price','quotes')+
   (O.canReadSeals?.()?task('Bris de sceau','Suivre les envois et retrouver les PDF','report','seals'):'')+
   task('Facturation','Soldes et paiements','invoices','invoices')+task('Pièces et services','Consulter les références','catalogue','catalog')+'</aside></div></div>'
 })
 function orderRow(o){
  const vs=visits(o.id)
  return task(o.number+' · '+addr(o).name,o.title+' · '+(vs.length||o.status==='cancelled'?stat(o):'À planifier'),'bon','order',{order:o.id})
 }
 route('orders','Bons de travail','bon',p=>{
  const tabs=[['','Tous'],['open','Ouverts'],['waiting','À planifier'],['review','À vérifier'],['approved','Approuvés'],['closed','Fermés'],['cancelled','Annulés']]
  let list=visible().filter(o=>!p.view||(p.view==='waiting'?O.needsPlan(o):p.view===o.status))
  list=[...list].sort((a,b)=>String(b.number).localeCompare(String(a.number),'fr-CA',{numeric:true}))
  after(()=>{
   const el=$('#order-search')
   el.oninput=()=>{
    const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
    const value=normalize(el.value.trim())
    const rows=list.filter(o=>normalize([o.title,o.number,addr(o).name,o.equipment,addr(o).site].join(' ')).includes(value))
    $('#results').innerHTML=rows.map(orderRow).join('')||empty('Aucun bon correspondant.')
   }
  })
  const directory=O.serviceDirectory?.(),site=directory?.clients.find(c=>c.id===directory.selected)
  return '<div class="stack">'+task('Appel de service',site ? 'Nouveau bon · '+site.name : 'Créer un bon de réparation distinct','add','newOrder',O.serviceParams())+
   '<div class="search-line"><input type="search" aria-label="Rechercher un bon" id="order-search" placeholder="Numéro, client ou équipement">'+link('Nouveau bon','newOrder',{},'','add')+link('Dossiers des bons','drive',{},'small','folder')+'</div><div class="tabs">'+tabs.map(([k,t])=>link(t,'orders',{view:k},'small '+(k===(p.view||'')?'primary':''))).join('')+'</div><div id="results" class="grid2">'+(list.map(orderRow).join('')||empty('Aucun bon dans cette catégorie.'))+'</div></div>'
 })
 function checks(id){
  const vs=visits(id),hours=O.totals(id),warnings=[]
  const missing=O.calibrations?.missing(order(id))
  if(missing)warnings.push(missing)
  if(!vs.length)warnings.push('Aucune visite prévue.')
  else if(O.needsPlan(order(id)))warnings.push('Une suite reste à planifier.')
  if(hours.missing)warnings.push(hours.missing+' feuille(s) de temps à terminer.')
  if(hours.estimates)warnings.push('Un retour est encore estimé.')
  if(vs.some(v=>!O.signed(id,v.id)))warnings.push('Rapport de visite à signer ou à documenter.')
  return warnings
 }
 // Les contrôles sont calculés sur tout le bon. Les raccourcis restent
 // limités aux visites et aux feuilles que la personne peut ouvrir.
 function pendingVisits(o){
  if(o.status!=='open')return ''
  const me=who().id,desk=office()
  const names=new Map(db().users.map(u=>[u.id,u.name]))
  const pending=new Map()
  for(const t of db().trips)if(t.orderId===o.id&&t.estimate){
   if(!pending.has(t.visitId))pending.set(t.visitId,[])
   pending.get(t.visitId).push(t)
  }
  return visits(o.id).map(v=>{
   if(!desk&&!v.userIds.includes(me))return ''
   const target={order:o.id,visit:v.id}, steps=[]
   const missing=v.userIds.filter(u=>!O.visitDone(v.id,u))
   for(const t of pending.get(v.id)||[]){
    const allowed=desk||t.userIds.includes(me)
    steps.push(allowed?link('Confirmer le retour','trips',{...target,edit:t.id},'small','move'):
     '<small>Retour à confirmer par les occupants du véhicule.</small>')
   }
   if(!O.signed(o.id,v.id))steps.push(link('Vérifier le rapport','report',target,'small','report'))
   if(desk){
    for(const user of missing)steps.push(link('Feuille de '+(names.get(user)||'l’équipe'),'dayEnd',{...target,user},'small','time'))
   }else{
    if(missing.includes(me))steps.push(link('Ma feuille de temps','dayEnd',target,'small','time'))
    const others=missing.filter(u=>u!==me)
    if(others.length)steps.push('<small>Feuille à confirmer par '+esc(others.map(u=>names.get(u)||'un coéquipier').join(', '))+'.</small>')
   }
   if(!steps.length)return ''
   return '<div class="stack" data-visit-check="'+esc(v.id)+'"><strong>'+esc(fmtDate(v.date)+' · '+visitTime(v))+'</strong>'+steps.join('')+'</div>'
  }).join('')
 }
 // Les visites restent terminées avec la signature du technicien. Seul le
 // Bureau peut consigner l'envoi, le retour ou la décision de facturer.
 const followKind={sent:'Demande envoyée · retour attendu',returned:'Copie signée reçue et vérifiée au Bureau',waived:'Facturation sans signature client'}
 const pendingReports=o=>{
  const missing=visits(o.id).filter(v=>O.signed(o.id,v.id)&&!O.accepted(o.id,v.id))
  const reports=db().reports||[]
  return [...new Set(missing.map(v=>reports.findLast(r=>r.orderId===o.id&&r.visitIds.includes(v.id))).filter(Boolean))]
 }
 const latestFollow=(o,r)=>o?.signatureLog?.findLast(x=>x.report===r.id)
 const followAllowed=()=>office()&&O.sync?.officeSignaturesAllowed?.(O.remoteScope?.()||O.remote?.()?.scope)
 O.remoteSignatureReturned=r=>office()&&latestFollow(order(r.orderId),r)?.kind==='returned'
 const waiting=o=>pendingReports(o).some(r=>!['returned','waived'].includes(latestFollow(o,r)?.kind))
 O.signatureSummary=o=>!office()?'':pendingReports(o).map(r=>
  '<small>'+esc(r.number+' · '+(followKind[latestFollow(o,r)?.kind]||'Décision de signature en attente'))+'</small>').join('')
 function deskFollow(o){
  if(!office())return ''
  return pendingReports(o).map(r=>{
   const last=latestFollow(o,r),absent=r.status==='absent',canSend=absent&&o.status==='review'&&!last
   const log=(o.signatureLog||[]).filter(x=>x.report===r.id)
   const form=followAllowed()&&last?.kind!=='returned'&&(absent||!last)&&
     (o.status==='review'||absent&&['approved','closed'].includes(o.status))
   return '<div class="card stack" data-follow="'+esc(r.id)+'"><strong>'+
    esc(r.number+' · '+(absent?'Signataire indisponible':'Signature refusée'))+'</strong>'+
    '<span>'+esc(r.reason||'Motif non précisé')+'</span>'+
    link('Consulter l’original','report',{order:o.id,id:r.id},'small','report')+
    log.map(x=>'<small>'+esc([followKind[x.kind],db().users.find(u=>u.id===x.by)?.name||'Bureau',
      new Date(x.at).toLocaleString('fr-CA',{timeZone:'America/Toronto'}),x.note].join(' · '))+'</small>').join('')+
    (o.status==='review'&&absent&&!['waived','returned'].includes(last?.kind)?O.remoteSignatureAction?.(r)||'':'')+
    (form?'<label class="field">Suivi du Bureau<select name="follow-kind"><option value="">Choisir une action</option>'+
      (canSend?'<option value="sent">Consigner une demande déjà envoyée</option>':'')+
      (absent?'<option value="returned">Confirmer la réception du PDF signé</option>':'')+
      (o.status==='review'&&last?.kind!=='waived'?'<option value="waived">Autoriser la facturation sans signature client</option>':'')+
      '</select></label><label class="field">Référence de l’envoi ou du PDF reçu, ou motif de facturation<input name="follow-note" maxlength="240"></label>'+
      '<small>Conserve le PDF retourné dans le dossier client et vérifie son contenu avant de saisir sa référence ici. L’original du technicien reste intact.</small>'+
      button('Enregistrer le suivi','recordSignature',{id:o.id,report:r.id},'','save') :
      o.status==='review'&&!followAllowed()?'<small>Le suivi exige la mise à jour du service du Bureau.</small>':'')+'</div>'
  }).join('')
 }
 act('recordSignature',async el=>{
  const o=order(el.dataset.id),root=el.closest('[data-follow]'),actor=who().id
  if(!o||!canSee(o.id)||!followAllowed()||!root)return
  const r=pendingReports(o).find(x=>x.id===el.dataset.report)
  const value=name=>root.querySelector('[name='+name+']')?.value.trim()||''
  const kind=value('follow-kind'),note=value('follow-note'),before=r&&latestFollow(o,r),status=o.status
  if(!r||!r.techSig||!r.reason?.trim()||!['review','approved','closed'].includes(status)||
    !Object.hasOwn(followKind,kind)||kind===before?.kind||before?.kind==='returned'||
    (kind!=='waived'&&r.status!=='absent')||(kind!=='returned'&&status!=='review'))
    return toast('Vérifie le rapport et choisis une action disponible.','error')
  if(!note||note.length>240)return toast('Ajoute la référence ou le motif du suivi.','error')
  const message={sent:'Le courriel doit avoir été envoyé séparément. Aucun envoi depuis ce formulaire.',
    returned:'Je confirme avoir vérifié la signature et conservé le PDF retourné. Le rapport initial ne sera pas modifié.',
    waived:'Le Bureau pourra facturer sans présenter ce rapport comme signé par le client.'}[kind]
  if(!await confirmAsk(followKind[kind]+' ?',r.number+' · '+note+' · '+message))return
  if(!el.isConnected||!followAllowed()||who().id!==actor||order(o.id)!==o||o.status!==status||!canSee(o.id)||
    !pendingReports(o).includes(r)||latestFollow(o,r)!==before||value('follow-kind')!==kind||value('follow-note')!==note)
    return toast('Le suivi a changé. Rouvre le bon.','error')
  o.signatureLog=[...(o.signatureLog||[]),{report:r.id,kind,by:actor,at:new Date().toISOString(),note}]
  await save('Suivi de signature · '+r.number+' · '+followKind[kind])
  redraw()
  toast('Suivi consigné au Bureau. Aucun courriel envoyé.')
 })
 function progress(o){
  const id=o.id,params={order:id}
  const issues=checks(id)
  const follow=visits(id).some(v=>O.signed(id,v.id)&&!O.accepted(id,v.id))
  const status=(key,t,style='')=>button(t,'transition',{id,key},style,key==='open'?'back':'select-all')
  return '<section id="one-handoff" class="card stack" tabindex="-1"><h2>Contrôle du bon</h2>'+
   (issues.length?'<ul class="pending">'+issues.map(i=>'<li>'+esc(i)+'</li>').join('')+'</ul>':'')+
   (issues.length?pendingVisits(o):'')+
   (follow?(office()?deskFollow(o):o.status==='open'?
     '<p class="warn">Signature client manquante documentée. Tu peux transmettre le bon au Bureau dès que tes feuilles sont terminées.</p>':
     '<small>Original du technicien conservé. Le suivi de la signature est au Bureau.</small>'):'')+
   (o.reviewNote?'<p>Note du bureau · '+esc(o.reviewNote)+'</p>':'')+
   (o.status==='open'?(!issues.length?status('review','Transmettre au bureau'):
     '<button class="btn" type="button" disabled>Transmettre au bureau</button><small>Complète les étapes indiquées ci-dessus. Terminer ma journée laisse ce bon ouvert.</small>') :
    o.status==='review'?(office()?'<label class="field">Note du bureau<textarea id="review-note" rows="2" placeholder="Motif du retour ou consigne au technicien"></textarea></label><div class="row">'+status('open','Renvoyer au terrain','')+(!issues.length?(follow&&waiting(o)?'<small>En attente du PDF signé ou d’une décision de facturation.</small>':status('approved','Approuver le bon')):'')+'</div>':'<p>Le bureau vérifie le bon.</p>'):
    (office()?link('Préparation de facture','invoices',params,'','invoices')+(o.status==='approved'&&!db().invoices.some(x=>x.orderId===id)?status('open','Rouvrir pour correction',''):''):'<p>'+esc(stat(o))+'</p>'))+'</section>'
 }
 act('transition',async el=>{
  const {id,key}=el.dataset,o=order(id)
  if(!o||!canSee(id))return
  const sent=key==='review'&&o.status==='open'
  const accept=key==='approved'&&o.status==='review'&&office()
  const undo=key==='open'&&['review','approved'].includes(o.status)&&office()&&!db().invoices.some(x=>x.orderId===id)
  if(!(sent||accept||undo))return
  if(!undo&&checks(id).length)return toast('Vérifie les éléments manquants.','error')
  const reason=$('#review-note')?.value.trim()||''
  if(accept&&waiting(o))return toast('Consigne le retour du PDF signé ou la décision de facturer sans signature.','error')
  if(undo&&o.status==='review'&&!reason)return toast('Précise le motif du retour.','error')
  const actor=who().id,previous=o.status,desk=office(),revision=db().revision
  if(!await confirmAsk(sent?'Transmettre le bon au bureau ?':accept?'Approuver ce bon ?':'Rouvrir ce bon ?',o.number+' · '+addr(o).name+' · CDQ One'))return
  if(el.isConnected===false||actor!==who().id||office()!==desk||order(id)!==o||!canSee(id)||
     o.status!==previous||db().revision!==revision||(!undo&&checks(id).length)||(accept&&waiting(o))||
     (undo&&db().invoices.some(x=>x.orderId===id)))
   return toast('Le bon a changé. Reprends le contrôle avant de confirmer.','error')
  o.status=key
  if(accept&&O.commerceReady?.())O.calibrations?.refresh(o)
  if(!sent)o.reviewNote=reason
  notify(o.number+' · '+stat(o)+(reason?' · '+reason:''),'order',{order:id},sent?[]:[...new Set(visits(id).flatMap(v=>v.userIds))])
  await save(o.number+' · '+stat(o));redraw();toast('Bon enregistré.')
 })
 function stepFor(o,v){
  const me=who().id
  const step=(label,route,ic,extra)=>({label,route,ic,extra})
  if(O.signed(o.id,v.id)){
   const estimate=db().trips.find(t=>t.orderId===o.id&&t.visitId===v.id&&
    t.kind==='back'&&t.estimate&&t.userIds.includes(me))
   if(estimate)return step('Confirmer le retour','trips','move',{edit:estimate.id})
   return office()||O.visitDone(v.id,me)?null:step('Terminer ma journée','dayEnd','save')
  }
  if(O.calibrations?.missing(o))return step('Vérifier les balances','order','etal',{balances:'1'})
  if(!O.workSummary(v.id)?.trim())return step('Décrire les travaux','work','note')
  // Même règle que le rapport. Une absence confirmée dispense le technicien
  // concerné, une heure interne ne constitue jamais une heure client.
  const rows=db().hours.filter(h=>h.orderId===o.id&&h.visitId===v.id&&h.kind!=='internal')
  const missing=v.userIds.filter(id=>!rows.some(h=>h.userId===id)&&
   !db().daySheets?.some(s=>s.orderId===o.id&&s.visitId===v.id&&s.userId===id&&s.done&&s.absence?.trim()))
  if(!rows.length||missing.length)return step(missing.includes(me)?'Inscrire mes heures':'Vérifier les heures de l’équipe','time','time')
  return step('Vérifier le rapport et signer','report','report')
 }
 function nextStep(o,v,args){
  const back=dayReturn(v),step=stepFor(o,v)
  if(!step)return '<div class="row">'+back+button('Contrôler le bon','showHandoff',{},'primary','select-all')+'</div>'
  const action=step.route==='order'?button(step.label,'showMandate',{},'primary',step.ic):
   link(step.label,step.route,{...args,...step.extra},'primary',step.ic)
  return '<div class="row">'+back+action+'</div>'
 }
 act('showHandoff',()=>{
  const control=$('#one-handoff')
  if(control){control.focus({preventScroll:true});control.scrollIntoView({block:'start'})}
 })
 act('showMandate',()=>$('#one-mandate')?.scrollIntoView({block:'start'}))
 route('order','Bon de travail','bon',p=>{
  const o=order(p.order)
  if(!o)return link('Consulter les bons','orders')
  const id=o.id,vs=visits(id),c=addr(o),v=vs.find(x=>x.id===p.visit)||vs.find(v=>O.onVisitDay(v,today())&&(office()||v.userIds.includes(who().id)))||vs[0]
  const stats=O.totals(id),lines=O.charges(id),props={order:id},vp={order:id,visit:v?.id}
  if(o.status==='cancelled')return '<section class="card stack"><h2>'+esc(o.number)+' · Annulé</h2><b>'+esc(c.name)+'</b><p>'+
   esc(o.title)+'</p><p>'+esc(o.cancellation.reason)+' · '+esc(fmtDate(o.cancellation.at))+'</p>'+
   vs.map(x=>'<small>'+esc([fmtDate(x.date),x.start,x.note].filter(Boolean).join(' · '))+'</small>').join('')+
   link('Retour aux bons','orders',{},'','back')+'</section>'
  const access=v&&(office()||v.userIds.includes(who().id))
  const day=v&&O.totals(id,v.id)
  if(access&&p.balances==='1'&&o.kind==='calibration')after(()=>{
   const panel=$('#one-mandate')
   if(panel?.dataset.visit===v.id)panel.scrollIntoView({block:'start'})
  })
  const team=v?.userIds.map(uid=>db().users.find(u=>u.id===uid)?.name).join(' · ')
  const sub=(title,hint,ic,p)=>task(title,hint,ic,p,vp)
  const related=visible().filter(other=>other.sourceOrderId===id||other.id===o.sourceOrderId)
  return '<div class="stack"><section class="slot featured"><div class="split"><strong>'+esc(o.number)+'</strong><span class="badge">'+esc(stat(o))+'</span></div><b>'+esc(c.name)+'</b><div>'+esc(o.title)+'</div>'+
   mandate(o)+O.visitContact(c)+(v&&access?O.roadSummary?.(o,v)||'':'')+
   (access&&o.status==='open'?nextStep(o,v,vp):dayJourney?.visit===v?.id&&v?dayReturn(v):'')+
   (o.description?'<p class="muted">'+esc(o.description)+'</p>':'')+
   '<div class="row order-links">'+link('Fiche client','client',{client:c.id},'small','users')+
   (O.canEditOrder(o)?link('Modifier','newOrder',props,'small','rename'):'')+
   (o.kind!=='service'&&o.status==='open'&&(office()||access)?
     '<a data-new-service class="btn small" href="'+esc(hash('newOrder',o.kind==='calibration'?
       {sourceOrderId:id,sourceVisitId:v?.id}:{client:c.id,service:'1'}))+'">'+icon('add')+'Nouvel appel de service</a>':'')+
   related.map(other=>link((other.id===o.sourceOrderId?'Étalonnage ':'Appel de service ')+other.number,'order',{order:other.id},'small','bon')).join('')+
   link('Dossier','drive',vp,'small','folder')+(office()?O.opportunities?.orderLink(id)||'':'')+'</div></section>'+
   '<div class="columns"><section class="stack">'+section('Journées du bon',o.status==='open'?link('Ajouter une visite','appointment',props,'small','add'):'')+
   (vs.length?'<div class="tabs">'+vs.map(x=>link(fmtDate(x.date)+' · '+x.start,'order',{order:id,visit:x.id},'small '+(v===x?'primary':''))).join('')+'</div>':empty('Ce bon reste à planifier.'))+
   (v?'<div class="card stack"><div class="split"><strong>'+esc(fmtDate(v.date))+' · '+esc(visitTime(v))+'</strong>'+
    (O.canMoveVisit(o,v)?link('Déplacer','appointment',vp,'small','deadline'):'')+'</div><div>'+esc(team)+'</div>'+
    (v.note?'<p>'+esc(v.note)+'</p>':'')+'</div>'+
    (access?'<div class="grid2">'+sub('Mes heures',duration(day.minutes)+' · équipe','time','time')+sub('Trajets',day.km+' km réels','move','trips')+
     sub('Intervention',O.workSummary(v.id)||'Travaux et photos','photo','work')+
     sub('Pièces et services',O.charges(id,v.id).lines.length+' ligne(s)','inventory','lines')+'</div>'+
     (O.calibrations?.panel(o,v)||'')+O.deliveryPanel(o,v)+
     sub('Rapport de service',O.accepted(id,v.id)?'Signé':O.signed(id,v.id)?'Suivi requis':'Vérifier et signer','report','report')+
     O.signedMailAction(db().reports.find(r=>r.status==='signed'&&r.orderId===id&&r.visitIds.includes(v.id)))+
     (o.status==='open'?link(office()?'Feuilles de l’équipe':O.visitDone(v.id,who().id)?'Feuille de la journée':'Terminer ma journée','dayEnd',vp,'','save'):''):
     '<p class="muted">Visite attribuée à une autre équipe.</p>'):'')+'</section><aside class="stack">'+section('Ensemble du bon')+O.orderDate(o)+
   '<div class="summary"><div><b>'+duration(stats.minutes)+'</b> Équipe</div><div><b>'+stats.km+' km</b> Véhicules</div><div><b>'+lines.lines.length+'</b> Lignes</div></div>'+
   (vs.length?task('Rapport global','Toutes les visites','pdf','report',props):'')+
   task('Soumissions','Consulter ou préparer une demande','price','quotes',access?vp:props)+progress(o)+O.cancelPanel(o)+
   (o.kind==='calibration'&&access&&o.status==='open'&&!O.signed(id,v.id)?'':button('Étalonnage du client','oneCompany',{},'','etal'))+'</aside></div></div>'
 })
 route('teamSettings','Consignes de l’équipe','users',()=>office()?O.settings.panel():'')
 route('alerts','Avis','bell',()=>{
  const list=notices()
  return '<div class="stack">'+O.team.deliveryBox()+(O.hourChangesLink?.()||'')+(list.length?list.map(n=>button((n.read.includes(who().id)?'':'Nouveau · ')+n.message,'readNotice',{id:n.id},'notice',n.read.includes(who().id)?'note':'bell')).join(''):empty('Aucun message individuel pour ce profil.'))+'</div>'
 })
 act('readNotice',async el=>{
  const n=notices().find(x=>x.id===el.dataset.id);if(!n)return
  if(!n.read.includes(who().id)){n.read.push(who().id);await save('Lecture d’un avis')}
  if(n.page==='order'&&n.params.visit&&!visit(n.params.visit)&&canSee(n.params.order))
   return go('order',{order:n.params.order})
  if(office()&&n.params?.change&&['time','trips'].includes(n.page))
   return go(n.page,{order:n.params.order,visit:n.params.visit,source:n.params.source,correctionId:n.id})
  if(O.routes.has(n.page))go(n.page,n.params);else redraw()
 })
 route('audit','Journal local','history',()=>{
  // Le serveur projette déjà les anciennes lignes du profil Terrain
  // sans le champ actor. L’identité du profil reste prioritaire si elle existe.
  const me=who(), scoped=O.team.active && O.remote().scope?.actor===me.id
  const unique=db().users.filter(u=>u.name===me.name).length===1
  const items=db().audit.filter(a=>office()||(a.actor?a.actor===me.id:(scoped||unique)&&a.by===me.name))
  const receipts=(db().expenses||[]).some(r=>office()||r.userId===me.id)
  const history=receipts?link('Reçus antérieurs','expenses',{},'small','folder'):''
  return '<div class="stack">'+history+(items.map(a=>'<div class="card"><strong>'+esc(a.label)+'</strong><p class="muted">'+esc(a.by)+' · '+esc(new Date(a.at).toLocaleString('fr-CA',{timeZone:'America/Toronto',dateStyle:'long',timeStyle:'short'}))+'</p></div>').join('')||empty('Aucune modification enregistrée.'))+'</div>'
 })
 route('drive','Dossiers des bons','folder',p=>{
  const o=order(p.order)
  const menu='<p class="muted">Documents des bons de travail.</p>'+
    (o?button('Étalonnage du client','oneCompany',{},'','etal'):button('Choisir une compagnie','hostReturn',{},'','folder'))
  if(!o)return '<div class="stack">'+menu+visible().map(o=>task(addr(o).name,o.number+' · '+o.title,'folder','drive',{order:o.id})).join('')+task('Sauvegardes','Ouvrir ou transférer une copie','save','queue')+'</div>'
  const files=db().attachments.filter(a=>a.orderId===o.id),reports=db().reports.filter(a=>a.orderId===o.id)
  return '<div class="stack">'+section(o.number+' · '+addr(o).name,link('Ouvrir le bon','order',{order:o.id,visit:p.visit},'','bon'))+menu+
   section('Rapports de service')+(reports.map(r=>task(r.number,fmtDate(r.created),'report','report',{order:o.id,id:r.id})).join('')||empty('Aucun rapport enregistré.'))+
   section('Photos et pièces jointes')+(files.map(f=>button(f.name,'fileOne',{id:f.id},'','download')).join('')||empty('Les documents joints à une intervention apparaissent ici.'))+
   visits(o.id).filter(v=>office()||v.userIds.includes(who().id)).map(v=>task('Intervention · '+fmtDate(v.date),v.start,'photo','work',{order:o.id,visit:v.id})).join('')+'</div>'
 })
 act('fileOne',el=>{
  const f=db().attachments.find(a=>a.id===el.dataset.id)
  if(f&&canSee(f.orderId)&&O.validFile(f)){
   const bytes=atob(f.data.split(',')[1]),b=new Uint8Array(bytes.length)
   for(let i=0;i<bytes.length;i++)b[i]=bytes.charCodeAt(i)
   O.download(f.name,new Blob([b],{type:f.data.substring(5,f.data.indexOf(';'))}))
  }
 })
 act('oneCompany',async el=>{
  if(el.disabled || !O.host || !['order','drive'].includes(O.current().name))return
  const startRoute=O.current().name, pending=O.current().params.order
  el.disabled=true
  try{
   const status=await parent.CDQOneQualification.openCompany(window)
   if(status==='ok'||!el.isConnected||O.current().name!==startRoute||O.current().params.order!==pending)return
   if(status==='pending')return toast('Attends la synchronisation du bon, puis réessaie.','error')
   if(status==='unavailable')return toast('Vérifie ta connexion et l’accès au dossier.','error')
   const msg=status==='other'?'Un autre client est ouvert.':status==='missing'?'Le répertoire doit être actualisé.':'Une opération est en cours.'
   const c=client(order(pending)?.clientId)
   if(!c||!canSee(pending))return
   if(await confirmAsk('Ouvrir Étalonnage sans changer de dossier ?',msg+' Termine l’action en cours, puis choisis '+c.name+' dans le répertoire.')){
    if(O.current().name===startRoute&&O.current().params.order===pending&&canSee(pending))O.bridge('return')
   }
  }catch{toast('Retour impossible. Le bon est conservé.','error')}
  finally{el.disabled=false}
 })
 act('hostReturn',()=>O.bridge('return'))
})()

;
/* The authenticated selector owns appearance preferences. Terrain only consumes
   the current presentation and can be torn down without writing a profile. */
(() => {
  'use strict';
  const root = document.documentElement;
  if (!root.hasAttribute('data-cdq-terrain') || !root.hasAttribute('data-cdq-shared-nav') ||
      !['android','pc'].includes(root.dataset.platform)) return;

  const names = ('page panel line ink accent mark label caption company menu nav-ink header-ink title-ink ' +
    'hover active select current nav tile task chooser search header row control reader nav-line control-line ' +
    'header-line muted good warn bad decor decor-fit topbar').split(' ');
  const iconFamilies = new Set(['current', 'minimal', 'dark-pro', 'isometric']);
  const iconNodes = new WeakMap();
  let family, label, palette;

  function matchIcon(node) {
    const original = iconNodes.get(node) || node;
    const file = /(?:^|\/cdq-one\/)assets\/icons(-bmw)?\/([a-z0-9-]+)\.webp(?:[?#].*)?$/.exec(original.getAttribute('src') || '');
    if (!file) return;
    const ice = window.cdqTerrainTheme?.winterIcon?.(file[2]);
    if (ice) original.style.setProperty('--module-ice-image',ice);
    const signature = family + '/' + palette;
    if (node.getAttribute('data-cdq-rendered') === signature) return;
    if (original.hasAttribute('data-cdq-rendered')) original.removeAttribute('data-cdq-rendered');
    const restore = () => { if (node !== original) node.replaceWith(original); };
    // Metal uses Terrain's own signed WebP. For other families only use the
    // selector's drawing for the same action, with the untouched image as fallback.
    // BMW keeps Terrain's own WebP set, swapped in place like Metal's.
    const src = original.getAttribute('src') || '';
    if (family === 'bmw') {
      const bmwSrc = src.replace('/cdq-one/assets/icons/', '/cdq-one/assets/icons-bmw/');
      if (src !== bmwSrc) original.setAttribute('src', bmwSrc);
      original.setAttribute('data-cdq-rendered', signature);
      if (node !== original) node.replaceWith(original);
      return;
    }
    if (file[1]) original.setAttribute('src', src.replace('/cdq-one/assets/icons-bmw/', '/cdq-one/assets/icons/'));
    if (!iconFamilies.has(family)) return restore();
    try {
      const key = file[2];
      const art = window.cdqPersonalNavigationArt?.(key, family) ||
        window.cdqActionArtworkV2657?.(key, family, palette);
      if (!art) return restore();
      const template = document.createElement('template');
      template.innerHTML = art;
      const svg = template.content.firstElementChild;
      if (svg?.localName !== 'svg' || svg.querySelector('script,foreignObject')) return restore();
      svg.classList.add('ic');
      svg.setAttribute('data-cdq-rendered',signature);
      svg.setAttribute('aria-hidden','true');
      svg.setAttribute('focusable','false');
      for (const dim of ['width','height']) svg.setAttribute(dim, original.getAttribute(dim) || '28');
      for (const image of svg.querySelectorAll('image')) {
        image.addEventListener('error', () => {
          // Do not retry a failed asset until the appearance actually changes.
          if (!svg.isConnected) return;
          original.setAttribute('data-cdq-rendered',signature);
          svg.replaceWith(original);
        }, {once:true});
      }
      iconNodes.set(svg,original);
      node.replaceWith(svg);
    } catch { restore(); }
  }

  const target = '[data-cdq-theme-name],img.ic,svg.ic[data-cdq-rendered]';
  function decorate(node) {
    if (node.hasAttribute('data-cdq-theme-name')) {
      if (node.textContent !== label) node.textContent = label;
    } else matchIcon(node);
  }
  function refresh() {
    const theme = window.cdqTerrainTheme?.read?.();
    for (const name of names) {
      const key = '--skin-' + name;
      const value = theme?.vars?.[key];
      if (typeof value === 'string' && value) root.style.setProperty(key,value);
      else root.style.removeProperty(key);
    }
    root.toggleAttribute('data-cdq-native-gradient', theme?.isDefaultGradient === true);
    root.toggleAttribute('data-cdq-light', theme?.light === true);
    if (theme?.season === 'christmas') root.setAttribute('data-cdq-season','christmas');
    else root.removeAttribute('data-cdq-season');
    label = theme?.label || 'Apparence d’étalonnage';
    family = theme?.icons || 'metal-music';
    palette = theme?.light ? 'light' : 'dark';
    document.querySelectorAll(target).forEach(decorate);
  }
  // A route builds a new title and new actions. Observe only inserted elements,
  // never the text of a draft or style changes from the theme itself.
  const inserted = new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) {
      if (node.nodeType !== 1 || !node.isConnected) continue;
      if (node.matches(target)) decorate(node);
      else node.querySelectorAll(target).forEach(decorate);
    }
  });
  window.addEventListener('cdq:terrain-theme',refresh);
  inserted.observe(document.body,{childList:true,subtree:true});
  document.addEventListener('cdq:dispose', () => {
    inserted.disconnect();
    window.removeEventListener('cdq:terrain-theme',refresh);
  }, {once:true});
  refresh();
})();

    document.addEventListener('click',e=>{
      const a=e.target.closest('a[href^="#"]');
      if(!a||e.defaultPrevented)return;
      e.preventDefault();
      jump(a.getAttribute('href'));
    });
    if(window.cdqNativePdfDownloadResultV2657){
      const original=view.cdqNativePdfDownloadResultV2657;
      const result=(...args)=>{try{window.cdqNativePdfDownloadResultV2657(...args)}finally{original?.(...args)}};
      view.cdqNativePdfDownloadResultV2657=result;
      cleanups.push(()=>{if(view.cdqNativePdfDownloadResultV2657===result)view.cdqNativePdfDownloadResultV2657=original});
    }
    return {window,document,dispose,get ready(){return started},
      async start(){await One.init();started=!!One.db()&&!lifetime.signal.aborted;return started},
      busy(){return !!(One.busy?.()||One.team?.editing()||shell.querySelector('dialog[open]'))},
      route(name){jump('#'+name)}};
  }catch(error){dispose();throw error}
}

  let panel,workspace,active,visible=false,attempt=0,epoch=0,booting=true,asked=false;
  let previousBack,resolveFirst,deadline,checking,mounting;
  const first=new Promise(r=>{resolveFirst=r});
  const schedule=platform==='pc'&&parent.location.hash==='#cdq-one-horaire';
  const valid=()=>!!active&&active.api===window.cdqOneDelegate&&active.stamp===api.current();
  const status=()=>window.cdqDriveEntryV2632?.status?.();
  const denied=()=>['denied','offline','error'].includes(status());
  const blocked=(leavingSelection=false)=>root.classList.contains('cdq-workspace-reader-open')||parent.cdqReaderBusyV2679?.()||
    !leavingSelection&&(document.body.classList.contains('selection-active')||root.classList.contains('selection-active'))||
    document.querySelector('dialog[open]:not(#cdqCalibrationDialogV2565)')||
    (document.activeElement?.matches('input,textarea,select,[contenteditable]')&&!document.activeElement?.matches('#cdqPcFileSearch,#companySearch'))||
    Array.from(document.querySelectorAll('[aria-modal="true"],.modal-overlay,#companyMenu')).some(el=>
      !el.closest('#cdqSettingsModalV2294')&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');
  const priority=()=>blocked()||!!window.cdqReaderWorkspaceV2767?.()?.clientId||
    window.cdqWorkspaceV2638?.active()||api.editing()||document.hidden;
  const guardPanel=()=>workspace?.document.querySelector('dialog[open],#team-locked');
  // Keep the existing kg ↔ lb form and GRADS page exactly as supplied.
  // Additional units reuse the same offline converter as the native page.
  async function otherUnits(){
    if(root.dataset.cdqWorkspace!=='calcul')return;
    const card=document.getElementById('cdqCalculPanel-convert');
    if(!card||card.querySelector('[data-cdq-other-units]'))return;
    const {convertMass,massUnits}=await import(new URL('./weighing-calculations-v2638.mjs',document.baseURI).href);
    if(!card.isConnected||card.querySelector('[data-cdq-other-units]'))return;
    const box=document.createElement('details');
    box.dataset.cdqOtherUnits='';
    box.innerHTML='<summary>Autres unités de masse</summary><form><div class="cdq-workspace-grid">'+
      '<label>Valeur<input name="amount" inputmode="decimal" required></label>'+
      '<label>De<select name="from"></select></label><label>Vers<select name="to"></select></label></div>'+
      '<div class="cdq-workspace-actions"><button type="button">Inverser</button><button>Convertir</button></div>'+
      '<output class="cdq-workspace-result" aria-live="polite"></output></form>';
    const form=box.querySelector('form'),out=form.querySelector('output');
    const {amount,from,to}=form.elements;
    const units=Object.keys(massUnits);
    const fill=(field,choices,value)=>{
      field.replaceChildren(...choices.map(u=>new Option(u,u)));
      if(choices.includes(value))field.value=value;
    };
    fill(from,units,'g');
    function targets(value){
      // kg ↔ lb stays exclusively in the original form.
      const standard=u=>u==='kg'||u==='lb';
      fill(to,units.filter(u=>u!==from.value&&!(standard(u)&&standard(from.value))),value);
    }
    targets('kg');
    from.onchange=()=>targets(to.value);
    form.oninput=()=>{out.textContent=''};
    const calculate=()=>{
      try{
        const n=convertMass(amount.value,from.value,to.value);
        if(!Number.isFinite(n))throw Error('Entrez une masse valide.');
        out.textContent=n.toLocaleString('fr-CA',{maximumSignificantDigits:12})+' '+to.value;
      }catch(e){out.textContent=e.message}
    };
    form.onsubmit=e=>{e.preventDefault();calculate()};
    form.querySelector('[type=button]').onclick=()=>{
      const unit=from.value;
      from.value=to.value;targets(unit);
      if(amount.value)calculate();
    };
    card.append(box);
  }
  new MutationObserver(()=>otherUnits().catch(()=>{}))
    .observe(root,{attributes:true,attributeFilter:['data-cdq-workspace']});
  otherUnits().catch(()=>{});
  function finish(){
    if(!booting)return;
    booting=false;clearTimeout(deadline);resolveFirst();
  }
  function cancelInitial(){if(booting){++attempt;finish()}}
  function begin(){
    if(!asked||!booting||!valid())return;
    if(priority())cancelInitial();else go(schedule?'plan':'day');
  }
  function firstView(){
    if(!asked&&booting){
      asked=true;
      if(!navigator.onLine||denied()||priority())cancelInitial();
      else{
        deadline=setTimeout(cancelInitial,10000);
        if(valid())begin();else check();
      }
    }
    return first;
  }
  let switchingMode=false;
  function sessionBusy(){
    if(!workspace)return false;
    const w=workspace, one=w.window.One;
    if(!w.ready||w.busy())return true;
    const remote=one.remote();
    return !!(remote?.dirty||remote?.pending||remote?.reload||guardPanel()||
      w.document.querySelector('#plOrder,#plAppointment,[data-dirty]'));
  }
  // This read-only projection only exists while the signed-in account has the
  // original deadline screen open. Never hand its controller the team database.
  function deadlineSchedule(){
    const desk=document.getElementById('deadline-panel');
    const session=window.cdqDeadlineSession?.();
    if(!desk?.open||!session||!valid()||switchingMode||
       String(session.owner).trim().toLowerCase()!==window.cdqDriveEntryV2632?.approvedEmail())return null;
    if(!workspace?.ready){
      if(!mounting)prepare().catch(()=>{});
      return null;
    }
    const one=workspace.window.One,m=one.remote(),scope=m?.scope;
    const state=one.team.status();
    if(!scope||state==='denied'||scope.role!==active.role||scope.actor!==active.actor||
        scope.space!==active.space||!one.team.active)return null;
    const db=one.db(),now=Math.floor(Date.now()/60000);
    const confirmed=navigator.onLine!==false&&state==='synced'&&!m.pending&&!m.dirty&&!m.reload;
    const key=JSON.stringify([session.sessionId,session.clients.map(c=>c.id),active.role,m.base,db.revision,confirmed,now]);
    if(deadlineMemo?.key===key&&deadlineMemo.data===db&&deadlineMemo.active===active)
      return deadlineMemo.projection;
    const authorized=new Set(session.clients.map(c=>c.id));
    const clients=new Map(),orders=new Map();
    const names=new Map(db.users.map(u=>[u.id,u.name]));
    for(const o of db.orders){
      if(o.kind!=='calibration'||o.sourceOrderId||o.status!=='open'||
         !authorized.has(o.clientId)||!one.canSee(o.id))continue;
      const record={id:o.id,number:o.number,count:o.scaleCount,visits:[],missed:false,completed:false};
      orders.set(o.id,record);
      if(!clients.has(o.clientId))clients.set(o.clientId,[]);
      clients.get(o.clientId).push(record);
    }
    const seen=new Set();
    for(const v of db.visits){
      const ref=orders.get(v.orderId);
      if(!ref||!v.id||seen.has(v.id)||v.cancelled||v.canceled||
         ['cancelled','canceled','deleted'].includes(v.status)||!v.userIds?.length)continue;
      seen.add(v.id);
      if(v.userIds.every(id=>one.visitDone(v.id,id))){ref.completed=true;continue}
      try{
        const date=v.end<v.start?new Date(Date.parse(v.date+'T00:00:00Z')+86400000).toISOString().slice(0,10):v.date;
        const end=one.localMinute(date,v.end),start=one.localMinute(v.date,v.start);
        if(end<=now||end<=start){ref.missed=true;continue}
        ref.visits.push({date:v.date,start:v.start,tech:v.userIds.map(id=>names.get(id)||'Équipe').join(', ')});
      }catch{ref.missed=true}
    }
    // Seules les coordonnées utiles des compagnies autorisées sont proposées au Bureau.
    const contacts=new Map();
    if(scope.role==='bureau'&&one.office())for(const item of db.clients){
      if(!authorized.has(item.id))continue;
      const c=one.effectiveContact(item);
      contacts.set(c.id,{contact:c.contact||'',phone:c.phone||'',site:c.site||''});
    }
    const projection={clients,contacts,confirmed,role:active.role};
    deadlineMemo={key,data:db,active,projection};
    return projection;
  }
  // Le bouton Planifier prépare un formulaire. Seule sa validation crée le bon ou la visite.
  function planDeadline(clientId,count,orderId,leaveList){
    const session=window.cdqDeadlineSession?.();
    const agenda=deadlineSchedule(),one=workspace?.window.One;
    if(!session?.canWrite||!agenda?.confirmed||agenda.role!=='bureau'||!one?.office()||
       !session.clients.some(c=>c.id===clientId)||!one.client(clientId)||
       !Number.isSafeInteger(count)||count<1||typeof leaveList!=='function')return false;
    if(orderId&&!agenda.clients.get(clientId)?.some(o=>o.id===orderId))return false;
    if(workspace.busy()||workspace.document.querySelector('#plOrder [data-team-edit],#plAppointment [data-team-edit]'))return false;
    if(!leaveList())return false;
    return go('plan',clientId,{deadline:session.sessionId,count,orderId});
  }
  let deadlineMemo=null;
  function releaseSchedule(){
    deadlineMemo=null;
    window.dispatchEvent(new Event('cdq:schedule-reset'));
  }

  // Projection éphémère de la seule session active. Le menu doit déjà être accessible.
  function serviceDirectory(){
    const d=window.cdqDirectorySession3059?.();
    if(!valid()||switchingMode||!d?.canWrite||!d.sessionId||
       String(d.owner).trim().toLowerCase()!==window.cdqDriveEntryV2632?.approvedEmail())return null;
    const clients=d.clients.filter(c=>/^[a-zA-Z0-9_-]{1,160}$/.test(c.id))
      .map(c=>({id:c.id,name:c.nom}));
    return {sessionId:d.sessionId,clients,selected:clients.some(c=>c.id===d.folderId)?d.folderId:''};
  }
  // Lecture éphémère uniquement. Le serveur confirme les deux profils
  // sur la même identité et le même espace, y compris après la lecture.
  async function loadPersonalDay(w,date){
    const pinned=active,one=w.window.One;
    const live=()=>{
      const account=one.who();
      if(!valid()||active!==pinned||w!==workspace||!navigator.onLine||
         pinned.modes?.length!==2||one.current()?.name!=='day'||one.team.status()==='denied'||
         !visible||account.id!==pinned.actor||account.role!==pinned.role)throw gate();
    };
    live();
    if(!/^\d{4}-\d\d-\d\d$/.test(date))throw gate();
    const session=await relay('session',[]);
    live();
    if(session.actor!==pinned.actor||session.space!==pinned.space||session.role!==pinned.role||
       session.modes?.length!==2)throw gate();
    const result=await relay('dispatch',['/cdq-one/qualification/team?myDay='+date,{
      method:'GET',headers:{Authorization:'Bearer '+session.token,'X-One-Space':session.space,'X-One-Actor':session.actor}
    }]);
    const r=result.ok?await result.json():null;
    live();
    const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_.:-]{1,160}$/.test(x);
    const clock=x=>typeof x==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x);
    const ids=new Set();
    if(r?.stage!=='cdq-one-v1'||r.actor!==pinned.actor||r.role!==pinned.role||r.space!==pinned.space||
       r.date!==date||!Array.isArray(r.visits)||r.peer===pinned.actor||
       r.peer!==null&&(!id(r.peer)||!one.db().users.some(u=>u.id===r.peer&&u.active!==false&&
         u.role===(r.role==='bureau'?'terrain':'bureau')))||
       r.visits.length&&(!r.peer||r.role!=='terrain'))throw gate();
    for(const v of r.visits){
      if(!id(v?.id)||ids.has(v.id)||v.date!==date||!clock(v.start)||!clock(v.end)||
         Object.keys(v).sort().join(',')!=='date,end,id,name,number,start,title'||
         [v.number,v.name,v.title].some(x=>typeof x!=='string'))throw gate();
      ids.add(v.id);
    }
    return {peer:r.peer,visits:r.visits};
  }
  async function loadServiceSite(w,id){
    const pinned=active, d=serviceDirectory(),one=w.window.One, base=one.remote()?.base;
    const site=d?.clients.find(c=>c.id===id);
    const current=()=>{
      const now=serviceDirectory(),m=one.remote();
      return site && w===workspace && w.ready && visible && active===pinned && !switchingMode &&
        now?.sessionId===d.sessionId && now.clients.some(c=>c.id===id&&c.name===site.name) &&
        one.team.active && one.team.status()!=='denied' && one.current().name==='newOrder' &&
        m?.scope?.role==='terrain' && m.scope.actor===pinned.actor && m.scope.space===pinned.space &&
        Number.isSafeInteger(base) && base>0 && m.base===base && !m.reload;
    };
    if(!current()||!navigator.onLine)throw gate();
    const session=await relay('session',[]);
    if(!current()||session.role!=='terrain'||session.space!==pinned.space||session.actor!==pinned.actor)throw gate();
    const result=await relay('dispatch',['/cdq-one/qualification/team?serviceSite='+id,{
      method:'GET',headers:{Authorization:'Bearer '+session.token,'X-One-Space':session.space,'X-One-Actor':session.actor}
    }]);
    const reply=result.ok?await result.json():null,client=reply?.client;
    if(!current()||reply?.stage!=='cdq-one-v1'||reply.rev!==base||reply.role!=='terrain'||
       reply.actor!==pinned.actor||reply.space!==pinned.space||client?.id!==id||client.name!==site.name||
       Object.keys(client).sort().join(',')!=='account,address,contact,email,id,name,phone,site'||
       Object.values(client).some(v=>typeof v!=='string'))throw gate();
    return {client,current};
  }

  let serviceRow;
  // En revenant par Étalonnage, afficher uniquement les résultats déjà
  // liés au bon. La date du PDF ou son nom ne prouvent pas une visite.
  function calibrationSummary(site){
    if(!site||!workspace?.ready||!valid()||switchingMode)return '';
    const one=workspace.window.One,m=one.remoteState(),scope=one.remoteScope();
    if(!scope||scope.actor!==active.actor||scope.role!==active.role||scope.space!==active.space||
       !one.team.active||one.team.status()==='denied'||m.reload||!one.calibrations)return '';
    const data=one.db(),actor=one.who()?.id;
    if(!actor||!data?.orders||!data.visits)return '';
    const rows=[];
    for(const o of data.orders){
      if(o.clientId!==site||o.kind!=='calibration'||o.sourceOrderId||o.status!=='open'||
         !one.canSee(o.id)||!data.visits.some(v=>v.orderId===o.id&&!v.cancelled&&!v.canceled&&
           !['deleted','cancelled','canceled'].includes(v.status)&&v.userIds?.includes(actor)))continue;
      const count=one.calibrations.sheets(o).length,skipped=one.calibrations.deferred(o).length;
      const remaining=Math.max(0,o.scaleCount-count-skipped);
      rows.push(o.number+' · '+count+' sur '+o.scaleCount+' au bon'+
        (skipped?' · '+skipped+' reportée'+(skipped>1?'s':''):'')+
        (remaining?' · '+remaining+' à vérifier':''));
    }
    if(!rows.length)return '';
    if(one.team.status()!=='synced'||m.pending||m.dirty||navigator.onLine===false)
      rows.push('État local · synchronisation à vérifier');
    return rows.join('\n');
  }
  function serviceShortcut(){
    const actions=document.getElementById('cdqClientActionsV2640');
    const d=actions&&serviceDirectory();
    const summary=d?.selected?calibrationSummary(d.selected):'';
    if(!summary){serviceRow?.remove();serviceRow=null;return}
    if(!serviceRow){
      serviceRow=document.createElement('div');
      serviceRow.style.cssText='grid-column:1/-1;flex:1 0 100%;min-width:0';
      const progress=document.createElement('small');
      progress.style.cssText='white-space:pre-line;overflow-wrap:anywhere;line-height:1.45';
      progress.setAttribute('role','status');
      serviceRow.append(progress);
    }
    const progress=serviceRow.firstElementChild;
    if(progress.textContent!==summary)progress.textContent=summary;
    if(serviceRow.parentNode!==actions)actions.insertBefore(serviceRow,actions.querySelector(':scope > #cdqSendPendingRowV2892'));
  }
  for(const name of ['cdq:mode-state','cdq:schedule-reset','cdq:client-content-ready-v2745','cdq:access-ready','cdq:drive-cleared-v2632','cdq:access-state-v2527'])
    window.addEventListener(name,serviceShortcut);
  new MutationObserver(rows=>{
    if(rows.some(r=>r.target.id==='cdqClientActionsV2640'||r.target.closest?.('#companyButton')||
      Array.from(r.addedNodes).some(n=>n.id==='cdqClientActionsV2640'||n.querySelector?.('#cdqClientActionsV2640'))))serviceShortcut();
  }).observe(document.body,{subtree:true,childList:true});
  // Nouveau rapport uniquement. L'adresse demeure liée à la sélection et à
  // l'affectation confirmée, même si le dossier met du temps à s'ouvrir.
  async function reportServiceAddress(id,name,owner,sessionId){
    const pinned=active,w=workspace,one=w?.window.One;
    if(!pinned||!w?.ready||!sessionId||!name||!owner||!validCompanyKey(id))return null;
    const {base,serial}=one.remoteState();
    if(!Number.isSafeInteger(base)||base<1)return null;
    const matches=s=>s?.actor===pinned.actor&&s.role===pinned.role&&s.space===pinned.space;
    const addressFor=data=>{
      if(!data)return '';
      const companies=data.clients.filter(c=>c.id===id);
      const sites=data.siteInstructions?.filter(s=>s.id===id);
      if(companies.length!==1||companies[0].name!==name||sites?.length!==1)return '';
      const address=sites[0].address;
      if(typeof address!=='string'||address.length>1000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(address))return '';
      if(pinned.role==='terrain'){
        const orders=new Set(data.orders.filter(o=>o.clientId===id&&o.status==='open'&&one.canSee(o.id)).map(o=>o.id));
        if(!data.visits.some(v=>orders.has(v.orderId)&&!v.cancelled&&!v.canceled&&
          !['deleted','cancelled','canceled'].includes(v.status)&&v.userIds?.includes(pinned.actor)))return '';
      }else if(pinned.role!=='bureau'||!one.office())return '';
      return address.trim().replace(/\s+/gu,' ');
    };
    const current=()=>{
      if(!navigator.onLine||!valid()||switchingMode||pinned!==active||w!==workspace||!w.ready||
         !one.team.active||one.team.status()!=='synced'||!matches(one.remoteScope()))return '';
      const m=one.remoteState(),d=serviceDirectory();
      if(m.base!==base||m.serial!==serial||m.dirty||m.pending||m.reload||d?.selected!==id||
         d.sessionId!==sessionId||window.cdqDriveEntryV2632.approvedEmail()!==owner)return '';
      const clients=d.clients.filter(c=>c.id===id),actor=one.who();
      if(clients.length!==1||clients[0].name!==name||actor.id!==pinned.actor||actor.role!==pinned.role)return '';
      return addressFor(one.db());
    };
    const address=current();
    if(!address||addressFor(one.remote().original)!==address)return null;
    // Le contrôle depuis la révision courante ne modifie pas la file de One.
    // Une panne ou un accès retiré laisse l'adresse vide, sans bloquer la saisie.
    const controller=new AbortController();
    let timer;
    const deadline=new Promise(resolve=>{timer=setTimeout(()=>{controller.abort();resolve(null)},2500)});
    async function confirm(){
      const session=await relay('session',[]);
      if(controller.signal.aborted||!matches(session)||current()!==address)return null;
      const result=await relay('dispatch',['/cdq-one/qualification/team?since='+base,{
        method:'GET',signal:controller.signal,headers:{Authorization:'Bearer '+session.token,
          'X-One-Space':session.space,'X-One-Actor':session.actor}
      }]);
      const reply=result.ok?await result.json():null;
      if(controller.signal.aborted||reply?.stage!=='cdq-one-v1'||reply.unchanged!==true||
         reply.rev!==base||!matches(reply)||current()!==address)return null;
      return ()=>{try{return current()===address?address:''}catch{return ''}};
    }
    try{return await Promise.race([confirm(),deadline])}
    finally{clearTimeout(timer)}
  }
  function companyProfile(id){
    if(!valid()||switchingMode||!workspace?.ready||!window.cdqDriveEntryV2632?.canRead()||
       !document.getElementById('companyMenu')?.getClientRects().length)return null;
    const one=workspace.window.One, scope=one.remote()?.scope;
    if(scope?.actor!==active.actor||scope.role!==active.role||scope.space!==active.space||
       !one.team.active||one.team.status()==='denied')return null;
    const c=one.effectiveContact(one.client(id));
    return c?{site:c.site,address:c.address,contact:c.contact,phone:c.phone,email:c.email}:null;
  }
  // Le sélecteur sert à rechercher, la fiche ne s’ouvre que pour le dossier confirmé.
  function profileMatches(directory,c){
    if(!directory||!c)return false;
    const matches=directory.clients.filter(row=>row.id===c.id);
    return matches.length===1&&matches[0].name===c.name;
  }
  function canOpenProfile(id,session){
    const d=window.cdqReaderWorkspaceV2767?.();
    if(!valid()||switchingMode||!d?.ready||!session||d.sessionId!==session||!validCompanyKey(id)||
       d.clientId!==id||!d.owner||d.owner!==window.cdqDriveEntryV2632?.approvedEmail())return false;
    const directory=serviceDirectory();
    if(!directory||directory.sessionId!==session||directory.selected!==id)return false;
    if(!workspace?.ready)return true;
    const one=workspace.window.One, scope=one.remoteScope();
    return scope?.actor===active.actor&&scope.role===active.role&&scope.space===active.space&&
      one.team.active&&!['blocked','conflict','denied'].includes(one.team.status())&&
      !one.remoteState().reload&&profileMatches(directory,one.client(id));
  }
  function showProfile(id,session){
    if(!canOpenProfile(id,session))return;
    window.cdqCompanyChooserV2674?.close?.();
    if(blocked()){
      window.alert('Termine la sélection ou la saisie en cours avant d’ouvrir la fiche.');
      return;
    }
    return go('client',id,{profileSession:session});
  }
  Object.defineProperty(window,'cdqTerrainHost',{value:Object.freeze({
    ...(platform==='pc'?{beforeNative,backIfVisible:()=>visible&&back()}:{}),
    canOpenProfile,companyProfile,reportServiceAddress,showProfile,firstView,cancelInitial,deadlineSchedule,planDeadline,navMode:()=>valid()&&active.modes.length===2?active.role:'',
    /* Lot 9 (30.45) : l'interrupteur Bureau/Terrain vit dans la coquille, a
       cote du compte (PC : bloc compte de la barre laterale). Le montage
       expose l'etat et la bascule; la coquille rend le bouton et ecoute
       l'evenement 'cdq:mode-state' pour se repeindre. */
    modeState:()=>valid()&&active?{role:active.role,modes:[...active.modes]}:null,
    switchMode:()=>{switchView()},
    sessionBusy:()=>switchingMode||sessionBusy(),
    openResources:actor=>{
      if (!canManageUsers() || switchingMode || (actor!==undefined &&
          (!actor || !['terrain','bureau'].includes(actor.role) ||
           typeof actor.id!=='string' || !/^[a-f0-9]{32}$/.test(actor.id)))) return;
      return go('team',actor?.id,actor?.role);
    },
    listAccess:()=>api.access({action:'list'}),
    setAccess:(email,modes,revision,name)=>api.access({action:'set',email,modes,revision,name})
  })});
  function sealAdmin(){
    return valid()&&active.role==='bureau'&&window.cdqDriveEntryV2632?.isSessionAdmin?.()===true;
  }
  function canManageUsers(){
    return valid()&&active.role==='bureau'&&window.cdqTerrainAccounts?.available()===true;
  }
  /* Lot 9 (30.45), complete par le correctif controles : l'interrupteur
     Bureau/Terrain vit dans la coquille PC, a cote du compte (barre
     laterale); le montage publie l'etat ('cdq:mode-state') et recoit la
     bascule. Sur Android, aucune zone nom/statut n'existe : l'acces au
     deuxieme mode reste dans Reglages, a cote du compte, sous la meme
     forme d'interrupteur a bascule bleu. Garde : si la coquille bureau
     reelle est active (cdqDesktopModel2 charge), c'est elle qui sert
     l'interrupteur et le montage n'injecte rien dans Reglages. */
  let switchButton;
  function removeModeButton(){
    switchButton?.remove();
    switchButton=null;
  }
  function modeButton(){
    if(!valid()||active.modes.length!==2||window.cdqDesktopModel2)return removeModeButton();
    const modal=document.getElementById('cdqSettingsModalV2294');
    const area=modal?.querySelector('.cdq-settings-v2294');
    const open=()=>modal?.isConnected&&!modal.hidden&&getComputedStyle(modal).display!=='none';
    if(!area||!open())return;
    if(switchButton?.parentNode===area&&switchButton.dataset.modeSwitch===active.role)return;
    removeModeButton();
    const current=active.role==='terrain'?'Terrain':'Bureau';
    const next=current==='Terrain'?'Bureau':'Terrain';
    const b=document.createElement('button');
    b.type='button';
    b.id='cdqModeToggle';
    b.dataset.modeSwitch=active.role;
    b.setAttribute('aria-label','Mode '+current+'. Passer à CDQ '+next);
    b.title='Passer à CDQ '+next;
    b.style.cssText='display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;margin:0 0 10px;padding:9px 4px;background:none;border:none;cursor:pointer;text-align:left;color:inherit';
    const track=document.createElement('span');
    track.style.cssText='position:relative;flex:none;width:40px;height:22px;border-radius:11px;background:linear-gradient(180deg,#1785ed,#0c58ae);border:1px solid #77ceff';
    const knob=document.createElement('span');
    knob.style.cssText='position:absolute;top:2px;'+(active.role==='bureau'?'left:20px':'left:2px')+';width:16px;height:16px;border-radius:50%;background:#eaf5ff';
    track.append(knob);
    const texts=document.createElement('span');
    texts.style.cssText='display:flex;flex-direction:column;gap:1px';
    const caption=document.createElement('b');
    caption.textContent='Mode '+current;
    const name=document.createElement('small');
    name.textContent='Passer à CDQ '+next;
    texts.append(caption,name);
    b.append(track,texts);
    b.addEventListener('click',e=>{
      e.preventDefault();
      if(switchingMode||switchButton!==b||!b.isConnected||!open()||!valid()||
        active.modes.length!==2||active.role!==b.dataset.modeSwitch)return;
      // Sur Android, Réglages est une page. Sa fermeture renverrait à Étalonnage.
      if(platform==='android'){
        switchView({modal,open:()=>switchButton===b&&b.isConnected&&open()});
        return;
      }
      // Conserver la navigation native du PC.
      modal.querySelector('#cdqSettingsCloseV2294')?.click();
      if(switchButton===b&&!open())switchView();
    });
    switchButton=b;
    area.prepend(b);
  }
  window.addEventListener('cdq:settings-opened',modeButton);
  function announceMode(){
    modeButton();
    window.dispatchEvent(new CustomEvent('cdq:mode-state'));
  }

  // A mode change may originate on a native screen, even before the team
  // panel has been mounted. Keep completed selections and protect edits.
  function unsafeModeChange(){
    if(sessionBusy()||blocked()||document.hidden)return true;
    if(visible)return false;
    return Array.from(document.querySelectorAll('input:not([type=hidden]),textarea,[contenteditable=true]'))
      .some(el=>el.getClientRects().length&&!el.disabled&&!el.readOnly&&
        (el.isContentEditable?el.textContent.trim():
          !['button','range','color','submit'].includes(el.type)&&
          (['checkbox','radio'].includes(el.type)?el.checked!==el.defaultChecked:el.value!==el.defaultValue)));
  }
  function rememberSettings(modal){
    const tabs=modal.querySelector('.cdq-settings-tabs');
    const panel=modal.querySelector('.cdq-settings-panel:not([hidden])');
    const top=panel?.scrollTop,focused=document.activeElement===switchButton;
    return ()=>{
      if(!tabs?.isConnected||modal.hidden||getComputedStyle(modal).display==='none')return;
      // Seul l’onglet équipe est reconstruit selon les nouveaux droits.
      // Ne jamais réutiliser ses anciens boutons ni relancer les autres onglets.
      if(panel?.id==='cdq-settings-panel-equipe'&&tabs.querySelector('#cdq-settings-tab-sizes[aria-selected="true"]'))
        tabs.querySelector('#cdq-settings-tab-equipe:not([data-cdq-accounts-only])')?.click();
      const current=modal.querySelector('.cdq-settings-panel:not([hidden])');
      if(current&&current.id===panel?.id)current.scrollTop=top;
      if(focused&&document.activeElement===document.body)switchButton?.focus({preventScroll:true});
    };
  }
  async function switchView(settings){
    if(switchingMode||!valid()||active.modes.length!==2)return;
    if(unsafeModeChange()){
      window.alert('Termine ta saisie et attends la sauvegarde avant de changer de mode.');return;
    }
    const old=active,previousView=visible,route=attempt;
    switchingMode=true;
    
    try{
      const next=await api.switchMode(old.role==='bureau'?'terrain':'bureau',old.stamp,
        ()=>valid()&&active===old&&visible===previousView&&route===attempt&&
          (!settings||settings.open())&&!unsafeModeChange());
      const restore=settings&&rememberSettings(settings.modal);
      lock();
      await check();
      if(valid()){
        // Le nouveau profil est autorisé. Laisser le dernier clic choisir la
        // destination pendant le chargement commun, protégé par attempt.
        if(!settings)void go('day');
        else if(active.actor===next.actor&&active.space===next.space&&active.role===next.role)restore();
      }
    }catch(error){
      if(!valid())lock();
      if(error.status!==401)window.alert('Changement de mode impossible. Vérifie tes accès, la connexion et les sauvegardes en attente.');
    }finally{switchingMode=false;announceMode()}
  }
    const gate=()=>Object.assign(Error('Session CDQ One interrompue.'),{status:401});
  async function relay(method,args){
    const pinned=active;
    if(!panel?.isConnected||!valid())throw gate();
    const value=await pinned.api[method](...args);
    if(pinned!==active||!valid())throw gate();
    return value;
  }
  // Ne pas exposer les identifiants des reçus ignorés à la fenêtre Terrain.
  const receiptPages3080=new WeakMap();
  const authority=Object.freeze({
    stage:'qualification',team:true,separateFiles:true,
    // Le bon ne reçoit jamais les octets du rapport, une URL ou les réponses du lecteur.
    async calibrationReceipts(child,visitId,reportId='',linkedOnly=false,refresh=false){
      if(typeof linkedOnly!=='boolean'||typeof refresh!=='boolean'||linkedOnly&&reportId||refresh&&(linkedOnly||reportId))throw gate();
      const pinned=active, one=child?.One, here=one?.current(), orderId=here?.params?.order;
      const directory=window.cdqReaderWorkspaceV2767?.();
      if(!valid() || !directory?.ready || !directory.owner || !one?.team?.active ||
         one.team.status?.()==='denied' || !orderId || (here.name!=='order'&&!(linkedOnly&&here.name==='report'&&!here.params.id)) ||
         child!==workspace?.window)throw gate();
      const job=one.order(orderId), visit=one.visit(visitId), account=one.who()?.id;
      if(!job || job.kind!=='calibration' || job.status!=='open' ||
         !visit || visit.orderId!==job.id || (here.params.visit && here.params.visit!==visit.id) ||
         !one.canSee(job.id) || !(one.office()||visit.userIds.includes(account)) ||
         !toutesLesCompagnies.some(c=>c.id===job.clientId) || one.signed(orderId,visit.id))throw gate();
      const clientId=job.clientId;
      const guard=()=>{
        const now=one.current(), host=window.cdqReaderWorkspaceV2767?.();
        if(!valid()||active!==pinned||!visible||!workspace?.ready||!panel?.isConnected||panel.inert||
           child!==workspace.window||!host?.ready||host.owner!==directory.owner||
           one.who()?.id!==account||one.order(orderId)!==job||one.visit(visitId)!==visit||
           !one.canSee(orderId)||job.status!=='open'||one.signed(orderId,visitId)||
           !one.team?.active||job.clientId!==clientId||visit.orderId!==job.id||
           !(one.office()||visit.userIds.includes(account))||!toutesLesCompagnies.some(c=>c.id===clientId)||
           one.team.status?.()==='denied'||now.name!==here.name||now.params.order!==job.id||now.params.visit!==here.params.visit||
           (now.name==='report'&&(!linkedOnly||now.params.id)))throw gate();
      };
      guard();
      const storage=await window.cdqReportEngineSelectorV2754.client();
      guard();
      if(refresh){
        // Seulement sur demande depuis le bon. Aucune réponse locale transmise.
        const allowed=()=>{try{guard();return true}catch{return false}};
        const prior=receiptPages3080.get(visit);
        const owner=directory.owner;
        const skipped=prior&&prior.pinned===pinned&&prior.owner===owner&&prior.clientId===clientId&&prior.storage===storage
          ?prior.skipped:new Set();
        receiptPages3080.delete(visit);
        const {added,unverified,remaining}=await storage.recoverReceipts3071({account:owner,clientId,active:allowed,skipped});
        guard();
        if(remaining)receiptPages3080.set(visit,{pinned,owner,clientId,storage,skipped});
        return {added,unverified,remaining};
      }
      const ok=r=>r?.account===directory.owner && r.context?.clientId===job.clientId && r.context?.reportId &&
        !r.deleted && !r.blocked && !r.remoteDeletedV2784 && !r.pending && r.dataSaved===true &&
        r.pdf?.status==='confirmed' && r.pdf.fileId && r.pdf.fileId===r.context.fileId &&
        !!r.pdf.driveRevision && Number.isSafeInteger(r.serverRevision) &&
        r.serverRevision>0 && r.pdf.revision===r.serverRevision && !storage.receiptOutdated3080?.(r);
      if(linkedOnly){
        // Limité aux inscriptions de la visite. Ne jamais relire Drive, envoyer,
        // ni déduire une suppression de l'absence d'un reçu sur cet appareil.
        const rows=await storage.metadata({clientId});
        guard();
        const records=new Map();
        for(const r of rows){
          if(r?.account!==directory.owner||r.context?.clientId!==clientId||!r.context.reportId)continue;
          const id=r.context.reportId;
          records.set(id,records.has(id)?null:r);
        }
        return (visit.calibrations||[]).map(({reportId,scaleId,revision,clientId:linkedClient})=>{
          const r=linkedClient===clientId&&records.get(reportId);
          const localRevision=Number.isSafeInteger(r?.serverRevision)&&r.serverRevision>0?r.serverRevision:null;
          let state='unknown';
          if(r&&!r.blocked&&!r.remoteDeletedV2784&&Number.isSafeInteger(revision)&&revision>0){
            if(r.pending)state='pending';
            else if(localRevision>=revision&&r.context.baseRevision===localRevision){
              if(r.deleted===true&&r.deleteAck===true&&r.pending===false&&r.context.fileId&&
                 (!r.pdf?.fileId||r.pdf.fileId===r.context.fileId))state='deleted';
              else if(ok(r))state=localRevision>revision?'newer':'current';
            }
          }
          return {reportId,scaleId,revision,localRevision,state};
        });
      }
      if(!reportId){
        let rows=await storage.metadata({clientId});
        guard();
        // Relever les résultats ne doit ni envoyer les réponses locales, ni
        // réarmer une suppression, ni débloquer une sauvegarde en conflit.
        // Seules les données reçues dont le PDF reste à confirmer sont relues.
        const pending=rows.filter(r=>r?.account===directory.owner&&r.context?.clientId===clientId&&
          r.context.reportId&&r.context.destinationId&&r.payload?.requestId&&r.pending&&r.dataSaved===true&&
          !r.blocked&&!r.deleted&&!r.remoteDeletedV2784&&Number.isSafeInteger(r.serverRevision)&&r.serverRevision>0)
          .sort((a,b)=>(b.savedAt||0)-(a.savedAt||0)).slice(0,6);
        if(pending.length){
          let timer;
          try{
            const checks=pending.map(r=>storage.verifyPublication3070({source:'report-save',owner:directory.owner,
              jobId:r.context.reportId,clientId,folderId:r.context.destinationId,fileId:r.pdf?.fileId||r.context.fileId||'',
              requestId:r.payload.requestId,reportRevision:r.serverRevision}));
            await Promise.race([Promise.allSettled(checks),new Promise(resolve=>{timer=setTimeout(resolve,1800)})]);
          }finally{clearTimeout(timer);}
          guard();
          rows=await storage.metadata({clientId});
          guard();
        }
        return rows.filter(ok).sort((a,b)=>(b.savedAt||0)-(a.savedAt||0)).map(r=>({
          reportId:r.context.reportId, name:String(r.name||'Rapport').slice(0,220), revision:r.serverRevision
        }));
      }
      const {nativeMetadata,reportConclusion3080}=await import(new URL('historical-metadata-v2866.mjs',document.baseURI).href);
      guard();
      const r=await storage.get(reportId);
      guard();
      if(!ok(r) || r.context.reportId!==reportId)return null;
      const meta=nativeMetadata(r.fields), key=s=>String(s||'').trim().normalize('NFC').toUpperCase();
      const ref='Rév. '+r.serverRevision+' · '+(key(meta.identification)||'repère absent')+' · '+(key(meta.numeroSerie)||'série absente')+' · '
      if(meta.reportDate!==visit.date)throw Error(ref+'date du rapport '+(meta.reportDate||'absente')+', visite du '+visit.date+'.')
      if(!key(meta.identification)||key(meta.identification).length>160||key(meta.numeroSerie).length>160)
        throw Error(ref+'vérifie le repère et le numéro de série dans Étalonnage.')
      if(!['conforming','nonconforming'].includes(meta.conformity)){
        const issue=reportConclusion3080?.(r.fields)?.issue
        const reason={
          multiple:'Plusieurs conclusions sont visibles.',
          mismatch:'La conclusion visible et le statut écrit ne concordent pas.',
          unfinished:'La conclusion est encore provisoire.',
          unrecognized:'Le statut ne permet pas de déterminer la conformité.',
          missing:'La conclusion finale manque.'
        }[issue]||'La conclusion finale reste à vérifier.'
        throw Object.assign(Error(ref+'PDF synchronisé, résultat non évaluable. '+reason+
          ' Dans Étalonnage, vérifie les mesures et la conclusion, enregistre le rapport puis actualise les résultats du bon.'),
          {code:'CDQ_CONCLUSION_UNKNOWN'})
      }
      return {reportId,clientId:job.clientId,revision:r.serverRevision,date:meta.reportDate,
        scaleId:key(meta.identification),serial:key(meta.numeroSerie),conformity:meta.conformity};
    },
    async openCompany(child,portal=false,visitKey=''){
      const pinned=active;
      const host=()=>valid() && active===pinned && workspace?.ready && visible && panel?.isConnected &&
        child===workspace.window && !panel.inert && !document.hidden && !parent.cdqReaderBusyV2679?.() &&
        !document.querySelector('dialog[open],#legacy-pdf-reader,#cdqReaderFrame') &&
        !document.documentElement.classList.contains('cdq-workspace-reader-open') &&
        !child.document.querySelector('dialog[open],#team-locked');
      if(!host())return 'busy';
      const one=child.One, route=one.current();
      const documents=portal==='documents',fromCard=route.name==='client'&&validCompanyKey(route.params.client)
      const state=one.remote()
      const shift=documents&&state.original?.visits?.find(v=>v.id===visitKey)
      const jobId=documents?shift?.orderId:route.params.order
      const canPrepare=()=>{
        const v=one.visit(visitKey)
        return route.name==='day'&&!!shift&&v?.orderId===jobId&&one.canSee(jobId)&&
          one.order(jobId)?.status==='open'&&!one.remote()?.dirty&&!one.remote()?.pending&&
          (one.office()||v.userIds.includes(one.who().id)&&shift.userIds.includes(one.who().id))&&
          typeof window.cdqOffline24?.open==='function'&&!window.cdqOffline24.job?.running
      }
      if(!one.team?.active||!(documents?canPrepare():fromCard||['order','drive'].includes(route.name)&&jobId&&one.canSee(jobId)))return 'unavailable'
      const row=state.original?.orders?.find(o=>o.id===jobId);
      const company=state.original?.clients?.find(c=>c.id===(fromCard?route.params.client:row?.clientId));
      if(!company || !state.scope || !Number.isSafeInteger(state.base)||state.base<1)return 'pending';
      const unchanged=()=>{
        if(!host() || child.One!==one || one.current().name!==route.name ||
           (documents?!canPrepare():one.current().params.order!==jobId) ||
           (fromCard?one.current().params.client!==company.id:one.order(jobId)?.clientId!==company.id||!one.canSee(jobId)) ||
           one.client(company.id)?.name!==company.name || one.who()?.id!==state.scope.actor)return false;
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
      root.removeAttribute('data-terrain-view');
      let status;
      try{status=pinned.api.selectCompany(company.id,company.name,pinned.stamp)}
      finally{if(visible)root.setAttribute('data-terrain-view','')}
      if(status==='ok' && host()){
        leave();
        if(documents){
          const target=window.cdqReaderWorkspaceV2767?.()
          if(!valid()||active!==pinned||!target?.ready||target.clientId!==company.id||
             target.owner!==window.cdqDriveEntryV2632?.approvedEmail()||String(compagnieSelectionnee)!==company.id)return 'unavailable'
          await window.cdqOffline24.open()
        }
        if(fromCard&&portal===true&&valid()&&active===pinned&&String(compagnieSelectionnee)===company.id){
          const button=document.getElementById('cdqClientPortalButton20261028');
          if(button&&!button.disabled)button.click();
          else window.afficherMessage?.('Dossier ouvert. Ouvre Page client dès que le chargement est terminé.',true);
        }
      }
      return status;
    },
    authorize:()=>relay('session',[]),
    dispatch:(path,options)=>relay('dispatch',[path,options])
  });

  function size(){
    if(!visible||!panel)return;
    const pc=platform==='pc',r=nav.getBoundingClientRect(),h=header.getBoundingClientRect();
    const margin=pc?Math.max(6,Math.round(innerWidth*.009)):0;
    const left=pc?Math.max(0,Math.ceil(Math.max(r.right,h.right)))+margin:0;
    // Même ancrage que Réglages (workspace-v2638.mjs). La marge appartient au contenu.
    const top=pc?margin:Math.max(0,Math.ceil(h.bottom));
    // Le clavier déplace le menu hors du cadre. On utilise sa boîte mesurée,
    // qui inclut déjà la marge système si elle est gérée par le navigateur.
    const bottom=pc?margin:root.dataset.cdqKeyboard==='1'?0:Math.max(0,Math.ceil(innerHeight-r.top));
    Object.assign(panel.style,{top:top+'px',left:left+'px',bottom:bottom+'px',right:margin+'px'});
  }
  if(window.ResizeObserver){
    const ro=new ResizeObserver(size);
    ro.observe(header);ro.observe(nav);
  }
  window.addEventListener('resize',size);
  window.addEventListener('cdq:keyboard-insets-v2653',size);
  window.visualViewport?.addEventListener('resize',size);
  window.addEventListener('cdq:terrain-theme',()=>requestAnimationFrame(size));
  function back(){
    if(!visible)return previousBack?.()??false;
    const one=workspace.window.One;
    if(one.hostBack?.()===true)return true;
    if(guardPanel())one.back();
    else if(one.current().name==='day')leave();
    /* Lot 11 (30.45) : à la racine d'un onglet, le fil est épuisé — on reste
       en place, sauf la fiche client (onglet Étalonnage) qui rend la main à
       la page workspace d'où elle a été ouverte. */
    else if(one.back()==='root'&&['client','clients'].includes(one.current().name))leave();
    return true;
  }
  function leave(){
    ++attempt;
    if(visible&&parent.cdqHandleAndroidBackV2602===back)parent.cdqHandleAndroidBackV2602=previousBack;
    visible=false;root.removeAttribute('data-terrain-view');
    if(panel){panel.hidden=true;panel.inert=true}
    if(active)window.cdqTerrainNav.update('calibration');
    serviceShortcut();
    window.cdqWorkspaceV2638?.measure?.();
    finish();
  }
  function dismissSettings(){
    if(platform!=='pc')return true;
    // Réglages peut s'ouvrir par un raccourci avant que le sélecteur adopte la page.
    const modal=document.getElementById('cdqSettingsModalV2294');
    const open=()=>modal?.isConnected&&!modal.hidden&&getComputedStyle(modal).display!=='none';
    if(!open())return true;
    modal.querySelector('#cdqSettingsCloseV2294')?.click();
    return !open();
  }
  function clearPage(){
    const ws=window.cdqWorkspaceV2638;
    if(ws?.active())ws.navigate('',{userInitiated:true});
    window.scrollTo({top:0,behavior:'instant'});
  }
  function beforeNative(){
    if(visible)return calibration();
    // Empêcher une ouverture lente de recouvrir le dernier choix. Laisser
    // au sélecteur ses retours dans une même catégorie et ses propres gardes.
    ++attempt;finish();
    return true;
  }
  function calibration(){
    if(!valid()||blocked()||visible&&guardPanel())return false;
    if(!dismissSettings())return false;
    leave();clearPage();
    document.getElementById('companyButton')?.focus({preventScroll:true});
    return true;
  }
  function selected(){
    announceMode();
    if(valid() && workspace?.window.One?.db()){
      window.cdqTerrainNav.noticeCount(workspace.window.One.noticeCount());
    }
    if(visible&&workspace?.ready)window.cdqTerrainNav.update(workspace.window.One.current().name);
  }
  function action(type){
    if(type==='due'&&window.cdqCanOpenDeadlinesV3059?.()!==true)return;
    if(type==='due'||type==='calc'){
      // Saved links, notifications and the office shortcut must use the same
      // command as the original rail, including its access and draft checks.
      if(valid()&&visible&&!switchingMode){
        nav.querySelector(type==='due'?'[data-open-deadlines]':'[data-workspace-route="calcul"]')?.click();
      }
      return;
    }
    if(type==='users'&&canManageUsers()&&calibration())window.cdqTerrainAccounts.open();
    if(type==='revoked'){lock();return}
    if(type==='return'||type==='calibration')calibration();
    if(type==='settings'&&calibration())window.cdqUnifiedSettings.open();
    if(type==='more'){nav.focus();return}
    if(type==='retry'){leave();unmount();check(true)}
  }
  function unmount(){
    workspace?.dispose();workspace=null;panel?.remove();panel=null;mounting=null;
  }
  // L'indicateur global de Drive est caché dans certaines pages de
  // Réglages. Garder les destinations accessibles, même pendant l'avis.
  let directoryNotice;
  function clearDirectoryNotice(){
    directoryNotice?.remove();
    directoryNotice=null;
  }
  function showDirectoryNotice(){
    clearDirectoryNotice();
    const tip=directoryNotice=document.createElement('div');
    tip.id='cdq-directory-notice';
    tip.setAttribute('role','alert');
    tip.style.cssText='position:fixed;z-index:2147483600;top:max(12vh,env(safe-area-inset-top));'+
      'left:50%;transform:translateX(-50%);width:min(92vw,30rem);box-sizing:border-box;'+
      'border:1px solid #ffbd61;border-radius:12px;padding:12px 16px;pointer-events:none;'+
      'background:linear-gradient(120deg,#132c49,#071324);color:#fff;font:600 16px/1.4 system-ui';
    document.body.append(tip);
    tip.textContent='Le répertoire des clients doit être synchronisé avec CDQ Drive. Avise le bureau, puis rouvre l’onglet.';
    setTimeout(()=>{if(directoryNotice===tip)clearDirectoryNotice()},10000);
  }
  async function prepare(){
    if(workspace?.ready)return workspace;
    if(mounting)return mounting;
    panel=document.createElement('section');
    panel.id='cdq-unified-panel';panel.setAttribute('aria-label',active.role==='bureau'?'CDQ Bureau':'CDQ Terrain');
    panel.hidden=true;panel.inert=true;
    document.body.append(panel);
    const pinned=active, initial=panel;
    const live=()=>{if(pinned!==active||!valid()||initial!==panel)throw gate()};
    const apiForSession=Object.freeze({...authority,
      authorize:async()=>{live();return authority.authorize()},
      dispatch:async(...args)=>{live();return authority.dispatch(...args)}});
    const w=workspace=mountPages(panel,platform,apiForSession,t=>{if(initial===panel)action(t)},selected);
    w.window.One.canManageUsers=()=>w===workspace&&canManageUsers();
    w.window.One.canReadSeals=()=>w===workspace&&pinned===active&&sealAdmin();
    w.window.One.openSeals=async holder=>{
      const one=w.window.One;
      const here=()=>holder?.isConnected&&initial===panel&&visible&&!panel.inert&&
        w===workspace&&pinned===active&&one.current().name==='seals'&&one.office()&&sealAdmin()&&
        one.team?.active&&one.team.status()!=='denied'&&one.remoteScope()?.actor===pinned.actor;
      const rpc=async(action,payload)=>{
        if(!here()||!['list','download','markSent','reopen'].includes(action)||!navigator.onLine)throw gate();
        const reply=await window.cdqAppelServeur('cdqBrisBureauV1',[action,payload]);
        if(!here())throw gate();
        return reply;
      };
      try{
        const {monterBris}=await import(new URL('./bris-bureau.mjs',document.baseURI).href);
        const telecharger=async pdf=>{
          const {telechargerBris}=await import(new URL('./bris-bureau-telecharger.mjs',document.baseURI).href);
          if(!here())throw gate();
          return telechargerBris(pdf,here);
        };
        if(here())monterBris(holder,{actif:here,rpc,telecharger});
        else if(holder?.isConnected)holder.textContent='Accès au bureau à confirmer.';
      }catch{
        if(here())holder.textContent='Ouverture impossible. Sélectionnez à nouveau Bris de sceau.';
      }
    };
    w.window.One.canOpenDeadlines=()=>w===workspace&&valid()&&window.cdqCanOpenDeadlinesV3059?.()===true;
    w.window.One.serviceDirectory=()=>w===workspace?serviceDirectory():null;
    w.window.One.profileMatches=c=>{
      if(w!==workspace||!valid()||switchingMode)return false;
      const directory=serviceDirectory();
      // Hors connexion, conserver la saisie locale. Un écart connu interdit l’écriture.
      return !directory?.clients.length||profileMatches(directory,c);
    };
    w.window.One.loadServiceSite=id=>loadServiceSite(w,id);
    w.window.One.dayVisible=()=>w===workspace&&valid()&&visible&&!panel?.inert;
    w.window.One.pairedDay=()=>w===workspace&&valid()&&active.modes?.length===2;
    w.window.One.loadPersonalDay=date=>loadPersonalDay(w,date);
    // Le WebView exige le pont de téléchargement des PDF. Le navigateur
    // confirme seulement la demande et Android retourne son propre reçu.
    w.window.One.exportQuote=async(name,blob,current)=>{
      live();
      const {downloadPdf}=await import(new URL('./pdf-download-v2657.mjs',document.baseURI).href);
      live();
      if(!visible||!w.window.One.office()||!current())return;
      const receipt=await downloadPdf(blob,name);
      if(w===workspace&&valid()&&visible&&current())w.window.One.toast(receipt);
    };
    mounting=w.start().then(ok=>{
      if(!ok||w!==workspace||initial!==panel)throw gate();
      return w;
    });
    return mounting;
  }
  const validCompanyKey=value=>typeof value==='string'&&/^[a-zA-Z0-9_.:-]{1,160}$/.test(value);
  async function go(route,clientKey,request,fromRail=false){
    if(!valid()||switchingMode&&route!=='day')return;
    const shortcut=route==='clients'||route==='client'&&validCompanyKey(clientKey)||['audit','feedback','alerts'].includes(route) || (['teamSettings','team'].includes(route)&&active.role==='bureau');
    if(!shortcut&&!window.cdqTerrainNav.routes().includes(route))return;
    // Seul un clic volontaire sur une destination PC peut terminer une
    // sélection. Un changement de compte, de choix ou une tâche la protège.
    const leaving=fromRail&&platform==='pc'&&!visible&&document.body.classList.contains('selection-active');
    const selection=()=>JSON.stringify(window.cdqSelectionStateV20261208?.().capture());
    const busy=()=>window.cdqDriveWritesPendingV2746?.()||
      window.cdqFileDeletionV2746?.activeForClient?.(String(typeof compagnieSelectionnee==='undefined'?'':compagnieSelectionnee||''));
    if(blocked(leaving)||visible&&guardPanel()||leaving&&busy()){finish();return}
    if(fromRail&&platform==='pc')finish();
    const chosen=leaving&&selection();
    const ticket=++attempt;
    try{
      const w=workspace?.ready?workspace:await prepare();
      if(ticket!==attempt||!valid()||w!==workspace)return;
      const one=w.window.One,scope=one.remote().scope;
      if(!scope||scope.actor!==active.actor||scope.space!==active.space||scope.role!==active.role)throw gate();
      if(route==='client'&&request?.profileSession&&!canOpenProfile(clientKey,request.profileSession)){
        finish();
        if(window.cdqReaderWorkspaceV2767?.()?.clientId===clientKey)
          window.alert('Ouverture impossible. Vérifie le client, tes affectations et la synchronisation dans Sauvegardes.');
        return;
      }
      if(booting&&priority()){cancelInitial();return}
      if(route==='team'&&clientKey&&(!canManageUsers()||!one.office()))return;
      const current=one.current().name;
      const edit=w.document.querySelector('#plOrder [data-team-edit],#plAppointment [data-team-edit]');
      const resume=edit&&((route==='orders'&&current==='newOrder')||(route==='plan'&&current==='appointment'));
      if(edit&&!resume&&current!==route&&!window.confirm('Quitter sans enregistrer la saisie en cours ?'))return;
      if(leaving){
        if(!chosen||blocked(true)||busy()||selection()!==chosen){finish();return}
        window.quitterModeSelection?.();
      }
      if(!visible&&blocked()){finish();return}
      if(!dismissSettings())return;
      if(!visible){
        clearPage();
        previousBack=parent.cdqHandleAndroidBackV2602;parent.cdqHandleAndroidBackV2602=back;
        visible=true;root.setAttribute('data-terrain-view','');panel.hidden=false;panel.inert=false;
        size();
      }
      if(route==='plan'&&request?.deadline!==undefined){
        const s=window.cdqDeadlineSession?.(),order=request.orderId&&one.db().orders.find(o=>o.id===request.orderId);
        if(!s?.canWrite||s.sessionId!==request.deadline||!one.office()||!one.client(clientKey)||
           !s.clients.some(c=>c.id===clientKey)||request.orderId&&
           (!order||order.clientId!==clientKey||order.kind!=='calibration'||order.status!=='open'||!one.canSee(order.id))){
          leave();return false;
        }
        if(order)one.go('appointment',{order:order.id});
        else one.go('newOrder',{client:clientKey,dueCount:String(request.count)});
        selected();finish();return true;
      }else if(route==='client'){
        if(!one.client(clientKey)){leave();return}
        one.go('client',{client:clientKey});
      }else if(route==='team'&&clientKey){
        const actor=one.db().users.find(u=>u.id===clientKey&&u.role===request&&u.active!==false);
        if(actor)one.go('team',{type:'user',id:actor.id});
        else{
          one.go('team');
          one.toast('La fiche doit être synchronisée. Actualise les accès avant de réessayer.','error');
        }
      }else if(route==='quotes'&&request)one.fromLead(request);
      else if(route==='day'&&w.window.location?.hash==='#day'){
        // Le panneau déjà monté ne reçoit pas de hashchange au retour.
        w.document.querySelector('#cdq-personal-day')?.dispatchEvent(new Event('cdq:day-refresh'));
      }else if(!resume)w.route(route);
      clearDirectoryNotice();selected();finish();
    }catch(error){
      if(ticket!==attempt)return;
      const report=!booting;
      leave();unmount();
      if(error?.status===409&&error.code==='ONE_COMPANY_CHANGED'){
        showDirectoryNotice();
      }else if(report)window.afficherErreur?.(new Error('La journée est indisponible. Vérifie la connexion au compte.'));
    }
  }
  // La connexion du sélecteur peut être revenue avant le service de modes.
  // Ne jamais accorder un mode en lisant la préférence locale.
  let modeRetry;
  const modeDelays=[1500,4500,12000];
  function stopModeRetry(){
    clearTimeout(modeRetry);
    modeRetry=undefined;
  }
  function retryMode(stamp,n){
    const ready=()=>!active&&!document.hidden&&navigator.onLine!==false&&
      api===window.cdqOneDelegate&&!api.suspended()&&api.current()===stamp;
    if(n>=modeDelays.length||!ready())return;
    modeRetry=setTimeout(()=>{
      modeRetry=undefined;
      if(ready())check(false,n+1);
    },modeDelays[n]);
  }
  function lock(){
    clearDirectoryNotice();
    stopModeRetry();
    ++epoch;++attempt;
    if(active)leave();
    removeModeButton();
    active=null;checking=null;releaseSchedule();
    unmount();
    window.cdqTerrainNav.detach();window.cdqUnifiedSettings.detach();
  }
  async function check(force=false,retry=0){
    stopModeRetry();
    if(active&&!valid())lock();
    const stamp=api.current();
    if(stamp==null){
      if(asked&&(denied()||status()==='allowed'&&!api.suspended()))cancelInitial();
      return;
    }
    if(active&&!force&&active.modes!==api.modes?.()){active.modes=api.modes();announceMode()}
    if(active&&!force){window.cdqUnifiedSettings.attach({role:active.role,show:go});return}
    if(checking?.stamp===stamp)return;
    const ticket=++epoch;checking={ticket,stamp};
    try{
      const auth=await api.session(force);
      if(ticket!==epoch||stamp!==api.current()||api!==window.cdqOneDelegate)return;
      if(active&&(active.actor!==auth.actor||active.space!==auth.space||active.role!==auth.role)){lock();return}
      if(!active){
        const {role,actor,space}=auth;
        active={api,stamp,role,actor,space,modes:auth.modes};
        if(!window.cdqTerrainNav.attach({go,calibration,role,seals:sealAdmin()})){lock();return}
        window.cdqUnifiedSettings.attach({role,show:go});
        announceMode();begin();
      }else{active.modes=auth.modes;announceMode();window.cdqUnifiedSettings.attach({role:active.role,show:go})}
    }catch(error){
      if(ticket===epoch){
        if(!valid()||[401,403].includes(error.status))lock();
        finish();
        if([408,500,502,503,504].includes(error.status))retryMode(stamp,retry);
      }
    }
    finally{if(checking?.ticket===ticket)checking=null}
  }
  function refresh(){
    if(api.suspended()){lock();if(status()!=='pending')finish()}else check();
  }
  // Réveiller la synchronisation ordinaire, sans vider un formulaire actif.
  for(const event of ['cdq:client-renamed','cdq:directory-changed','cdq:file-restored-v2746']){
    window.addEventListener(event,()=>{
      if(valid()&&workspace?.ready)workspace.window.One?.team?.wake?.()
    })
  }
  window.addEventListener('cdq-one:authority',e=>{if(e.detail===window)refresh()});
  window.addEventListener('cdq:drive-settled-v2927',()=>{if(denied())cancelInitial()});
  window.addEventListener('online',()=>check(true));
  window.addEventListener('offline',()=>{stopModeRetry();cancelInitial()});
  window.addEventListener('pagehide',()=>{lock();finish()});
  window.addEventListener('pageshow',()=>check());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopModeRetry();else check(true)});
  if(platform==='pc'){
    function protect(){
      const prior=window.cdqPcUpdateSafetyV2695;
      if(typeof prior!=='function'||prior.unified)return;
      const safe=async(...args)=>!switchingMode&&!sessionBusy()&&await prior.apply(window,args)&&!sessionBusy();
      safe.unified=true;window.cdqPcUpdateSafetyV2695=safe;
    }
    protect();window.addEventListener('load',protect,{once:true});
  }
  check();
})();
