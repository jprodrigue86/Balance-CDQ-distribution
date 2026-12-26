/* Begin the current server authorization while the installed interface parses. */
(() => {
  'use strict';
  const read=key=>{try{return localStorage.getItem(key)||'';}catch(_){return '';}};
  const coffre=window.cdqCoffreV3045;
  let token='';
  const email=read('cdqLastUnlockEmailV2511').trim().toLowerCase();
  if(window.top!==window||!email||navigator.onLine===false)return;
  let session=null,taken=false,access=null,accessSession=null,accessStarted=0;
  const current=()=>!!token&&coffre?.valeur()===token&&read('cdqLastUnlockEmailV2511').trim().toLowerCase()===email;
  // Même autorité dans les deux cadres, y compris si le coffre est déjà prêt.
  coffre?.ready.then(()=>{token=coffre.valeur()||'';prepare();});
  function prepare(){
    if(session||!current()||!window.cdqEmbeddedRpcV2529)return;
    // La session RPC est éphémère. Retirer les anciens jetons de reprise.
    try {
      const saved=JSON.parse(read('cdqResumeSessionV2524')||'null');
      if(saved&&'token' in saved){
        delete saved.token;
        localStorage.setItem('cdqResumeSessionV2524',JSON.stringify(saved));
      }
    }catch(_){}
    session=window.cdqEmbeddedRpcV2529.prepareSession(token);
    session.then(state=>{
      if(!current()||state?.autorise!==true||String(state.email||'').trim().toLowerCase()!==email||!state.jetonSession)return;
      accessSession=state.jetonSession;
      accessStarted=Date.now();
      access=new Promise((resolve,reject)=>{
        window.cdqEmbeddedRpcV2529.run.withSuccessHandler(resolve).withFailureHandler(reject)
          .cdqRpc('verifierAccesDriveEmailCDQV2620',[email],accessSession);
      });
      access.catch(()=>{});
    }).catch(()=>{});
    session.catch(()=>{});
  }
  window.cdqDirectStartupV2645={take(value){
    if(taken||!current()||String(value)!==token)return null;
    prepare();if(!session)return null;taken=true;
    return session.then(state=>{
      if(!current())throw Error('Le compte CDQ a changé. Réessayez la connexion.');
      if(state?.autorise===true&&String(state.email||'').trim().toLowerCase()!==email)throw Error('Le serveur a retourné un autre compte CDQ.');
      return state;
    });
  },takeAccess(value,account,sessionToken){
    if(!access||!current()||String(value)!==token||String(account||'').trim().toLowerCase()!==email||
       sessionToken!==accessSession||Date.now()-accessStarted>=15000)return null;
    const prepared=access;access=null;
    return prepared;
  }};
  window.addEventListener('cdq:rpc-ready-v2529',prepare);prepare();
})();
