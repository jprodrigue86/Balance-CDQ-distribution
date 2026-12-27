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
          if(route==='team'&&body!==undefined&&response.status===422&&!response.redirected&&
             /^application\/json\b/i.test(response.headers?.get('content-type')||'')){
            // Seul le motif connu passe le pont. Aucun texte fourni par le serveur.
            const data=await response.json().catch(()=>null);
            if(current()===null||s!==last||controller.signal.aborted)throw denied();
            if(data?.ok===false&&data.code==='ONE_CALIBRATION_RECHECK')failure.code=data.code;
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
        legacy,expiresAt:v.expiresAt,signedPreview:v.signedPreview===true,...catalog(v.references)});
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
        /^\/cdq-one\/qualification\/team(\?(?:file=[a-f\d]{64}|signal|signed-preview|signed-copy|myDay=\d{4}-\d\d-\d\d|serviceSite=[a-zA-Z0-9_-]{1,160}|since=[1-9]\d{0,15}))?$/.exec(path);
      if(!match||current()===null||!lease||lease.expiresAt<=Date.now())throw denied();
      const {method,body,signal,headers}=options;
      if(match[1]?.startsWith('?myDay=')&&(method!=='GET'||lease.modes.length!==2))throw denied(403);
      if(match[1]?.startsWith('?serviceSite=')&&(method!=='GET'||lease.role!=='terrain'))throw denied(403);
      if(match[1]?.startsWith('?signed-')&&(!lease.signedPreview||method!=='POST'))throw denied(403);
      if(method!==(body===undefined?'GET':'POST')||body!==undefined&&typeof body!=='string'||
        headers?.Authorization!=='Bearer '+lease.token||headers['X-One-Space']!==lease.space||
        headers['X-One-Actor']!==lease.actor)throw denied(403);
      return send(last,'team'+(match[1]||''),body,signal,{
        'Authorization':'Bearer '+lease.token,'X-One-Space':lease.space,
        'X-One-Actor':lease.actor,'X-CDQ-Session':last.token,
        'Accept':'application/vnd.cdq.one-soumissions+json, application/vnd.cdq.one-2212+json, application/json'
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
const actionsSuspendues=new Set(['calFlat','catCreate','catRate','catAdd','catRemove','catSet','catStock','catExtra','catDelExtra','catAdjust','catInvoice','catPayment'])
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
const storage={
 async init(){
  const team=One.team
  const storeName=team.active?await team.database():'cdq-one-qualification-v1'
  conn=await new Promise((resolve,reject)=>{
   const r=indexedDB.open(storeName,1)
   r.onupgradeneeded=()=>r.result.createObjectStore('app')
   r.onsuccess=()=>resolve(r.result)
   r.onblocked=r.onerror=()=>reject(Error('Le stockage privé est inaccessible.'))
  })
  if(lifetime.signal.aborted){conn.close();throw Error('Session interrompue')}
  window.onDispose(()=>conn.close())
  conn.onversionchange=()=>conn.close()
  const existing=team.active?await this.read('document'):null
  const initial=team.active?await team.initial(existing,seed):{data:seed(),remote:{base:0}}
  if(!existing||initial.refresh){
   const prepared=await prepareRow({data:initial.data,remote:initial.remote})
   await new Promise((resolve,reject)=>{
   const tx=conn.transaction('app','readwrite')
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
  return new Promise((resolve,reject)=>{
   const tx=conn.transaction('app'),os=tx.objectStore('app'),req=os.get(key)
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
 async commit(record,expected,backup=false,serial,mode=''){
  const prepared=await prepareRow(record)
  return new Promise((resolve,reject)=>{
   let error
   const tx=conn.transaction('app','readwrite'),os=tx.objectStore('app'),r=os.get('document')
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
async function saveTeam(next){
 // Un formulaire peut être resté ouvert pendant des écritures d'une autre
 // fenêtre. Garder son point de départ et préserver l'opération en attente.
 const first={data:next,remote:One.team.stage(next,remote)}
 let record=first,version=data.revision,serial=remote.serial
 for(let tries=0;tries<4;tries++){
  try{
   await storage.commit(record,version,false,serial,'compare')
   data=record.data;remote=record.remote;baseline=copy(data)
   One.team.announce()
   One.team.wake()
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
  if(One.team.active)return await saveTeam(next)
  const rmeta=copy(options.remote||remote)
  if(!options.remote)rmeta.dirty=true
  await storage.commit({data:next,remote:rmeta},revision,!!options.replace)
  data=next;remote=rmeta
 }catch(e){
  await storage.load()
  if(e.concurrent)go('queue')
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
const trailRootsV3045=new Set(['day','plan','orders','catalog','quotes','ops','approvals','team','invoices'])
const trailSectionsV3045={order:'orders',newOrder:'orders',lines:'orders',work:'orders',report:'orders',trips:'orders',dayEnd:'orders',appointment:'plan',client:'calibration',clients:'calibration',drive:'orders',hours:'day',time:'day',newItem:'catalog'}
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
 const authPages=['teamSettings','ops','team','approvals','invoices','finances','admin','newItem','opportunities']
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
  if(limite||p.name==='invoices'){
   const avis=document.createElement('p')
   avis.className='card muted'
   avis.textContent='Consultation seulement. Les tarifs et la facturation restent en attente de validation.'
   main.firstElementChild.prepend(avis)
  }
  main.scrollTop=navigate?0:pos
  if(navigate)main.focus({preventScroll:true})
  const ready=callbacks.splice(0);ready.forEach(f=>f())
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
   if(switching||persisting)return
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
window.One={busy:()=>switching||persisting,db,who,copy,acceptTeam,followTeam,office,order,visit,client,canSee,save,notify,esc,uid,today,money,fmtDate,hash,button,link,icon,route,act,go,back,current,redraw,after,toast,confirmAsk,download,print:()=>window.print(),init,home,host,bridge,storage,remoteState,ancienneVue,reponseConfirmee,remote:()=>copy(remote),routes,actions}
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
    for(const info of d.siteInstructions||[]){
      valid(only(info,'id access safety hours dock ppe sectors poRequired site contact phone email address') &&
        ids.clients.has(info.id) && !clientsInfo.has(info.id) &&
        Object.keys(info).every(k=>k==='poRequired'?typeof info[k]==='boolean':
          typeof info[k]==='string' && info[k].length<=2000),'Consignes de site invalides.')
      clientsInfo.add(info.id)
    }
    const requests=new Set()
    valid(d.equipmentRequests===undefined||Array.isArray(d.equipmentRequests))
    for(const r of d.equipmentRequests||[]){
      valid(only(r,'id clientId by qty spec date at response file kind prospect')&&id(r.id)&&!requests.has(r.id)&&
        (r.kind===undefined||['scale','installation','repair','calibration','parts','service','other'].includes(r.kind))&&
        (ids.clients.has(r.clientId)?r.prospect===undefined:r.clientId===''&&only(r.prospect,'name site address')&&
          label(r.prospect.name,180)&&['site','address'].every(k=>typeof r.prospect[k]==='string'&&r.prospect[k].length<=180))&&
        ids.users.has(r.by)&&integer(r.qty)&&r.qty>0&&r.qty<=9999&&day(r.date)&&stamp(r.at)&&
        only(r.spec,'contact email phone type usage load dimensions capacity division environment legal options wanted notes')&&
        Object.values(r.spec).every(x=>typeof x==='string'&&x.length<=500)&&
        (r.response===undefined||typeof r.response==='string'&&r.response.length<=1000)&&
        (r.file===undefined||file(r.file)&&only(r.file,'id orderId visitId name type data created include size')&&
          r.file.type==='image/jpeg'&&id(r.file.id)&&r.file.name.length<=145&&r.file.orderId===''&&r.file.visitId===''&&
          r.file.include===false&&stamp(r.file.created)&&integer(r.file.size)&&r.file.size>0&&r.file.size<=2*1024*1024),'Demande de soumission invalide.')
      requests.add(r.id)
    }
    const imagesByActor=new Map()
    for(const r of d.equipmentRequests||[])if(r.file){
      const total=(imagesByActor.get(r.by)||0)+r.file.size
      valid(total<=3*1024*1024,'Photos de demandes trop volumineuses.')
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
          valid(codes.get(o.id)?.size>=o.scaleCount,'Des balances restent à confirmer.')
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
      valid(byOrder.get(line.orderId)?.kind!=='calibration' && line.ref!=='CDQ-CAL-FLAT',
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
    for (const h of [...d.hours,...d.trips]) {
      valid(parent.has(h.visitId) && day(h.date) && clock(h.start) && clock(h.end) &&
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
    422:'Le serveur a refusé le format du dossier.'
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
    host.cdqOneReferences3028?.(auth)
    return auth
  }

  async function scope() {
    const {actor,space} = await authorization()
    return {actor,space}
  }

  async function request(body,expected,path=endpoint) {
    const auth = await authorization()
    if (expected && (expected.actor !== auth.actor || expected.space !== auth.space || (expected.role && expected.role !== auth.role)))
      reject('La session a changé. Aucun transfert effectué.',403)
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
    if (!response.ok && response.status===422 && response.code==='ONE_CALIBRATION_RECHECK')
      throw Object.assign(Error('Rapport à vérifier.'),{status:422,code:response.code})
    if (!response.ok) reject(messages[response.status] || 'Échange de qualification refusé.',response.status)
    valid(data?.stage === 'cdq-one-v1' && data.space === auth.space &&
      data.actor === auth.actor && integer(data.rev),'Réponse du serveur non reconnue.')
    return data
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
  const documents=d=>[...d.attachments,...collections.flatMap(k=>(d[k]||[]).map(x=>x.file).filter(Boolean))]
  function remap(d,convert){
    const next={...d,attachments:d.attachments.map(convert)}
    for(const key of collections)if(d[key])
      next[key]=d[key].map(x=>x.file?{...x,file:convert(x.file)}:x)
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
  async function exchange(expected,op,since){
    const path='/cdq-one/qualification/team'
    if(op&&separateFiles())op={...op,value:await compact(expected,op.value,path)}
    const body=op ? JSON.stringify(op) : undefined
    if(body && encoder.encode(body).length>WIRE)reject(messages[413],413)
    let d
    try{
      d=await request(body,expected,path+(!op&&since?'?since='+since:''))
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
  const api = Object.freeze({pack,open,validate,localFits,enabled,push,pull,scope,teamScope,exchange,signal,metadata,separateFiles,confirmedFiles,documents,pointer,previewAllowed,previewRemaining,verifySigned})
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
    for(const v of out.visits||[]){
      if(out.orders.some(o=>o.id===v.orderId&&o.status==='cancelled'))continue
      const start=Date.parse(v.date+'T'+v.start+':00Z')
      const end=Date.parse(v.date+'T'+v.end+':00Z')+(v.end<v.start?86400000:0)
      if(!(start<end))collision('visits')
      for(const key of [...v.userIds.map(u=>'user/'+u),...v.vehicleIds.map(a=>'vehicle/'+a)]){
        if(!agenda.has(key))agenda.set(key,[])
        agenda.get(key).push({start,end})
      }
    }
    for(const slots of agenda.values()){
      slots.sort((a,b)=>a.start-b.start)
      if(slots.some((x,i)=>i>0 && slots[i-1].end>x.start))collision('visits')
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
  const problem=e=>e?.code==='ONE_CALIBRATION_RECHECK'?recheck:({
    401:'Session expirée. Reconnecte-toi depuis Étalonnage.',
    403:'Accès refusé. Vérifie le compte, son rôle et l’affectation auprès du bureau.',
    409:'Deux personnes ont modifié la même fiche. Tes saisies restent sur cet appareil.',
    413:'Le dossier dépasse la taille permise. Garde la copie locale et consulte le bureau.',
    422:'Le dossier doit être vérifié avant la transmission. Ta copie locale est conservée.'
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
    const prefix=detail.startsWith(recheck)?recheck+' ':''
    reporting=id
    try{
      const row=await O.storage.read('document')
      if(row?.remote?.pending?.requestId!==id)return
      await O.sync.signal(scope,id,reason,affectedOrder(m.original,row.data))
      reported=id
      if(state===reason && O.remote().pending?.requestId===id){
        detail=prefix+'Alerte transmise au Bureau. Le travail reste sur cet appareil. Après correction, utilise Actualiser pour réessayer.'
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
      try{ack=await O.sync.exchange(scope,m.pending)}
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
        e.status===422||e.status===413?'blocked':offline?'offline':'retrying'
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
  function listLine(l,extra='',showMoney=true) {
    return '<div class="cat-line">'+split('<div><strong>'+e(l.name)+'</strong>'+sub([l.ugs||'UGS à confirmer',l.detail].filter(Boolean).join(' · '))+'</div>',
      badge(fmt(l.qty)+' '+l.unit))+(showMoney && office()?split(sub(valuation({...l,id:l.ref})),
      '<b class="amount">'+e(due(cents(l.price,l.qty)))+'</b>'):'')+extra+'</div>'
  }
  const combo = (o,l) => {
    const p = ['CDQ-CAL-FLAT','CDQ-CAL-EXTRA'].includes(l.ref) && o.kind==='calibration' ? {id:l.ref,sku:l.ugs,family:'Étalonnage',unit:l.unit} : refItem(l.ref)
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
       currentRef.expiresAt===session.expiresAt)return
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
    currentRef={actor,space,role,expiresAt,rows,lease:session.references}
  }
  Object.defineProperty(window,'cdqOneReferences3028',{value:receiveReferences})
  function visibleReferences(){
    const m=currentRef, s=O.remote()?.scope
    if (!s || !m || m.expiresAt<=Date.now() || m.actor!==s.actor || m.role!==s.role ||
        m.space!==s.space || who()?.id!==s.actor || office()!==(s.role==='bureau')) return []
    return m.rows
  }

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
        sub('Fiche en consultation. Le Bureau doit valider les tarifs avant la facturation.')))
    }
    if (args.ref) {
      const item=refItem(args.ref)
      if (!item || !canBrowse(item,c,o)) return blocked()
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
            '<div class="cat-result-bottom">'+badge(consult?'Consultation':p.upcoming?'À venir':fail?(p.note?'À vérifier':'À préciser'):(p.version?'Confirmé':'Relevé'),consult?'accent':fail?'warn':p.version?'good':'accent')+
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
      sub(visible.length?'Références en consultation. Les tarifs sont en attente de validation.':'Aucune référence autorisée chargée.'))+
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
    if(!form) return true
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
  const relevantHours = (p,t) => p.unit==='km' ? t.km :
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
        const expected = v && relevantHours(p,O.totals(o.id,v.id))
        const suggest = expected>0 ? button('Reprendre '+fmt(+expected.toFixed(3))+' '+p.unit+' réels','catActual',{},'small','time'):''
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
    const qty=relevantHours(priceFor(param().ref,c,date),O.totals(o.id,v.id))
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
    const others=orderLines(o,v).filter(l=>l.id!==editing).map(l=>({...l,group:grouping(refItem(l.ref))}))
    check(!others.some(l=>l.group==='forfait'&&['route','km'].includes(group) || group==='forfait'&&['route','km'].includes(l.group)),
      'Le transport est déjà couvert sur cette visite. Retirez la ligne incompatible.')
    const used=others.filter(l=>l.group===group).reduce((n,l)=>n+milli(l.qty),0)
    const actual=relevantHours(card,O.totals(o.id,v.id))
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
    if(o.kind==='calibration') return box(h('Étalonnage au forfait')+
      sub('Pour ajouter une pièce ou du temps de réparation, ouvre un appel de service distinct.')+
      visitLink(o,v)+(o.status==='open'?link('Nouvel appel de service','newOrder',{sourceOrderId:o.id,sourceVisitId:v?.id},'','add'):''))
    const list=v?[v]:visits(o)
    const contents=list.map(x=>{
      const lines=orderLines(o,x)
      const canEdit=editable(o,x)
      const scope={order:o.id,visit:x.id}
      return box(split(h(visitTag(x)),badge(canEdit?'Modifiable':'Verrouillée'))+
        (lines.map(l=>listLine(l,canEdit?link('Modifier','catalog',{...scope,ref:l.ref},'small','rename'):'')).join('') ||
          empty('Aucune ligne pour cette visite.'))+
        (canEdit?link('Ajouter une pièce ou un service','catalog',scope,'','add'):'')+
        row(link('Heures','time',scope,'small','time')+link('Trajets','trips',scope,'small','move')))
    }).join('')
    return wrap(split(h(c.name),visitLink(o,v))+
      row((v?link('Toutes les visites','lines',{order:o.id},'small','list'):'')+
        link('Soumissions','quotes',{order:o.id},'small','opportunities')+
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
  function requestForm(p){
    if(p.equipment!=='new'){
      const r=requestRows().find(x=>x.id===p.equipment)
      if(!r)return blocked()
      const client=identity(r)
      O.after(()=>O.paintRequest())
      return wrap(row(link('Soumissions','quotes',{},'small','back')+link('Sauvegardes','queue',{},'small','save'))+
        '<div id="cat-receipt" class="muted" role="status"></div>'+grid(box(h(client.name)+
        sub([client.site,client.address].filter(Boolean).join(' · '))+
        split(badge(category(r)),badge(requestState(r)))+
        sub(fmtDate(r.date)+' · '+(byId('users',r.by)?.name||'Équipe')+' · Quantité '+r.qty)+
        Object.entries(specFields).filter(([k])=>r.spec[k]).map(([k,label])=>'<div><b>'+e(label)+'</b><p style="white-space:pre-wrap">'+e(r.spec[k])+'</p></div>').join('')+
        (r.file&&O.validFile(r.file)?'<img style="max-width:100%" alt="Photo de la demande" src="'+e(r.file.data)+'">':'')+
        (r.response?box(h('Réponse du Bureau')+sub(r.response)):''))+
        (office()?box(h('Suivi du Bureau')+(r.by===who().id?'':input('reply','Message au technicien, sans prix',r.response||'','maxlength="1000"')+
          button('Transmettre la réponse','equipReply',{id:r.id},'small','send'))+
          (r.clientId?link('Créer un suivi commercial','opportunities',{new:'1',demande:r.id},'small','opportunities'):'')+
          offerForm(r)):'')))
    }
    const job=O.order(p.order)
    if(p.order&&(!job||!O.canSee(job.id)))return blocked()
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
            form.dataset.dirty='1'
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
        results();field('changeSite').hidden=true;search.focus()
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
      '<div class="stack" id="cat-request" data-client="'+e(c?.id||'')+'">'+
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
    const form=field('request'),actor=who().id
    check(form?.contains(el)&&el.isConnected,'Rouvre la demande.')
    const clientId=form.dataset.client,c=clientId&&O.client(clientId)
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
    check(initial===source()&&f===field('photo').files?.[0]&&(!clientId||O.client(clientId)===c),
      'La saisie a changé pendant la préparation. Vérifie les renseignements et transmets la demande de nouveau.')
    check(!requestRows().some(x=>x.clientId===clientId&&x.by===actor&&x.date===r.date&&x.qty===qty&&
      (x.kind||'scale')===kind&&JSON.stringify(x.prospect)===JSON.stringify(prospect||undefined)&&
      !x.response&&Object.keys(spec).every(k=>x.spec[k]===spec[k])),'Une demande identique est déjà ouverte aujourd’hui.')
    const next={...db(),equipmentRequests:[...arr('equipmentRequests'),r]}
    O.sync.validate(next)
    if(r.file)check(O.sync.localFits(next),'Espace insuffisant pour cette photo. Réduis la photo.')
    db().equipmentRequests=next.equipmentRequests
    notify((c||prospect).name+' · '+category(r)+' · '+spec.type,'quotes',{equipment:r.id},[])
    form.inert=true
    try{await save('Demande de soumission · '+(c||prospect).name)}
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
    const nav=split(h(c.name),visitLink(o))
    const tabs=orderQuotes(o).slice().reverse().map(t=>
      link(t.title+' · '+quoteLabel[t.status],'quotes',{order:o.id,quote:t.id},t.id===q?.id?'small primary':'small','opportunities')).join('')
    if(!q) return wrap(nav+grid(box(h('Soumissions du bon')+(tabs||empty('Aucune demande pour ce bon.')))+
      (o.status==='closed'?'':box(h('Nouvelle demande')+link('Demande détaillée','quotes',{order:o.id,equipment:'new'},'small','add')+input('title','Objet de la demande','','maxlength="130"')+
      input('message','Précisions','','maxlength="500"')+button('Créer la demande','catAsk',{},'','send')))))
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
    await save('Demande de soumission · '+o.number)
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
    const unpriced=rows.filter(l=>l.left>0&&!combo(o,l))
    const excessive=rows.some(l=>l.left<0)
    const supplements=rows.filter(l=>l.ref==='CDQ-CAL-EXTRA')
    const flat=rows.filter(l=>l.ref==='CDQ-CAL-FLAT')
    const incomplete=contract&&!contract.blocked&&(flat.length!==1||flat[0].qty!==1||
      supplements.length!==(contract.extras?1:0)||supplements.some(l=>
        l.qty!==contract.extras||l.price!==contract.unit||l.visitId!==flat[0].visitId||l.unit!=='chaque'))
    const uncertain=mismatch||excessive||unpriced.length||contract?.blocked||incomplete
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
      mismatch?'Préparation antérieure à rapprocher avec les lignes du bon':'',
      incomplete?'Supplément à rapprocher avec le décompte final':'',
      contract?.blocked?'Décompte, forfait ou tarif des suppléments à vérifier':'',
      unpriced.length?unpriced.length+' ligne(s) à chiffrer':'',
      excessive?'Quantité déjà préparée trop élevée':'',
      !rows.length?'Aucune ligne de facture':'',
      pending?'Synchronisation en attente':''].filter(Boolean)
    const prepared=sent.reduce((n,i)=>n+i.cents,0),received=sent.reduce((n,i)=>n+i.received,0)
    return {rows,projected,centsOpen,concerns,contract,numbers,po,prepared,received,unpaid:prepared-received}
  }
  const remaining=n=>n===null?'À vérifier':dollars(n)
  function reviewBox(o,r){
    if(!office())return ''
    const c=r.contract
    return box(h('Contrôle du bon')+
      stat('Commande (PO)',e(r.numbers.join(' · ')||(r.po===false?'Facultative':'À vérifier')))+
      (c?sub(c.count+' balance(s) · '+(c.included??'—')+' comprise(s) · '+(c.extras??'—')+' en supplément')+
        (!c.blocked?sub((c.extras?c.extras+' × '+money(c.unit)+' = '+money(c.delta):'Aucun supplément')+
          ' · Forfait ajusté à '+money(c.total)):''):'')+
      stat('Déjà préparé',e(dollars(r.prepared)))+stat('Reste à préparer',e(remaining(r.centsOpen)))+
      stat('Règlements consignés',e(dollars(r.received)))+stat('Préparations non réglées',e(dollars(r.unpaid)))+
      r.concerns.map(warn).join(''))
  }
  O.toBill=()=>{
    if(!office())return ''
    const dueRows=orders().filter(o=>['review','approved','closed'].includes(o.status)&&!o.noBill)
      .map(o=>({o,...review(o)})).filter(r=>r.centsOpen||r.concerns.length||r.unpaid)
    return box(split(h('Travaux et soldes'),link('Finances','finances',{},'small','invoices'))+
      (dueRows.map(({o,centsOpen,unpaid,concerns,projected})=>{
        const vs=visits(o),last=vs.at(-1), delay=last?Math.max(0,Math.round((Date.parse(today())-Date.parse(last.date))/86400000)):null
        const names=(last?.userIds||[]).map(id=>byId('users',id)?.name).filter(Boolean).join(', ')
        return '<div class="cat-line">'+split(h(O.client(o.clientId).name),link(o.number+' · '+remaining(centsOpen),'invoices',{order:o.id},'small','invoices'))+
          sub([names,delay!==null?delay+' j':'',unpaid?'Préparé non réglé '+dollars(unpaid):''].filter(Boolean).join(' · '))+
          sub(concerns.join(' · ')||(projected?'Estimation interne du supplément':centsOpen?'Vérifier et préparer la facture':'Vérifier le règlement'))+'</div>'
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
  function breakdown(o,v) {
    const t=O.totals(o.id,v.id)
    const rows=sourceRows(o,v)
    const sum=g=>rows.filter(l=>!['CDQ-CAL-FLAT','CDQ-CAL-EXTRA'].includes(l.ref) && grouping(refItem(l.ref))===g).reduce((n,l)=>n+milli(l.qty),0)/1000
    const actual={travail:+((t.minutes-t.travel-(t.internal||0))/60).toFixed(3),route:+(t.travel/60).toFixed(3),km:t.km}
    return ['travail','route','km'].map(g=>({group:g,qty:actual[g],taken:sum(g),left:portion(actual[g],sum(g)),
      covered:o.kind==='calibration' || (g!=='travail'&&sum('forfait')>0),unit:g==='km'?'km':'h',label:{travail:'Sur place',route:'Route',km:'Véhicules'}[g]}))
  }
  const canPrepare = o => office() && o?.status==='approved'
  function actualPanel(o,c) {
    const canAdd=canPrepare(o)&&!invoices(o).length
    return box(h('Heures et déplacements')+sub('Comparez les lignes avec les heures réelles hors temps interne. Un trajet compte une fois par véhicule.')+
      visits(o).map(v=>'<div class="cat-line"><strong>'+e(visitTag(v))+'</strong>'+
        breakdown(o,v).map(g=>{
          const detail=split('<b>'+g.label+'</b>',sub(fmt(g.taken)+' / '+fmt(g.qty)+' '+g.unit))
          if (g.covered) return detail+sub(o.kind==='calibration'&&!extras(o).length?'Forfait à saisir sur le bon.':'Forfait enregistré.')
          if (g.left<0) return detail+warn('Quantité supérieure au réel. Le bon doit être revu.')
          if (!canAdd||g.left<=0) return detail
          const candidates=items().filter(i=>grouping(i)===g.group).map(i=>priceFor(i.id,c,v.date)).filter(i=>!restriction(i))
          const key=v.id+'-'+g.group
          return '<details><summary>'+e(g.label+' · '+fmt(g.left)+' '+g.unit+' sans tarif')+'</summary><div class="stack">'+detail+
            select('rate-'+key,'Tarif',choose('','Choisir une référence')+
              candidates.map(i=>choose(i.id,[i.name,i.detail,i.sku,valuation(i)].join(' · '))).join(''))+
            input('qty-'+key,'Quantité à ajouter',fmt(g.left),'inputmode="decimal"')+
            button('Ajouter au calcul','catExtra',{visit:v.id,group:g.group},'small','add')+'</div></details>'
        }).join('')+'</div>').join('')+
      (canAdd?sub('Aucune durée n’est convertie automatiquement en montant. Les ajouts figurent uniquement sur la préparation commerciale.'):''))
  }
  act('catExtra',async el=>{
    const {o,c}=ctx(param())
    const v=O.visit(el.dataset.visit)
    check(canPrepare(o)&&v&&v.orderId===o.id&&!invoices(o).length,'La préparation est verrouillée.')
    const g=breakdown(o,v).find(g=>g.group===el.dataset.group)
    check(g&&!g.covered&&g.left>0,'Ce temps ou trajet est déjà couvert.')
    const key=v.id+'-'+g.group
    const qty=decimal(value('qty-'+key))
    const id=value('rate-'+key)
    check(refItem(id)&&qty<=g.left,'Sélectionnez un tarif et une quantité disponible.')
    const r=priceFor(id,c,v.date)
    check(!restriction(r)&&grouping(r)===g.group&&allowed(r,c),'Tarif incompatible.')
    add('billingLines',{id:uid('extra'),ref:id,orderId:o.id,clientId:o.clientId,visitId:v.id,name:r.name,
      detail:r.detail,ugs:r.sku,qty,unit:r.unit,price:r.price,date:v.date,version:r.version||'',extra:true,...audit()})
    await save('Complément commercial · '+o.number)
    O.redraw()
  })
  act('catDelExtra',async el=>{
    const {o}=ctx(param()),l=byId('billingLines',el.dataset.id)
    check(canPrepare(o)&&l&&!['CDQ-CAL-FLAT','CDQ-CAL-EXTRA'].includes(l.ref)&&l.orderId===o.id&&!invoices(o).length,'La préparation est verrouillée.')
    db().billingLines.splice(db().billingLines.indexOf(l),1)
    await save('Retrait du complément · '+o.number)
    O.redraw()
  })
  function adjustments(o) {
    if (o.kind==='calibration'||!canPrepare(o)||invoices(o).length||!originalRows(o).length) return ''
    const lines=billable(o)
    return box('<details><summary>Ajustements commerciaux</summary><div class="stack">'+
      sub('Chaque ajustement exige un motif. Les heures réelles, le stock, le tarif du catalogue et le rapport signé restent intacts.')+
      originalRows(o).map(l=>{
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
    check(l,'Ligne indisponible.')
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
    const {o}=ctx(param()),reason=value('closing')
    check(canPrepare(o)&&!invoices(o).length&&!billable(o).some(l=>l.qty>0)&&reason,'Vérifiez les lignes et indiquez le motif de fermeture.')
    if(!await confirmAsk('Fermer le bon sans facture ?',reason)) return
    o.status='closed'
    o.noBill={reason,...audit()}
    await save('Fermeture sans facturation · '+o.number)
    O.redraw()
  })
  function prepare(o,r) {
    const rows=r.rows.filter(l=>l.left>0)
    if(o.noBill)return box(sub('Fermé sans facture · '+o.noBill.reason))
    if(r.centsOpen===null&&(rows.length||invoices(o).length))return box(warn('Vérifie le décompte et les préparations avant de reprendre ce bon.'))
    const now=canPrepare(o)&&!r.projected
    if (!rows.length) return box(empty(invoices(o).length?'Toutes les quantités ont été préparées.':'Aucune ligne à préparer.')+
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
        input('approval','Référence du contrôle ou de l’autorisation','','maxlength="150"')+
        note('terms','Je confirme les tarifs en CAD à la date de chaque visite, les unités, les frais de transport et les lignes non facturées.')+
        note('partial','Le client a autorisé une préparation partielle si un solde demeure.')+
        button('Enregistrer la préparation','catInvoice',{},'','invoices'):
        r.projected?sub('Estimation interne du supplément. Aucune ligne ajoutée au bon ni aux préparations.'):
        warn('Le bureau doit approuver le bon avant de préparer la facture.')))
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
  function viewInvoice(i) {
    const remain=i.cents-i.received
    return box(split(h(i.number),badge(!remain?(i.cents?'Soldée':'Gratuité'):'Solde '+due(remain),!remain?'good':'accent'))+
      sub(fmtDate(i.date)+' · '+i.approval+(i.partial?' · Tranche partielle':''))+
      i.lines.map(l=>split(sub(l.name+' · '+fmt(l.qty)+' '+l.unit),'<b>'+e(due(l.amount))+'</b>')).join('')+
      split('<b>Total avant taxes</b>','<strong class="amount">'+e(due(i.cents))+'</strong>')+
      button('Exporter la préparation CSV','catCsv',{id:i.id},'small','download')+
      i.payments.map(p=>split(sub(fmtDate(p.date)+' · '+p.reference),badge(due(p.amount),'good'))).join('')+
      (remain>0?'<details><summary>Consigner un règlement d’essai</summary><div class="stack">'+
        sub('Suivi interne uniquement. Aucun transfert de fonds.')+input('payment-'+i.id,'Montant en CAD',fmt(remain/100),'inputmode="decimal"')+
        input('reference-'+i.id,'Référence unique du règlement','','maxlength="100"')+
        button('Consigner le règlement','catPayment',{id:i.id},'small','save')+'</div></details>':''))
  }
  function preparationStatus(o){
    if(o.noBill)return badge('Sans facture')
    if(!['approved','review','closed'].includes(o.status))return badge('À vérifier')
    const r=review(o)
    if(r.centsOpen===null||r.concerns.length)return badge('À vérifier')
    if(r.centsOpen>0)return badge((r.prepared?'Reste à préparer ':'À préparer ')+dollars(r.centsOpen),canPrepare(o)?'good':'')
    if(r.unpaid)return badge('Préparé non réglé '+dollars(r.unpaid),'accent')
    return badge(o.status==='closed'?'Soldé':'À vérifier')
  }
  route('invoices','Facturation','invoices',p=>{
    if (!office()) return blocked()
    if (!p.order) {
      const os=orders().slice().sort((a,b)=>Number(canPrepare(b))-Number(canPrepare(a)))
      return wrap(box(h('Préparations internes')+sub('Les bons approuvés sont proposés en premier. Montants avant taxes, sans envoi.')+
        (os.map(o=>split(link(o.number+' · '+O.client(o.clientId).name,'invoices',{order:o.id},'small','invoices'),
        preparationStatus(o))).join('')||
          empty('Aucun bon.'))))
    }
    const {o,c}=ctx(p)
    if(!o) return blocked()
    const list=invoices(o),r=review(o)
    return wrap(split(h(o.number+' · '+c.name),visitLink(o))+
      row(link('Lignes du bon','lines',{order:o.id},'small','list')+link('Rapport','report',{order:o.id},'small','report')+
        link('Soumissions','quotes',{order:o.id},'small','opportunities'))+
      grid('<div class="stack">'+reviewBox(o,r)+actualPanel(o,c)+adjustments(o)+list.map(viewInvoice).join('')+'</div>'+prepare(o,r)))
  })
  act('catInvoice',async()=>{
    const {o,c}=ctx(param())
    check(canPrepare(o),'Le dossier doit être approuvé.')
    const {rows,projected,concerns}=review(o)
    check(!projected&&!concerns.length,'Termine la vérification du bon et de sa commande avant la préparation.')
    check(rows.every(l=>combo(o,l)&&l.left>=0),'Un prix, une unité, une date ou une entente est à corriger.')
    const allVisits=visits(o), details=O.totals(o.id)
    check(allVisits.length && !details.missing && !details.estimates && allVisits.every(v=>O.signed(o.id,v.id)
      && breakdown(o,v).every(g=>g.left>=0)),'Vérifiez les heures, les signatures, les retours estimés et les frais dépassant les trajets réels.')
    const selected=totalSelected(rows.filter(r=>r.left>0))
    check(selected.length,'Sélectionnez au moins une quantité.')
    const partial=rows.some(l=>milli(l.left)>milli(selected.find(x=>x.id===l.id)?.qty||0))
    const approval=value('approval')
    check(approval&&field('terms').checked&&(!partial||field('partial').checked),
      'Vérifiez les tarifs et précisez la référence du contrôle. Une préparation partielle exige une autorisation.')
    const sum=selected.reduce((n,l)=>n+l.amount,0)
    check(Number.isSafeInteger(sum),'Montant hors limites.')
    const id=uid('inv')
    const n=invoices(o).length+1
    if (!await confirmAsk('Enregistrer '+due(sum)+' avant taxes ?',partial?'Le solde restera ouvert. Les compléments seront verrouillés.':'Le bon sera fermé. Aucune facture ne sera envoyée.')) return
    check(canPrepare(o) && invoices(o).length===n-1,'La préparation a changé.')
    add('invoices',{id,number:'PR-'+o.number+'-'+n,orderId:o.id,clientId:c.id,client:c.name,site:c.site,date:today(),
      lines:selected,total:sum/100,cents:sum,received:0,paid:0,payments:[],approval,partial,...audit()})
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
  const planned = (v,d) => {
    const [start,end] = span(v);
    return Math.min(end,O.localMinute(shift(d,1),'00:00')) - Math.max(start,O.localMinute(d,'00:00'));
  };
  const person = id => getName(db().users,id);
  const vehicle = id => getName(db().vehicles,id);
  const conflicts = batch => {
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
        messages.push(join([clashes.join(', '), source, short(v.date), range(v)]));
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
      '<input name="' + name + '" type="' + type + '" value="' + esc(value || '') + '" maxlength="180" ' + extra + '>';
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
  function calendar(p, days, visits) {
    const techs = planningUsers().filter(u => (!p.user || u.id === p.user) && (active(u) || visits.some(v => v.userIds.includes(u.id))));
    const rows = techs.map(u => {
      let total = 0;
      const cells = days.map(d => {
        const events = visits.filter(v => onDay(v,d) && v.userIds.includes(u.id));
        total += events.reduce((n, v) => n + planned(v,d), 0);
        const content = flatten(events.map(v => calendarCell(v,d,u.id)));
        return '<td' + attr('drop',d) + attr('tech',u.id) + '>' + (content || (!active(u) ? '—' :
          '<button type="button" class="pl-slot" data-act="plSlot" aria-label="' + esc('Planifier pour ' + u.name + ', ' + short(d)) + '">+</button>')) + '</td>';
      });
      return '<tr><th scope="row">' + esc(u.name) + '<small>' + duration(total) + '</small></th>' + flatten(cells) + '</tr>';
    });
    return '<div class="pl-scroller" tabindex="0"><table class="pl-grid" aria-label="Répartition des rendez-vous"><thead><tr><th>Équipe</th>' +
      flatten(days.map(d => '<th scope="col"' + (d === today() ? ' class="pl-today"' : '') + '>' + weekday(d) + ' ' + dayNum(d) + '</th>')) +
      '</tr></thead><tbody>' + flatten(rows) + '</tbody></table></div>' +
      empty('Heures prévues par personne. Sélectionne une visite ou glisse-la vers un autre créneau pour vérifier le changement avant de le confirmer.');
  }
  function agenda(date, visits) {
    const list = visits.filter(v => onDay(v,date));
    return '<div class="pl-split"><h2>' + weekday(date) + '. ' + short(date,{month:'long'}) + '</h2>' +
      tag(list.length + ' visite' + (list.length > 1 ? 's' : '')) + '</div>' +
      (flatten(list.map(v => {
        const o = order(v.orderId);
        return '<article class="pl-day"><div class="pl-split"><b class="pl-time">' + esc(plText(v,date)) + '</b>' +
          tag(num(o,v)) + '</div><strong class="pl-title">' + esc(join([nameOf(o),o.title])) + '</strong>' +
          soft(join([o.number, teamNames(v), v.vehicleIds.map(vehicle).join(', ')])) + (v.note ? soft(v.note) : '') +
          group(buttonLink(o,v) + (movable(o,v) ? link('Déplacer','appointment',{order:o.id, visit:v.id},'','move') : '')) + '</article>';
      })) || empty('Aucun rendez-vous pour cette journée et ces filtres.'));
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
    const isOffice = office(), date = dateOf(p), view = isOffice && ['day','work','week'].includes(p.view) ? p.view :
      (isOffice && !matchMedia('(max-width:850px)').matches ? 'work' : 'day');
    const params = {date,view,order:p.order || '',user:isOffice ? (byId(db().users,p.user)?.id || '') : who().id};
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
    after(() => planEvents(params));
    return '<div id="plPlan" class="pl">' + (O.settings?.notice() || '') + '<div class="pl-split">' +
      group(link('Aujourd’hui','plan',{...params,date:today()},'small','deadline') +
        (isOffice ? flatten([['day','Jour'],['work','5 jours'],['week','Semaine']].map(([id,label]) =>
          link(label,'plan',{...params,view:id},view === id ? 'small primary':'small'))) : '')) +
      (params.order && order(params.order).status === 'open' ?
        link('Ajouter une visite','appointment',{order:params.order,date},'','add') :
        link('Nouveau bon','newOrder',{date},'','add')+(isOffice?link('Livraison','newOrder',{date,delivery:'1'},'','folder'):'')) + '</div>' +
      '<div class="pl-week">' + jump(shift(date,-step),'Période précédente','prev') + '<b>' + title + '</b>' +
      jump(shift(date,step),'Période suivante','next') + '</div>' +
      '<div class="pl-filters">' + select('order','Bon',[['','Tous les bons'],...visibleOrders.map(o => [o.id,join([o.number,nameOf(o)])])],params.order) +
      (isOffice ? select('user','Technicien',[['','Toute l’équipe'],...planningUsers().map(u => [u.id,u.name])],params.user) : '') +
      input('date',view === 'work' ? 'Premier jour' : 'Date',date,'date') + '</div>' +
      (view === 'day' ? '<div class="pl-dates">' + flatten(days.map(d => {
        const n = visits.filter(v => onDay(v,d)).length;
        return '<button type="button" class="pl-date" data-act="plDate"' + attr('date',d) + ' aria-pressed="' + (d === date) +
          '" aria-label="' + short(d) + ', ' + n + ' visites"' + (d === today() ? ' aria-current="date"' : '') + '>' +
          weekday(d) + '<strong>' + dayNum(d) + '</strong><span class="pl-dots">' + '<i></i>'.repeat(Math.min(n,3)) + '</span></button>';
      })) + '</div>' + card(agenda(date,visits)) : calendar(params,days,visits)) +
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
      fieldset('vehicle','Véhicules',db().vehicles,selected) +
      (suggest ? '<div class="pl-tools"><span class="pl-soft" id="plVehicleHint" role="status"></span>' +
        '<button type="button" class="btn small" id="plSuggestVehicles" hidden>Reprendre les véhicules habituels</button></div>' : '') +
      input('note','Consignes de la visite',v?.note || sheet?.next || '','textarea') +
      '<div id="plAvailability" aria-live="polite"></div></div>';
  }
  function readSchedule(form) {
    const data = new FormData(form);
    const start = data.get('start'), end = data.get('end');
    const dates = data.getAll('date');
    const userIds = office() ? unique(data.getAll('user')) : [who().id];
    const vehicleIds = unique(data.getAll('vehicle'));
    const bad = (list,ids) => ids.some(id => !list.some(item => item.id === id && active(item)));
    if (!dates.length || !dates.every(validDate) || !timeRE.test(start) || !timeRE.test(end) || start === end)
      return {error:'Choisis une date et deux heures différentes.'};
    if (unique(dates).length !== dates.length) return {error:'Une date est sélectionnée deux fois.'};
    if (!userIds.length || bad(db().users,userIds)) return {error:'Sélectionne au moins un technicien actif.'};
    if (bad(db().vehicles,vehicleIds)) return {error:'Un véhicule n’est plus disponible.'};
    const batch = dates.sort().map(date => ({
      id:form.dataset.visit || '',date,start,end,userIds:[...userIds],vehicleIds:[...vehicleIds],note:data.get('note').trim()
    }));
    let issues;
    try {
      batch.forEach(span);
      issues = conflicts(batch);
    } catch (e) {
      return {error:e.message};
    }
    if (issues.length) return {error:'Conflit d’horaire. ' + issues.join(' • ')};
    return {batch};
  }
  function reviewSchedule(form) {
    const area = form.querySelector('#plSchedule');
    if (!area) return;
    const {error,batch} = readSchedule(form);
    const preview = form.querySelector('#plAvailability');
    preview.className = error ? 'pl-error' : 'pl-info';
    preview.textContent = error || join([batch.length + (batch.length > 1 ? ' visites' : ' visite'), 'Aucun conflit prévu']);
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
    batch[0].vehicleIds.map(vehicle).join(', ')]);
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
    const {error,batch} = readSchedule(form);
    if (error) return issue(form,error);
    if (v && batch.length !== 1) return;
    const previous = sheet && visit(sheet.visitId);
    if (previous && batch[0].date+batch[0].start <= previous.date+previous.start)
      return issue(form,'La suite doit commencer après la visite initiale.');
    if (v && (db().daySheets || []).some(s => {
      const initial = s.followVisitId === v.id && visit(s.visitId);
      return initial && batch[0].date+batch[0].start <= initial.date+initial.start;
    })) return issue(form,'La suite doit commencer après la visite initiale.');
    if (!await confirmAsk((v ? 'Modifier ' + num(o,v) : 'Planifier ' + first(batch)) + ' sur ' + o.number + ' ?',summarize(batch))) return;
    if (!stillCurrent(form) || (v && (visit(p.visit) !== v || !movable(o,v))))
      return toast('L’horaire a changé. Rouvre la visite.','error');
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
    // Ne jamais transformer un poste ou un code de commande en chiffres du numéro.
    const digits = phone.replace(/\s*(?:poste|ext\.?|x|#)\s*\d+$/i,'').replace(/[\s().-]/g,'');
    const number = /^\+?\d{7,15}$/.test(digits) ? digits : '';
    const details = compact ? '' : join([address,c.contact,!number && phone]);
    if (!details && !address && !number) return '';
    return '<div class="pl-contact">' + (details ? '<div>' + esc(details) + '</div>' : '') +
      (address ? '<a data-gps class="btn small" rel="noopener noreferrer external" target="_blank" href="' +
        esc('https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(address)) + '">' +
        O.icon('gps') + 'Itinéraire GPS</a>' : '') +
      (number ? '<a data-phone class="btn small" href="tel:' + number + '">' + O.icon('users') +
        'Appeler ' + esc(phone) + '</a>' : '') + '</div>';
  };
  const validSource = source => source?.kind === 'calibration' && source.status==='open' && canSee(source.id);
  const verifiedSites = new WeakMap();
  const sitePending = 'Attends la confirmation du client ou réessaie en ligne.';
  O.serviceParams = (id='') => {
    const clientId = id || O.serviceDirectory?.()?.selected || '';
    const matches = clientId ? db().orders.filter(o => o.clientId === clientId && validSource(o))
      .flatMap(o => assigned(o).filter(v => v.date === today() && (office() || v.userIds.includes(who().id)))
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
    const {error,batch} = old || (office() && data.has('skip')) ? {batch:[]} : readSchedule(form);
    if (error) return issue(form,error);
    const number = old?.number || nextNumber();
    if (!await confirmAsk((old ? 'Modifier ' : 'Créer ') + number + ' ?',join([clientName(company),company.address,O.mandate(fields),fields.title,
      fields.sourceOrderId && 'Étalonnage associé · '+order(fields.sourceOrderId).number,
      batch.length ? summarize(batch) : !old && 'À planifier']))) return;
    if (!stillCurrent(form)) return toast('Les données ont changé. Rouvre le formulaire.','error');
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

  const siteLabels={site:'Établissement',address:'Adresse pour le GPS',contact:'Personne à joindre',phone:'Téléphone',email:'Courriel',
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
    const info=O.siteInstructions(c)||{};
    const details=['access','safety','hours','dock','ppe','sectors'].map(k=>detail(siteLabels[k],info[k])).join('')+
      detail('Commande (PO)',info.poRequired===true?'Obligatoire':info.poRequired===false?'Facultative':'À confirmer');
    return card('<h3>Consignes de l’établissement</h3><div class="pl-three">'+details+'</div>'+
      (office()?'<details><summary>Modifier la fiche interne</summary><div id="plSite" class="stack">'+
        Object.entries(siteLabels).map(([k,label])=>input(k,label,info[k]||'',k==='email'?'email':k==='phone'?'tel':'textarea',
          'placeholder="'+esc(client(c.id)?.[k]||'')+'"')).join('')+
        select('poRequired','Commande (PO)',[['','À confirmer'],['yes','Obligatoire'],['no','Facultative']],
          info.poRequired===true?'yes':info.poRequired===false?'no':'')+
        button('Enregistrer la fiche interne','plSiteSave',{client:c.id},'','save')+'</div></details>':''));
  }
  act('plSiteSave',async el=>{
    const id=el.dataset.client, c=client(id),form=document.getElementById('plSite');
    if(!office()||!c||!el.isConnected||!form||O.current().params.client!==id)return;
    const info={id};
    for(const key of Object.keys(siteLabels)){
      const field=form.querySelector('[name="'+key+'"]');
      if(!field.reportValidity())return;
      const val=field.value.trim();
      if(val)info[key]=val;
    }
    const po=form.querySelector('[name=poRequired]').value;
    if(po)info.poRequired=po==='yes';
    const rows=db().siteInstructions||=([]);
    const i=rows.findIndex(x=>x.id===id);
    if(i<0)rows.push(info);else rows[i]=info;
    await save('Fiche interne · '+c.name);
    O.redraw();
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
    const text = O.effectiveContact(client(el.dataset.client))?.address;
    if (!text) return toast('L’adresse est absente.','error');
    try {
      await navigator.clipboard.writeText(text);
      toast('Adresse copiée. Colle-la dans ton GPS.');
    } catch {
      const target = document.querySelector('#plAddressCopy');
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
      const contactInfo = '<div class="pl-three">' + detail('Site',c.site) + detail('Adresse',c.address) +
        detail('Contact',c.contact) + detail('Téléphone',c.phone) + detail('Courriel',c.email) +
        (office() ? detail('Entente ALCOA',c.account) : '') + '</div>' +
        O.visitContact(c,true) +
        (c.address ? group(button('Copier l’adresse pour le GPS','plAddress',{client:c.id},'small','copy')) +
          '<textarea id="plAddressCopy" aria-label="Adresse pour le GPS" hidden readonly>' + esc(c.address) + '</textarea>' : '') +
        (c.notes ? tip(c.notes) : '');
      return wrap('<div class="pl-split"><h2>' + esc(c.name) + '</h2>' +
        group(
        button('Dossier d’étalonnage','plOpenCalibration',{client:c.id},'small','etal')+
        button('Page client','plOpenCalibration',{client:c.id,portal:'yes'},'small','portal')+
        link('Demander une soumission','quotes',{client:c.id,equipment:'new'},'small','price')+
        (office() ? link('Nouvelle opportunité','opportunities',{new:'1',client:c.id},'small','opportunities') : '') +
        link('Nouveau bon','newOrder',{client:c.id},'','add') +
        link('Appel de service','newOrder',O.serviceParams(c.id),'','add')) + '</div>' +
        (contactInfo.replace(/<[^>]+>/g,'').trim() ? card(contactInfo) : '') +
        siteCard(c)+serviceHistory(c,orders)+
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
        r.delivered.map((q,i)=>q+' × '+m.items[i].name).join(', '),r.reason,r.proof?'Photo au dossier':''].filter(Boolean).join(' · '))+'</small>').join('')+
      (can&&due.some(Boolean)?'<div class="stack" data-remise>'+m.items.map((line,i)=>!due[i]?'':'<fieldset><legend>'+esc(line.name)+' · '+due[i]+' à remettre</legend>'+
        '<div class="grid2">'+[['loaded','Chargées'],['delivered','Livrées']].map(([kind,label])=>
          '<label class="field">'+label+'<input type="number" min="0" max="'+due[i]+'" step="1" name="'+kind+i+'" required inputmode="numeric"></label>').join('')+'</div></fieldset>').join('')+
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
    const summary=m.items.map((p,i)=>delivered[i]+' × '+p.name+' · reste '+left[i]).join(', ')
    if(!await confirmAsk('Confirmer cette remise ?',contact(o).name+' · '+summary))return
    if(!el.isConnected||who().id!==actor||visit(v.id)!==v||!allowed(o,v)||v.delivery!==m)return warn('La visite a changé.')
    m.receipts.push({id:O.uid('remise'),by:actor,at:new Date().toISOString(),recipient,reason,proof,loaded,delivered})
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
    const [x,y] = bounds(a), [u,v] = bounds(b);
    return x<v && y>u;
  }
  const forScope = (orderId,visitId) => x => x.orderId === orderId && (!visitId || x.visitId === visitId);
  O.totals = (orderId,visitId) => {
    const inScope = forScope(orderId,visitId);
    const out = {minutes:0,travel:0,internal:0,km:0,missing:0,estimates:0,estimatedKm:0,estimatedMinutes:0};
    for (const h of db().hours.filter(inScope)) {
      out.minutes += h.minutes;
      if (h.kind==='out' || h.kind==='back') out.travel += h.minutes;
      if (h.kind==='internal') out.internal += h.minutes;
    }
    for (const t of db().trips.filter(inScope)) {
      if (t.estimate) {
        out.estimatedMinutes += t.minutes * t.userIds.length;
        out.estimatedKm += t.km;
        out.estimates++;
      } else out.km += t.km;
    }
    for (const v of db().visits.filter(v=>v.orderId===orderId && (!visitId || v.id===visitId))) {
      out.missing += v.userIds.filter(u=>!O.visitDone(v.id,u)).length;
    }
    out.km = Math.round(out.km * 100) / 100;
    out.estimatedKm = Math.round(out.estimatedKm * 100) / 100;
    return out;
  };
  function weekRows(user,day) {
    const start = monday(day);
    const before = shift(start,-1), after = shift(start,7);
    const rows = db().hours.filter(r=>r.userId===user && r.date>=before && r.date<after);
    return Array.from({length:7}, (_,i)=>{
      const date = shift(start,i);
      const from = instant(date,'00:00'), to = instant(shift(date,1),'00:00');
      const entries = rows.map(r=>({...r,paid:duration(r,from,to)})).filter(r=>r.paid);
      return {date,entries,minutes:entries.reduce((n,r)=>n+r.paid,0)};
    });
  }
  O.weekMinutes = (u,d) => weekRows(u,d).reduce((n,r)=>n+r.minutes,0);
  function context(p) {
    const o = O.order(p.order), v = O.visit(p.visit);
    if (!o || !v || o.id!==v.orderId || !O.canSee(o.id) || (!office() && !v.userIds.includes(who().id))) return null;
    const ids = {order:o.id,visit:v.id};
    return {o,v,ids,open:o.status==='open',signed:!!O.signed?.(o.id,v.id)};
  }
  const allowed = (c,u) => c.v.userIds.includes(u) && (office() || u===who().id);
  const atVisit = (c,r) => r.visitId===c.v.id && r.orderId===c.o.id;
  const canTrip = (c,t) => c.open && (!c.signed || t.estimate) && (office() || t.userIds.includes(who().id));
  function canEdit(c,r,trip) {
    if (!c?.open) return false;
    return trip ? canTrip(c,r) : !c.signed && !r.tripId && allowed(c,r.userId);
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
      notify('Heures modifiées pour ' + name(a.userId) + ' · semaine du ' + fmtDate(a.week), 'approvals', params, []);
      notify('Semaine du ' + fmtDate(a.week) + ' à soumettre de nouveau', 'hours', params,[a.userId]);
    }
  }
  function applyEntry(c,old,entry,trip) {
    check(c?.open,'Le bon est en lecture seule.');
    check(!old || (atVisit(c,old) && canEdit(c,old,trip)), 'Cette ligne est verrouillée.');
    check(entry || old, 'Cette ligne n’existe plus.');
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
        for (const t of db().trips) {
          if (old?.id===t.id) continue;
          const sameRide = (t.vehicleId && t.vehicleId===entry.vehicleId) || t.userIds.some(u=>entry.userIds.includes(u));
          if (!sameRide) continue;
          check(!(atVisit(c,t) && (entry.estimate || t.estimate) && t.kind==='back' && entry.kind==='back'), 'Un retour existe déjà. Ouvrez sa fiche pour le confirmer.');
          check(!overlap(t,entry), 'Un trajet existe déjà à cette heure pour le véhicule ou un occupant.');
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
        check(!c.signed && allowed(c,entry.userId) && ['work','internal'].includes(entry.kind), 'Cette feuille est verrouillée.');
        next.push(entry);
      }
      for (const h of next) {
        const clash = db().hours.some(r=>!changed.includes(r) && r.userId===h.userId && overlap(h,r));
        check(!clash, 'Une plage se chevauche pour ' + name(h.userId) + '. Consultez les heures de cette journée.');
      }
    }
    check(entry || !(c.signed && old?.estimate), 'Confirmez ce retour estimé avant de terminer le bon.');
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
      kpis(['Équipe',fmt(t.minutes)],['Dont route',fmt(t.travel)],['Véhicules',kmText(t.km)])+
      (!c.open ? note('Bon transmis. Les saisies sont en lecture seule.') : c.signed ? note('Rapport conservé. Seuls les retours réels peuvent être ajoutés en complément.','accent') : '')+
      (t.estimates ? note('Retour à confirmer en plus du cumul · '+fmt(t.estimatedMinutes)+' et '+kmText(t.estimatedKm),'warn') : ''));
  };
  const tabs = (c, screen) => `<nav class="hr-tabs" aria-label="Visite">`+[
    ['time','Heures','time'],['trips','Trajets','move'],['dayEnd','Fin de journée','save']
  ].map(([key,label,ic])=>link(label,key,c.ids,key===screen?'primary':'',ic)).join('')+'</nav>';
  const getValue = (el,k) => el.closest('[data-hr]').querySelector(`[name="${k}"]`)?.value.trim()||'';
  const original = (c,trip,id) => db()[trip?'trips':'hours'].find(r=>atVisit(c,r) && r.id===id);
  function entryForm(c,trip,r) {
    const mode = trip?'trips':'time';
    const opts = {...c.ids,mode,id:r?.id||''};
    const users = trip ? c.v.userIds : c.v.userIds.filter(id=>allowed(c,id));
    if (!users.length) return card(note('Affectez une équipe à cette visite pour commencer.') + link('Modifier la visite','appointment',c.ids,'','team'));
    const currentUser = users.includes(who().id) ? who().id : users[0];
    const nextDay = shift(c.v.date,1);
    const title = r ? r.estimate ? 'Confirmer le retour' : trip ? 'Modifier le trajet' : 'Modifier la plage' : trip ? 'Nouveau trajet' : 'Nouvelle plage';
    const kind = trip ? (c.signed||db().trips.some(t=>atVisit(c,t)&&t.kind==='out')?'back':'out') : 'work';
    const allowedKinds = trip ? (c.signed ? ['back'] : ['out','back']) : ['work','internal'];
    const user = !trip ? options('user','Technicien',users.map(id=>[id,name(id)]),r?.userId||currentUser) : '';
    const days = options('date','Jour du départ ou du début',[[c.v.date,fmtDate(c.v.date)],[nextDay,fmtDate(nextDay)]],r?.date||c.v.date);
    const type = options('kind','Activité',allowedKinds.map(id=>[id,kinds[id]]),r?.kind||kind);
    const vehicle = trip ? options('vehicle','Véhicule',[...c.v.vehicleIds.map(id=>[id,vehicleName(id)]),['','Sans véhicule facturé']],r?.vehicleId??c.v.vehicleIds[0]??'') : '';
    const people = trip ? `<fieldset class="hr-people"><legend>Occupants à confirmer</legend>`+users.map(id=>
      `<label><input type="checkbox" name="occupant" value="${esc(id)}" ${(r?r.userIds.includes(id):id===currentUser)?'checked':''}>${esc(name(id))}</label>`).join('')+'</fieldset>' : '';
    const km = trip ? input('km','Distance de ce trajet (km)','text',String(r?.km??(!c.v.vehicleIds.length?0:'')),'inputmode="decimal" maxlength="8" placeholder="0"') : '';
    const estimate = trip && !c.signed && (!r || r.estimate) ?
      options('estimate','Confirmation',[['no','Trajet réel'],['yes','Retour estimé · exclu des heures']],'no') : '';
    const pause = !trip ? `<details ${r?.pauseStart?'open':''}><summary>Déduire une pause</summary>`+
      twin(input('pauseStart','Début de pause','time',r?.pauseStart),input('pauseEnd','Fin de pause','time',r?.pauseEnd))+note('Pour deux pauses, enregistrez les périodes travaillées séparément.')+'</details>'+
      input('note','Tâche ou précision','text',r?.note,'maxlength="240" placeholder="Facultatif"') : '';
    return `<section class="card stack hr-fields" data-hr>`+
      `<h2>${title}</h2>` + user+type+days+
      twin(input('start','Début','time',r?.start),input('end','Fin','time',r?.end))+
      note('Une fin plus tôt que le début indique le lendemain.')+
      pause+vehicle+km+people+estimate+
      (trip?note('Chaque occupant reçoit son temps de route. Les kilomètres ne comptent qu’une fois.'):note('Enregistrez la route dans Trajets. Une présence planifiée ne crée aucune heure.'))+
      button(r?.estimate?'Enregistrer le retour':trip?'Enregistrer le trajet':'Enregistrer les heures','hrSave',opts,'','save')+
      (r ? row(link('Annuler',mode,c.ids,'','cancel')+(c.signed?'':button('Supprimer','hrRemove',opts,'danger','delete'))) : '')+'</section>';
  }
  function entryList(c,trip) {
    const mode = trip?'trips':'time';
    const rows = db()[trip?'trips':'hours'].filter(r=>atVisit(c,r)).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
    const body = rows.map(r=>{
      const label = trip ? vehicleName(r.vehicleId) : name(r.userId);
      const details = trip ? r.userIds.map(name).join(', ') + ' · ' + kmText(r.km) : r.note;
      const action = canEdit(c,r,trip) ? link(r.estimate?'Confirmer':'Modifier',mode,{...c.ids,edit:r.id},'small','rename') :
        (r.tripId ? link('Trajet','trips',c.ids,'small','move') : '');
      const durationText = fmt(r.minutes) + (r.estimate?' prévue':'');
      return `<div class="hr-record">`+split(`<b>${esc(label)}</b>`,`<strong class="${r.estimate?'warn':'accent'}">${durationText}</strong>`)+
        `<div>${kinds[r.kind]} · ${r.date===c.v.date?'':esc(fmtDate(r.date))+' · '}${esc(r.start)} – ${esc(r.end)}${r.end<r.start?' (+1 j)':''}</div>`+
        (r.pauseStart?note(`Pause de ${esc(r.pauseStart)} à ${esc(r.pauseEnd)}`):'')+
        (details?note(esc(details)):'')+action+'</div>';
    }).join('');
    return card(`<h2>${trip?'Trajets du véhicule':'Temps de l’équipe'}</h2>`+(body||note(trip?'Aucun trajet pour cette visite.':'Aucune plage enregistrée.'))+
      link(trip?'Voir les heures':'Voir les trajets',trip?'time':'trips',c.ids,'',trip?'time':'move'));
  }
  function entryPage(p,trip) {
    const c=context(p);
    if (!c) return inactive();
    const r=original(c,trip,p.edit);
    const editable=c.open && (trip||!c.signed);
    const left = editable && (!p.edit || (r && canEdit(c,r,trip))) ? entryForm(c,trip,r) :
      card((p.edit ? note('Cette ligne ne peut plus être modifiée.') : '')+link('Consulter les travaux','work',c.ids,'','note')+
        (c.open && c.signed?link('Confirmer un retour','trips',c.ids,'','move'):'')+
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
      check(/^\d{1,4}(?:[.,]\d{1,2})?$/.test(val('km')),'Entrez la distance en kilomètres ou 0.');
      const userIds = Array.from(el.closest('[data-hr]').querySelectorAll('input[name="occupant"]:checked'),n=>n.value);
      return {...r,vehicleId:val('vehicle'),userIds,km:Number(val('km').replace(',','.')),estimate:val('estimate')==='yes'};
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
    applyEntry(c,old,entry,trip);
    await save(c.o.number+' · '+(trip?'Trajet':'Plage de temps')+(remove?' supprimé(e)':old?' modifié(e)':' enregistré(e)'));
    go(trip?'trips':'time',c.ids);
    toast(remove?'Suppression enregistrée.':trip?'Trajet enregistré.':'Heures enregistrées.');
  }
  act('hrSave',el=>persistEntry(el,false));
  act('hrRemove',el=>persistEntry(el,true));


  const forPerson = (c,id) => db().hours.filter(r=>atVisit(c,r)&&r.userId===id).reduce((m,r)=>m+r.minutes,0);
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
    const pending = db().trips.some(t=>atVisit(c,t)&&t.estimate&&t.userIds.includes(user));
    const follow = sheet.followVisitId?note('La visite suivante est déjà planifiée.') :
      `<details ${sheet.next?'open':''}><summary>Prévoir une autre visite</summary><div class="stack">`+
      input('next','Suite à donner','text',sheet.next,'maxlength="280"')+
      input('nextdate','Date souhaitée si connue','date',sheet.nextDate)+
      input('reason','Motif si la date est inconnue','text',sheet.reason,'maxlength="200"')+
      options('owner','Responsable du suivi',[['','Bureau'],...db().users.filter(u=>canFollow(c.o,u)).map(u=>[u.id,u.name])],sheet.owner||'')+
      input('reminder','Date de relance','date',sheet.reminder)+'</div></details>';
    const action = pending ? note('Un retour doit être confirmé avant de terminer la journée.','warn')+link('Confirmer le retour','trips',c.ids,'','move') :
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

  function entryDay(day) {
    const entries = day.entries.map(r=>{
      const o=O.order(r.orderId);
      const label = (o?.number||'Bon archivé')+' · '+kinds[r.kind];
      const desc = `${esc(r.start)} – ${esc(r.end)}${r.end<r.start?' (+1 j)':''}`;
      const dest = r.tripId?'trips':'time';
      const canOpen = context({order:r.orderId,visit:r.visitId});
      return `<div class="hr-record">${split(`<div><b>${esc(label)}</b>${note(desc+' · '+fmt(r.paid))}</div>`,
        canOpen?link('Ouvrir',dest,{order:r.orderId,visit:r.visitId},'small',r.tripId?'move':'time'):'')}</div>`;
    }).join('');
    const date=esc(fmtDate(day.date));
    if (!entries) return `<div class="hr-day muted">${date}<span>—</span></div>`;
    return `<details><summary>${date}<b class="accent">${fmt(day.minutes)}</b></summary>${entries}</details>`;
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
      note('Les modifications après envoi nécessitent une nouvelle approbation du bureau.')+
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
      row([[-7,'Précédente'],[0,'Cette semaine'],[7,'Suivante']].map(([n,label])=>
        link(label,'hours',{user,date:n?shift(week,n):today()},'small')).join(''))+
      kpis(['Semaine',fmt(total)],['Normales',fmt(Math.min(total,2400))],['Au-delà de 40 h',fmt(Math.max(0,total-2400))]) + weeklyAlert);
    const pending = db().visits.filter(v=>v.userIds.includes(user) && v.date>=week && v.date<shift(week,7) && !O.visitDone(v.id,user) && O.order(v.orderId)?.status==='open');
    const reminders = pending.length ? card('<h2>Feuilles à confirmer</h2>'+pending.map(v=>
      link(O.order(v.orderId).number+' · '+fmtDate(v.date),'time',{order:v.orderId,visit:v.id},'','time')).join('')) : '';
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
    return stack(header+cols(card('<h2>Heures par jour</h2><div class="hr-week">'+days.map(entryDay).join('')+'</div>'+note('Une plage de nuit est répartie à minuit. Les pauses sont déduites.'))+reminders,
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
    const rows=weekRows(user,week).flatMap(d=>d.entries.map(r=>({id:r.id,date:d.date,start:r.start,end:r.end,paid:r.paid,orderId:r.orderId,visitId:r.visitId})));
    const a={id:uid('week'),week,userId:user,minutes,bank,pay:extra-bank,status:'pending',submittedBy:who().id,submittedAt:new Date().toISOString(),rows};
    db().hourApprovals=records().concat(a);
    notify(name(user)+' · '+fmt(minutes)+' à approuver', 'hours',{user,date:week},[]);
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
  route('approvals','Approbations','office',()=>{
    if (!office()) return card('Accès réservé au bureau.'+link('Mes heures','hours',{},'','time'));
    const pending=records().filter(a=>a.status==='pending');
    const item = a=>card(details(a)+link('Examiner la semaine','hours',{user:a.userId,date:a.week},'small','time'));
    const done=records().filter(a=>a.status!=='pending').reverse();
    return cols(`<h2>Demandes à traiter · ${pending.length}</h2>`+(pending.map(item).join('')||card('Aucune demande en attente.'))+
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
    if (!current) return true;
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
    if (form.isConnected) { delete form.dataset.dirty; O.redraw(); }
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
    const changed = () => {
      form.dataset.dirty = '1';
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
        v.work = fields;
        db().attachments = db().attachments.filter(f => f.orderId !== oid || f.visitId !== vid).concat(pending);
        await save('Travaux et documents · ' + o.number);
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
      const docs = files(o.id,v.id).filter(f => f.include && f.type==='image/jpeg').map(f => ({id:f.id,name:f.name}));
      return {
        id:v.id,date:v.date,start:v.start,end:v.end, equipment:w.equipment || '',po:w.po || '',
        problem:w.problem || '',summary:O.workSummary(v.id) || '',follow:w.follow || '',time,trips,items,docs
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
      (d.docs.length ? bodyLine('Documents associés',d.docs.map(f => f.name).join(', ')):'') +
      '<div class="rep-totals">Visite · ' + totalText(totals([d])) + '</div>';
  }
  function signBlock(title, name, png, at) {
    const valid = typeof png === 'string' && /^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/.test(png);
    return '<div class="rep-sig"><div class="rep-sig-title">' + title + '</div><div class="rep-sig-body">' + txt(name) +
      (valid?'<img alt="Signature" src="' + esc(png) + '"><div class="rep-stamp">' + txt(dateTime(at)) + '</div>':'') +
      '</div></div>';
  }
  function documentHtml(s,r) {
    const t = totals(s.days);
    return '<article class="rep-doc"><div class="rep-brand"><img src="./cdq-one/assets/logo.png" alt="Balance CDQ"><div>' +
      '<strong>Rapport de service</strong><span>' + txt(r?.number || 'Brouillon') + ' · ' + txt(s.order) + '</span></div></div>' +
      band(s.client,r ? stateName[r.status] : 'Aperçu') +
      bodyLine('',[s.site,s.address].filter(Boolean).join(' · ')) + bodyLine('',[s.contact,s.phone].filter(Boolean).join(' · ')) +
      bodyLine('Intervention',s.title) +
      (s.previouslySigned.length?bodyLine('Déjà signé',s.previouslySigned.join(', ') + ' · hors cumul'):'') +
      s.days.map(dayHtml).join('') +
      band('Cumul confirmé',s.days.length + (s.days.length > 1 ? ' visites' : ' visite')) +
      '<div class="rep-totals">' + totalText(t) + ' · dont ' + hrs(t.travel) + ' de route</div>' +
      (r ? bodyLine('Commentaire du client',r.comment) + bodyLine('Suivi demandé',r.reason) +
        '<div class="rep-sigs">' + signBlock('Technicien',r.tech,r.techSig,r.techAt) +
          signBlock('Client',r.status === 'signed' ? r.name : stateName[r.status],r.clientSig,r.clientAt) +
        '</div>' : '') +
      '<div class="rep-contact">Essai privé CDQ One · Balance Centre-du-Québec · 2365, rue Canadien, Drummondville, QC J2C 7W1 · (819) 857-0555</div></article>';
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
  async function letterPdf(preview,s,r) {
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
    const logo = await picture(preview.querySelector('.rep-brand img'),115,48,'#03172b').catch(() => null);
    const tech = await picture(preview.querySelector('.rep-sig:first-child img'),200,53,'#fff');
    const client = await picture(preview.querySelector('.rep-sig:last-child img'),200,53,'#fff');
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
      rect(0,0,612,68,navy); rect(0,68,612,2,'0.85 0 0.16');
      if(logo) image(logo,24,9,115,48);
      else write(24,36,'Balance CDQ',13,true,white);
      write(166,29,'RAPPORT DE SERVICE',16,true,white);
      write(166,48,(r?.number || 'Brouillon')+'  ·  '+s.order,10,true,white);
      // Plancher 30.33 · repère et téléphone dans le bleu des bandeaux nº 9.
      ops.push('q 0 0.4 0.87451 rg 0.72 0 0 -0.72 411 779 cm 5 0 m 2.3 0 0 2.4 0 5 c 0 8 5 15 5 15 c 5 15 10 8 10 5 c 10 2.4 7.7 0 5 0 c h 5 3 m 6.1046 3 7 3.8954 7 5 c 7 6.1046 6.1046 7 5 7 c 3.8954 7 3 6.1046 3 5 c 3 3.8954 3.8954 3 5 3 c h f* Q');
      ops.push('q 0 0.4 0.87451 rg 0.72 0 0 -0.72 411 753 cm 2 0 m 5 1 l 4 5 l 3 6 l 4.3333 8.6667 6 10.3333 8 11 c 9 9 l 13 11 l 12 14 l 10.6667 15.3333 8.3333 14.6667 5 12 c 0 8 -1 2 2 0 c h f* Q');
      write(427,22,'2365, rue Canadien',9,false,white);
      write(427,35,'Drummondville, QC J2C 7W1',9,false,white);
      write(427,48,'(819) 857-0555',10,true,white);
      y=84;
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
    newPage();
    title('CLIENT ET INTERVENTION',r?stateName[r.status]:'Aperçu');
    line('Compagnie',s.client,true);
    line('Emplacement',[s.site,s.address].filter(Boolean).join(' · '));
    line('Contact',[s.contact,s.phone].filter(Boolean).join(' · '));
    line('Intervention',s.title);
    if (s.previouslySigned.length) line('Déjà signé, exclu',s.previouslySigned.join(', '));
    for (const d of s.days) {
      const day=fmtDate(d.date).toUpperCase();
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
      for(const doc of d.docs) line('Document associé',doc.name);
      total('Cumul de la visite',totalText(totals([d])));
    }
    const t=totals(s.days);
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
    const kids=[];
    for(const [i,p] of pages.entries()){
      ops=p.ops;
      rect(24,757,564,1,blue);
      write(24,774,'ESSAI PRIVÉ  ·  CDQ ONE  ·  '+s.order,9,true,blue);
      write(518,774,(i+1)+' / '+pages.length,9,true);
      const stream=ops.join('\n');
      const content=put('<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream');
      const images=[...p.used].map(id=>'/I'+id+' '+id+' 0 R').join(' ');
      const page=put('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << '+images+' >> >> /Contents '+content+' 0 R >>');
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
  act('repPdf',async () => {
    const preview = document.getElementById('rep-preview');
    const {s,r} = printData.get(preview);
    const blob = await letterPdf(preview,s,r);
    if (preview.isConnected) O.download((r?.number || s.order+'-brouillon')+'.pdf',blob);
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
      action.textContent = signed ? 'Confirmer les deux signatures' : 'Enregistrer et demander un suivi';
      if (!signed) customer.erase();
      alert.textContent = '';
    }
    status.onchange = configure;
    configure();
    form.onsubmit = async e => {
      e.preventDefault();
      if (busy) return;
      if (!checkCount()) return error('Vérifie le nombre de balances étalonnées pendant cette visite.');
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
        go('report',target);
        toast(approved?'Original enregistré.':'Suivi inscrit pour le bureau.');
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
        ${pending?'':'<option value="absent">Client absent</option><option value="refused">Signature refusée</option>'}
      </select></label>
      ${pad('Technicien · ' + who().name,'rep-tech')}
      <div class="rep-col" data-present>
        <label>Nom du signataire<input name="signer" required autocomplete="off" maxlength="110"></label>
        <label>Commentaire du client<textarea name="comment" rows="2" maxlength="1500"></textarea></label>
        ${pad('Signature du client','rep-client')}
      </div>
      <div class="rep-col" hidden data-missing>
        <label>Motif du suivi<textarea name="reason" rows="3" maxlength="1000"></textarea></label>
        <small>Cette demande conservera le rapport du technicien et avisera le bureau dans CDQ One.</small>
      </div>
      <small>La confirmation fige le contenu du rapport. Le retour réel pourra être ajouté séparément.</small>
      <div class="rep-danger" tabindex="-1" role="alert"></div>
      <button class="btn" type="submit">Confirmer les deux signatures</button>
      ${count === undefined ? '' : '</div></fieldset>'}
      ${reset()}
    </form>`;
  }
  function progress(o,s) {
    const gaps = [];
    for (const d of s.days) {
      const v = visitOf(o.id,d.id), args = {order:o.id, visit:d.id};
      const noSummary = !String(d.summary).trim();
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
    if (gaps.length) return '<div class="card rep-col"><h3>Avant la signature</h3>' + gaps.join('') + '</div>';
    return signatureForm(o.id,s,count);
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
        <div class="rep-preview" id="rep-preview">${documentHtml(s,frozen)}</div>
        <div class="rep-flex">
        ${button('Télécharger le PDF','repPdf',{},'','pdf')}
        ${O.androidHost?'':button('Imprimer','repPrint',{},'','report')}
        ${O.androidHost?'':button('Copie hors ligne','repCopy',{ref:frozen?.number || o.number + '-brouillon'},'','download')}
        </div>
      </div>
      <div class="rep-col">
        ${frozen ? O.signedMailAction(frozen)+supplement(frozen) : ''}
        ${editable ? progress(o,s) : ''}
        ${canResume ? link('Recueillir la signature manquante','report',{...params,resume:'1'},'','rename'):''}
        ${frozen && frozen.status !== 'signed' && !single && unresolved.length && o.status === 'open' ?
          link('Reprendre les visites à signer','report',{order:oid},'','report'):''}
        ${!editable && !frozen ? '<div class="card muted">Consultation seulement. Le bon doit être ouvert et le signataire affecté aux visites retenues.</div>':''}
        <div class="card rep-col"><h3>${txt(o.number)}</h3>
          ${single && oneVisit ?
            link('Travaux et documents','work',params,'','note') +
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
  function editor(p,o) {
    const clients = db().clients.map(c => [c.id,name(c)]).sort((a,b) => a[1].localeCompare(b[1],'fr-CA'))
    if (!clients.length) return '<section class="stack"><p>Aucune compagnie synchronisée depuis Étalonnage.</p>'+all()+'</section>'
    const request=!o&&p.demande?(db().equipmentRequests||[]).find(x=>x.id===p.demande):null
    const selected = o?.clientId || p.client || request?.clientId || ''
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
      '<label class="field">Compagnie et site<select name="client" required>'+
      options([['','Choisir une compagnie'],...clients],selected)+'</select></label>'+
      '<label class="field">Projet<input name="title" required maxlength="130" value="'+esc(o?.title||request?.spec?.type?.slice(0,130))+'" placeholder="Remplacement de la balance du quai"></label>'+
      '<div class="op-pair"><label class="field">Étape<select name="stage">'+
      options(Object.entries(stages).filter(([stage])=>open({stage})),o?.stage)+'</select></label>'+
      '<label class="field">Valeur estimée en $ CA (facultatif)<input name="estimate" inputmode="decimal" value="'+estimate+'" placeholder="0,00"></label>'+
      '<label class="field">Responsable du bureau<select name="owner" required>'+options(assigned,o?.ownerId || who().id)+'</select></label>'+
      '<label class="field">Prochain suivi<input type="date" name="due" required value="'+esc(o?.due || today())+'"></label></div>'+
      '<label class="field">Notes du bureau (facultatif)<textarea rows="3" name="note" maxlength="1800">'+esc(o?.note)+'</textarea></label>'+
      '<div class="row">'+button('Enregistrer','opSave',{},'','save')+link('Annuler',page,o?{id:o.id}:{},'ghost','cancel')+'</div></form>'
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
      '<hr>'+(open(o) ? follow : result)+'</section></div>'
  }
  route(page,'Opportunités','opportunities',p => {
    if (!office()) return '<p class="empty">Accès réservé au bureau.</p>'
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
  function missing(o){
    if(o?.kind!=='calibration'||o.status==='cancelled')return ''
    const n=o.scaleCount-sheets(o).length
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
    const rates=editable(o)
    const recap=rows.map(r=>'<li>'+esc(r.scaleId)+' · '+status(r)+' · '+esc(O.fmtDate(visit(r.visitId)?.date||v.date))+
      (r.revision?' · rév. '+r.revision:'')+'</li>').join('')
    const progress=count+' confirmée'+(count===1?'':'s')+' · '+o.scaleCount+' annoncée'+(o.scaleCount===1?'':'s')
    return '<div class="card stack" id="one-mandate" data-visit="'+esc(v.id)+'"><div class="split"><strong>Balances du bon</strong><span class="badge">'+progress+'</span></div>'+
      (recap?'<details><summary>Résultats par visite</summary><ul>'+recap+'</ul></details>':'')+
      (canLink?'<small>Enregistre le rapport final dans Étalonnage, puis confirme la balance de cette visite. Le PDF reste dans CDQ Drive.</small>'+
        button('Étalonnage du client','oneCompany',{},'','etal')+
        button('Relever les résultats enregistrés','calReceipts',{},'','list')+
        '<div id="one-receipts" class="stack" aria-live="polite"></div>':'')+
      (rates||line?'<details><summary>Forfait du Bureau · avant taxes</summary><div class="stack">'+
        (rates?'<label class="field">Montant négocié en CAD<input id="one-flat" inputmode="decimal" value="'+esc(line?.price??'')+'"></label>'+
          '<label class="field">Balances incluses dans l’entente<input id="one-included" inputmode="numeric" value="'+esc(line?.included??'')+'"></label>'+
          '<label class="field">Tarif par balance supplémentaire<input id="one-extra" inputmode="decimal" value="'+esc(line?.extraPrice??'')+'" placeholder="À confirmer"></label>'+
          button('Enregistrer le forfait','calFlat',{},'','save'):esc(O.money(line.price)))+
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
  act('calReceipts',async el=>{
    const {o,v}=current(), actor=who().id, box=field('receipts')
    if(!valid(o,v,actor,el)||el.disabled)return
    el.disabled=true
    try {
      box.textContent='Lecture des confirmations de cet appareil…'
      const rows=await receipts(v)
      if(!valid(o,v,actor,el))return
      box.innerHTML=rows.length?'<label class="field">Rapport de la visite<select id="one-receipt"><option value="">Choisir un résultat</option>'+
        rows.map(r=>'<option value="'+esc(r.reportId)+'" data-revision="'+esc(r.revision)+'">'+esc(r.name)+' · rév. '+esc(r.revision)+'</option>').join('')+
        '</select></label>'+button('Vérifier le résultat','calLink',{},'','select-all'):
        '<small>Aucun reçu confirmé sur cet appareil. Ouvre le rapport de la visite dans Étalonnage et vérifie sa synchronisation.</small>'
    }catch{box.textContent='Résultats indisponibles. Vérifie la session et la synchronisation de cette visite.'}
    finally{el.disabled=false}
  })
  act('calLink',async el=>{
    const {o,v}=current(), actor=who().id, input=field('receipt')
    if(!valid(o,v,actor,el)||el.disabled||!input?.value)return
    const id=input.value, rev=Number(input.selectedOptions[0].dataset.revision)
    el.disabled=true
    try{
      const r=await receipts(v,id)
      if(!valid(o,v,actor,el)||!r||r.clientId!==o.clientId||r.reportId!==id||r.revision!==rev||r.date!==v.date)
        throw Error('Vérifie la date de visite, le repère, la conformité finale et la synchronisation du rapport.')
      const previous=sheets(o).find(s=>s.reportId===id)
      if(previous&&(previous.visitId!==v.id||previous.scaleId!==r.scaleId||previous.serial!==r.serial))
        throw Error('Le rapport est déjà inscrit. Vérifie sa visite et son repère avec le Bureau.')
      if(previous&&previous.revision>=rev)return toast('Cette révision est déjà comptée.')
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
    }finally{el.disabled=false}
  })
  act('calFlat',async()=>{
    const {o,v}=current()
    if(!editable(o))throw Error('Forfait verrouillé.')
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
    await save('Forfait d’étalonnage · '+o.number)
    redraw()
  })
  O.calibrations={panel,missing,settlement,supplement,refresh,sheets}
})()

;
;(()=>{
 const O=window.One
 const {route,act,db,save,go,button,link,esc,icon,uid,today,toast,confirmAsk,money,fmtDate,who,office,notify,order,visit,client,canSee,redraw,after,hash}=O
 const $=q=>document.querySelector(q)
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
 O.chrome=(page,p)=>{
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
  return '<a class="slot '+(hero?'featured':'')+'" href="'+esc(hash('order',{order:o.id,visit:v.id}))+'"><div class="split"><strong>'+esc(v.start.replace(':',' h '))+' – '+esc(v.end.replace(':',' h '))+'</strong><span>'+esc(o.number)+'</span></div><b>'+esc(c.name)+'</b>'+mandate(o)+'<div class="slot-end"><span>'+esc([o.title,O.deliveryState(v.delivery)].filter(Boolean).join(' · '))+'</span><i>›</i></div></a>'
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
   return '<article class="slot '+(hero?'featured':'')+'"><div class="split"><strong>'+esc(v.start.replace(':',' h '))+' – '+esc(v.end.replace(':',' h '))+'</strong><span>'+esc(v.number)+'</span></div><b>'+esc(v.name)+'</b><div class="slot-end"><span>'+esc(v.title)+'</span></div><small>Affecté à ton profil Bureau. Pour ouvrir ce bon, passe en mode Bureau dans Réglages.</small></article>'
  }
  const v=personal.find(x=>summaries.has(x)||order(x.orderId).status==='open'&&!O.visitDone(x.id,x.userIds.includes(me)?me:reply.peer))||personal[0]
  let html=''
  if(v){
   html=card(v,true)
   if(!summaries.has(v)){
    const mine=v.userIds.includes(me),p={order:v.orderId,visit:v.id}
    html+=O.visitContact(addr(order(v.orderId)))+'<div class="grid2 quick">'+
     (mine?link('Mes heures','time',p,'','time'):'<small>Affecté à ton profil Terrain</small>')+link('Ouvrir le bon','order',p,'','bon')+'</div>'
   }
   if(personal.length>1)html+=section('Autres visites')+personal.filter(x=>x!==v).map(x=>card(x,false)).join('')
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
  const date=p.date||today(),list=assigned().filter(v=>v.date===date)
  const n=unread()[0],week=O.weekMinutes?.(who().id,date)||0
  return (O.settings?.notice()||'')+'<div class="columns"><section class="stack">'+section(fmtDate(date),link('Voir la semaine','plan',{date},'ghost small'))+
   personalDay(date,list)+O.shiftPlan(list.filter(v=>v.userIds.includes(who().id)))+'</section><aside class="stack">'+section('Ma semaine')+task('Mes heures',duration(week)+' enregistrées','time','hours',{date})+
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
 route('ops','Opérations','office',()=>{
  const all=visible(),unplanned=all.filter(o=>O.needsPlan(o)),rev=all.filter(o=>o.status==='review')
  const list=assigned().filter(v=>v.date===today())
  const stats=[[list.length,'Visites du jour','plan',{}],[unplanned.length,'À planifier','orders',{view:'waiting'}],[rev.length,'À vérifier','orders',{view:'review'}],[all.filter(o=>o.status==='approved').length,'Prêts à facturer','orders',{view:'approved'}]]
  return '<div class="stack">'+O.team.deliveryBox()+(O.quoteInbox?.()||'')+O.toBill()+section(fmtDate(today()),'<div class="row">'+link('Compagnies','clients',{},'','users')+link('Nouveau bon','newOrder',{},'','add')+'</div>')+
   '<div class="metrics">'+stats.map(([n,t,r,p])=>'<a href="'+esc(hash(r,p))+'"><b>'+n+'</b>'+t+'</a>').join('')+'</div><div class="columns"><section class="stack">'+section('Visites du jour',link('Répartition','plan',{},'small ghost','deadline'))+
   extraSchedule()+(list.map(v=>job(v)).join('')||empty('Aucune visite prévue aujourd’hui.'))+'</section><aside class="stack">'+section('À traiter')+
   [...rev,...unplanned].slice(0,4).map(orderRow).join('')+task('Heures de l’équipe','Vérifier et approuver les semaines','time','approvals')+task('Opportunités',(O.opportunities?.dueCount()||0)+' à relancer','opportunities','opportunities')+task('Soumissions','Préparer et suivre les demandes','price','quotes')+
   task('Facturation','Soldes et paiements','invoices','invoices')+task('Pièces et services','Consulter les références','catalogue','catalog')+'</aside></div></div>'
 })
 function orderRow(o){
  const vs=visits(o.id)
  return task(o.number+' · '+addr(o).name,o.title+' · '+(vs.length||o.status==='cancelled'?stat(o):'À planifier'),'bon','order',{order:o.id})
 }
 route('orders','Bons de travail','bon',p=>{
  const tabs=[['','Tous'],['open','Ouverts'],['waiting','À planifier'],['review','À vérifier'],['approved','Approuvés'],['closed','Fermés'],['cancelled','Annulés']]
  let list=visible().filter(o=>!p.view||(p.view==='waiting'?O.needsPlan(o):p.view===o.status))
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
 function progress(o){
  const id=o.id,params={order:id}
  const issues=checks(id)
  const follow=visits(id).some(v=>O.signed(id,v.id)&&!O.accepted(id,v.id))
  const status=(key,t,style='')=>button(t,'transition',{id,key},style,key==='open'?'back':'select-all')
  return '<section class="card stack"><h2>Contrôle du bon</h2>'+
   (issues.length?'<ul class="pending">'+issues.map(i=>'<li>'+esc(i)+'</li>').join('')+'</ul>':'')+
   (follow?'<p class="warn">Signature manquante documentée. Un suivi du bureau est requis.</p>':'')+
   (o.reviewNote?'<p>Note du bureau · '+esc(o.reviewNote)+'</p>':'')+
   (o.status==='open'?(!issues.length?status('review','Transmettre au bureau'):'') :
    o.status==='review'?(office()?'<label class="field">Note du bureau<textarea id="review-note" rows="2" placeholder="Motif du retour ou suivi de la signature"></textarea></label><div class="row">'+status('open','Renvoyer au terrain','')+(!issues.length?status('approved','Approuver le bon'):'')+'</div>':'<p>Le bureau vérifie le bon.</p>'):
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
  if(((accept&&visits(id).some(v=>!O.accepted(id,v.id)))||(undo&&o.status==='review'))&&!reason)return toast('Précise le suivi ou le motif du retour.','error')
  if(!await confirmAsk(sent?'Transmettre le bon au bureau ?':accept?'Approuver ce bon ?':'Rouvrir ce bon ?',o.number+' · '+addr(o).name+' · CDQ One'))return
  o.status=key
  if(!sent)o.reviewNote=reason
  notify(o.number+' · '+stat(o)+(reason?' · '+reason:''),'order',{order:id},sent?[]:[...new Set(visits(id).flatMap(v=>v.userIds))])
  await save(o.number+' · '+stat(o));redraw();toast('Bon enregistré.')
 })
 route('order','Bon de travail','bon',p=>{
  const o=order(p.order)
  if(!o)return link('Consulter les bons','orders')
  const id=o.id,vs=visits(id),c=addr(o),v=vs.find(x=>x.id===p.visit)||vs.find(v=>v.date===today()&&(office()||v.userIds.includes(who().id)))||vs[0]
  const stats=O.totals(id),lines=O.charges(id),props={order:id},vp={order:id,visit:v?.id}
  if(o.status==='cancelled')return '<section class="card stack"><h2>'+esc(o.number)+' · Annulé</h2><b>'+esc(c.name)+'</b><p>'+
   esc(o.title)+'</p><p>'+esc(o.cancellation.reason)+' · '+esc(fmtDate(o.cancellation.at))+'</p>'+
   vs.map(x=>'<small>'+esc([fmtDate(x.date),x.start,x.note].filter(Boolean).join(' · '))+'</small>').join('')+
   link('Retour aux bons','orders',{},'','back')+'</section>'
  const access=v&&(office()||v.userIds.includes(who().id))
  const day=v&&O.totals(id,v.id)
  const team=v?.userIds.map(uid=>db().users.find(u=>u.id===uid)?.name).join(' · ')
  const sub=(title,hint,ic,p)=>task(title,hint,ic,p,vp)
  const related=visible().filter(other=>other.sourceOrderId===id||other.id===o.sourceOrderId)
  return '<div class="stack"><section class="slot featured"><div class="split"><strong>'+esc(o.number)+'</strong><span class="badge">'+esc(stat(o))+'</span></div><b>'+esc(c.name)+'</b><div>'+esc(o.title)+'</div>'+
   mandate(o)+O.visitContact(c)+
   (o.description?'<p class="muted">'+esc(o.description)+'</p>':'')+
   '<div class="row order-links">'+link('Fiche client','client',{client:c.id},'small','users')+
   (O.canEditOrder(o)?link('Modifier','newOrder',props,'small','rename'):'')+
   (o.kind!=='service'&&o.status==='open'&&(office()||access)?
     '<a data-new-service class="btn small" href="'+esc(hash('newOrder',o.kind==='calibration'?
       {sourceOrderId:id,sourceVisitId:v?.id}:{client:c.id,service:'1'}))+'">'+icon('add')+'Nouvel appel de service</a>':'')+
   related.map(other=>link((other.id===o.sourceOrderId?'Étalonnage ':'Appel de service ')+other.number,'order',{order:other.id},'small','bon')).join('')+
   link('Dossier','drive',props,'small','folder')+(office()?O.opportunities?.orderLink(id)||'':'')+'</div></section>'+
   '<div class="columns"><section class="stack">'+section('Journées du bon',o.status==='open'?link('Ajouter une visite','appointment',props,'small','add'):'')+
   (vs.length?'<div class="tabs">'+vs.map(x=>link(fmtDate(x.date)+' · '+x.start,'order',{order:id,visit:x.id},'small '+(v===x?'primary':''))).join('')+'</div>':empty('Ce bon reste à planifier.'))+
   (v?'<div class="card stack"><div class="split"><strong>'+esc(fmtDate(v.date))+' · '+esc(v.start)+' – '+esc(v.end)+'</strong>'+
    (O.canMoveVisit(o,v)?link('Déplacer','appointment',vp,'small','deadline'):'')+'</div><div>'+esc(team)+'</div>'+
    (v.note?'<p>'+esc(v.note)+'</p>':'')+'</div>'+
    (access?'<div class="grid2">'+sub('Mes heures',duration(day.minutes)+' · équipe','time','time')+sub('Trajets',day.km+' km réels','move','trips')+
     sub('Intervention',O.workSummary(v.id)||'Travaux et photos','photo','work')+
     (o.kind==='calibration'?'':sub('Pièces et services',O.charges(id,v.id).lines.length+' ligne(s)','inventory','lines'))+'</div>'+
     (O.calibrations?.panel(o,v)||'')+O.deliveryPanel(o,v)+
     sub('Rapport de service',O.accepted(id,v.id)?'Signé':O.signed(id,v.id)?'Suivi requis':'Vérifier et signer','report','report')+
     O.signedMailAction(db().reports.find(r=>r.status==='signed'&&r.orderId===id&&r.visitIds.includes(v.id)))+
     (o.status==='open'?link(O.visitDone(v.id,who().id)?'Feuille de la journée':'Terminer ma journée','dayEnd',vp,'','save'):''):
     '<p class="muted">Visite attribuée à une autre équipe.</p>'):'')+'</section><aside class="stack">'+section('Ensemble du bon')+O.orderDate(o)+
   '<div class="summary"><div><b>'+duration(stats.minutes)+'</b> Équipe</div><div><b>'+stats.km+' km</b> Véhicules</div><div><b>'+lines.lines.length+'</b> Lignes</div></div>'+
   (vs.length?task('Rapport global','Toutes les visites','pdf','report',props):'')+
   task('Soumissions','Consulter ou préparer une demande','price','quotes',props)+progress(o)+O.cancelPanel(o)+
   (o.kind==='calibration'&&access&&o.status==='open'&&!O.signed(id,v.id)?'':button('Étalonnage du client','oneCompany',{},'','etal'))+'</aside></div></div>'
 })
 route('teamSettings','Consignes de l’équipe','users',()=>office()?O.settings.panel():'')
 route('alerts','Avis','bell',()=>{
  const list=notices()
  return '<div class="stack">'+O.team.deliveryBox()+(list.length?list.map(n=>button((n.read.includes(who().id)?'':'Nouveau · ')+n.message,'readNotice',{id:n.id},'notice',n.read.includes(who().id)?'note':'bell')).join(''):empty('Aucun avis pour ce profil.'))+'</div>'
 })
 act('readNotice',async el=>{
  const n=notices().find(x=>x.id===el.dataset.id);if(!n)return
  if(!n.read.includes(who().id)){n.read.push(who().id);await save('Lecture d’un avis')}
  if(n.page==='order'&&n.params.visit&&!visit(n.params.visit)&&canSee(n.params.order))
   return go('order',{order:n.params.order})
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
  return '<div class="stack">'+section(o.number+' · '+addr(o).name,link('Ouvrir le bon','order',{order:o.id},'','bon'))+menu+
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
    document.activeElement?.matches('input,textarea,select,[contenteditable]')||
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

  // Action du dossier affiché. La liaison au compte est revérifiée après
  // le montage éventuel du panneau et avant la création du bon.
  let serviceRow;
  function serviceShortcut(){
    const actions=document.getElementById('cdqClientActionsV2640');
    const d=actions&&serviceDirectory();
    if(!d?.selected){serviceRow?.remove();serviceRow=null;return}
    if(!serviceRow){
      serviceRow=document.createElement('div');
      serviceRow.style.cssText='grid-column:1/-1;flex:1 0 100%;min-width:0';
      const button=document.createElement('button');
      button.type='button';button.dataset.serviceCall='';
      button.textContent='Appel de service';
      button.style.cssText='display:block;box-sizing:border-box;width:100%;min-height:44px;white-space:normal;padding:6px 10px;font:inherit;font-weight:700;color:var(--cdq-text,#fff);border:1px solid var(--cdq-border,#55789c);border-radius:10px;background:var(--cdq-surface,#24374b)';
      button.onclick=async()=>{
        const current=serviceDirectory(),id=current?.selected;
        if(!id||button.disabled||visible||!button.getClientRects().length)return;
        if(blocked()||sessionBusy()||window.cdqDriveWritesPendingV2746?.()||window.cdqFieldWorkV2729?.state?.()?.active){
          window.alert('Termine la saisie ou la synchronisation en cours avant d’ouvrir le bon.');return;
        }
        button.disabled=true;
        try{
          const opened=await go('orders',id,{serviceSession:current.sessionId});
          if(!opened&&serviceDirectory()?.selected===id&&!visible)
            window.alert('Le dossier n’a pas pu être confirmé. Vérifie la synchronisation et la connexion.');
        }finally{button.disabled=false}
      };
      serviceRow.append(button);
    }
    if(serviceRow.parentNode!==actions)actions.insertBefore(serviceRow,actions.querySelector(':scope > #cdqSendPendingRowV2892'));
  }
  for(const name of ['cdq:mode-state','cdq:client-content-ready-v2745','cdq:access-ready','cdq:drive-cleared-v2632','cdq:access-state-v2527'])
    window.addEventListener(name,serviceShortcut);
  new MutationObserver(rows=>{
    if(rows.some(r=>r.target.id==='cdqClientActionsV2640'||r.target.closest?.('#companyButton')||
      Array.from(r.addedNodes).some(n=>n.id==='cdqClientActionsV2640'||n.querySelector?.('#cdqClientActionsV2640'))))serviceShortcut();
  }).observe(document.body,{subtree:true,childList:true});
  function companyProfile(id){
    if(!valid()||switchingMode||!workspace?.ready||!window.cdqDriveEntryV2632?.canRead()||
       !document.getElementById('companyMenu')?.getClientRects().length)return null;
    const one=workspace.window.One, scope=one.remote()?.scope;
    if(scope?.actor!==active.actor||scope.role!==active.role||scope.space!==active.space||
       !one.team.active||one.team.status()==='denied')return null;
    const c=one.effectiveContact(one.client(id));
    return c?{site:c.site,address:c.address,contact:c.contact,phone:c.phone,email:c.email}:null;
  }
  function showProfile(id){
    if(!valid()||switchingMode||!window.cdqDriveEntryV2632?.canRead()||id&&!companyProfile(id))return;
    document.getElementById('companyMenu').style.display='none';
    document.getElementById('companySearch')?.blur();
    return go(id?'client':'clients',id);
  }
  Object.defineProperty(window,'cdqTerrainHost',{value:Object.freeze({
    ...(platform==='pc'?{beforeNative,backIfVisible:()=>visible&&back()}:{}),
    canOpenDirectory:()=>valid()&&!switchingMode,companyProfile,showProfile,firstView,cancelInitial,deadlineSchedule,planDeadline,navMode:()=>valid()&&active.modes.length===2?active.role:'',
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
        if(!settings)await go('day');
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
  const authority=Object.freeze({
    stage:'qualification',team:true,separateFiles:true,
    // Le bon ne reçoit jamais les octets du rapport, une URL ou les réponses du lecteur.
    async calibrationReceipts(child,visitId,reportId=''){
      const pinned=active, one=child?.One, here=one?.current(), orderId=here?.params?.order;
      const directory=window.cdqReaderWorkspaceV2767?.();
      if(!valid() || !directory?.ready || !directory.owner || !one?.team?.active ||
         !orderId || here.name!=='order' || child!==workspace?.window)throw gate();
      const job=one.order(orderId), visit=one.visit(visitId), account=one.who()?.id;
      if(!job || job.kind!=='calibration' || job.status!=='open' ||
         !visit || visit.orderId!==job.id || (here.params.visit && here.params.visit!==visit.id) ||
         !one.canSee(job.id) || !(one.office()||visit.userIds.includes(account)) ||
         !toutesLesCompagnies.some(c=>c.id===job.clientId) || one.signed(orderId,visit.id))throw gate();
      const guard=()=>{
        const now=one.current(), host=window.cdqReaderWorkspaceV2767?.();
        if(!valid()||active!==pinned||!visible||!workspace?.ready||!panel?.isConnected||panel.inert||
           child!==workspace.window||!host?.ready||host.owner!==directory.owner||
           one.who()?.id!==account||one.order(orderId)!==job||one.visit(visitId)!==visit||
           !one.canSee(orderId)||job.status!=='open'||one.signed(orderId,visitId)||
           now.name!=='order'||now.params.order!==job.id||now.params.visit!==here.params.visit)throw gate();
      };
      guard();
      const storage=await window.cdqReportEngineSelectorV2754.client();
      guard();
      // Lot 1.2 (rupture A) : revérification bornée à l'ouverture du bon.
      // Relancer la finalisation des rapports de ce client encore en attente
      // dans le moteur, puis relire les reçus : un événement de confirmation
      // perdu (minuterie effacée, page fermée, accès revenu sans reprise) ne
      // bloque plus la remontée vers le bon. Les conditions ok(r) ci-dessous
      // restent inchangées — seuls les rapports réellement confirmés
      // remontent, rien n'est inventé.
      try{
        const pendingRows=(await storage.metadata({clientId:job.clientId}))
          .filter(r=>r?.account===directory.owner && r.pending && !r.deleted && r.context?.reportId);
        for(const row of pendingRows){
          try{await storage.synchronizeReportV2789(row.context.reportId);}catch{}
        }
      }catch{}
      guard();
      const ok=r=>r?.account===directory.owner && r.context?.clientId===job.clientId && r.context?.reportId &&
        !r.deleted && !r.blocked && !r.remoteDeletedV2784 && !r.pending && r.dataSaved===true &&
        r.pdf?.status==='confirmed' && r.pdf.fileId && r.pdf.fileId===r.context.fileId &&
        !!r.pdf.driveRevision && Number.isSafeInteger(r.serverRevision) &&
        r.serverRevision>0 && r.pdf.revision===r.serverRevision;
      if(!reportId){
        const rows=await storage.metadata({clientId:job.clientId});
        guard();
        return rows.filter(ok).sort((a,b)=>(b.savedAt||0)-(a.savedAt||0)).map(r=>({
          reportId:r.context.reportId, name:String(r.name||'Rapport').slice(0,220), revision:r.serverRevision
        }));
      }
      const {nativeMetadata}=await import(new URL('historical-metadata-v2866.mjs',document.baseURI).href);
      guard();
      const r=await storage.get(reportId);
      guard();
      if(!ok(r) || r.context.reportId!==reportId)return null;
      const meta=nativeMetadata(r.fields), key=s=>String(s||'').trim().normalize('NFC').toUpperCase();
      if(!['conforming','nonconforming'].includes(meta.conformity) || meta.reportDate!==visit.date ||
         !key(meta.identification) || key(meta.identification).length>160 || key(meta.numeroSerie).length>160)return null;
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
    w.window.One.canOpenDeadlines=()=>w===workspace&&valid()&&window.cdqCanOpenDeadlinesV3059?.()===true;
    w.window.One.serviceDirectory=()=>w===workspace?serviceDirectory():null;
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
      if(route==='orders'&&request?.serviceSession!==undefined){
        const directory=serviceDirectory();
        if(!directory||directory.sessionId!==request.serviceSession||directory.selected!==clientKey||
           one.office()&&!one.client(clientKey)||resume||busy()){
          leave();return false;
        }
        one.go('newOrder',one.serviceParams(clientKey));
        selected();finish();return true;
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
      selected();finish();
    }catch(error){
      if(ticket!==attempt)return;
      const report=!booting;
      leave();unmount();
      if(report)window.afficherErreur?.(new Error('La journée est indisponible. Vérifie la connexion au compte.'));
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
        if(!window.cdqTerrainNav.attach({go,calibration,role})){lock();return}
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
