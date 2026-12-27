/* Copie de diagnostic uniquement. Aucun export, stockage ou appel réseau. */
(() => {
  'use strict';
  if (window.cdqPerf) return;
  const labels = Object.freeze({
    startup:'Démarrage',list:'Liste client',pdfOpen:'Ouverture PDF',
    pdfSave:'Enregistrement PDF',sync:'Synchronisation'
  });
  const phases = {
    total:'total',local:'local',network:'transfert PUT',
    annotations:'écriture PDF.js',normalization:'attente et rendu PDF',
    reuse:'PDF déjà prêt',join:'préparation en cours',prepare:'nouvelle préparation',
    binding:'empreintes PDF et réponses',encoding:'encodage',journal:'journal local',
    verification:'vérification avant envoi'
  };
  const outcomes = {ok:'réussi',error:'échec',cancel:'annulé'};
  const valid = (obj,k) => typeof k === 'string' && Object.hasOwn(obj,k);
  const events = [], views = [], frames = [], pending = new Map();
  const now = () => performance.now();
  const ttl = 15 * 60 * 1000;
  let timer, expiry, probe, panel, previousReady = false;
  function prune() {
    const last = now() - ttl;
    for (const rows of [events,views,frames]) {
      while (rows.length && rows[0].at <= last) rows.shift();
    }
    for (const [token,item] of pending) if (item.at <= last) pending.delete(token);
  }
  function arm() {
    clearTimeout(expiry);
    const first = Math.min(...[events,views,frames].map(a => a[0]?.at ?? Infinity),
      pending.values().next().value?.at ?? Infinity);
    if (Number.isFinite(first)) expiry = setTimeout(() => {
      prune(); arm(); draw();
    },Math.max(1,Math.ceil(first + ttl - now())));
  }
  function record(rows,data,max) {
    prune();
    rows.push({...data, at:now(), time:Date.now(), online:typeof navigator.onLine==='boolean'?navigator.onLine:null});
    if (rows.length>max) rows.shift();
    arm();
  }
  function measure(name,ms,phase='total',status='ok') {
    if (!valid(labels,name) || !valid(phases,phase) || !valid(outcomes,status) ||
        !Number.isFinite(ms) || ms<0 || ms>3600000) return false;
    record(events,{name,ms:Math.round(ms*10)/10,phase,status},48);
    return true;
  }
  function start(name) {
    if (!valid(labels,name)) return;
    prune();
    if (pending.size>=24) pending.delete(pending.keys().next().value);
    const token = Symbol();
    pending.set(token,{at:now(),name});
    arm();
    return token;
  }
  function end(token,status='ok') {
    prune();
    const item = pending.get(token);
    if (!item) return false;
    pending.delete(token);
    return measure(item.name,now()-item.at,'total',status);
  }
  function sample() {
    clearTimeout(timer);
    if (document.hidden || probe) return;
    try { record(views,{geometry:window.cdqPerfGeometry()},6); } catch {}
  }
  function schedule() {
    clearTimeout(timer);
    if (!document.hidden && !probe) timer = setTimeout(sample,350);
  }
  function snapshot() {
    prune();
    return JSON.parse(JSON.stringify({events,views,frames,active:!!probe}));
  }
  function clear() {
    probe?.(true);
    clearTimeout(timer);
    clearTimeout(expiry);
    pending.clear();
    events.length = views.length = frames.length = 0;
    draw();
  }
  function toggle() {
    if (probe) { probe(); return; }
    if (document.hidden || !window.cdqFrameProbe) return;
    sample();
    probe = window.cdqFrameProbe(20000,result => {
      probe = null;
      record(frames,result,4);
      draw();
      schedule();
    });
    draw();
  }
  const stamp = t => new Date(t).toLocaleTimeString('fr-CA',{hour12:false});
  const dim = d => d ? d.width+' × '+d.height : '—';
  const duration = x => x==null?'—':x.toLocaleString('fr-CA')+' ms';
  const network = val => val===false?'Hors ligne':val===true?'Connexion signalée':'Connexion inconnue';
  const node = (tag,text,cls) => {
    const n = document.createElement(tag);
    n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  function draw() {
    if (!panel?.isConnected) return;
    const root = panel.shadowRoot, {events,views,frames,active} = snapshot();
    const last = views.at(-1), g = last?.geometry;
    root.querySelector('button').textContent = active?'Arrêter':'Mesurer 20 s';
    const info = root.querySelector('output');
    info.textContent = active ? 'Mesure en cours. Fermez le dialogue, faites défiler la liste, puis revenez ici.' :
      g ? [g.platform==='pc'?'PC':g.platform==='android'?'Android':'CDQ',g.version,dim(g.viewport)+' px',
        'DPR '+(g.dpr??'—'),g.season==='christmas'?'Noël':g.season==='none'?'Habituel':g.season,
        stamp(last.time),network(last.online)].filter(Boolean).join('  ·  ') : 'Aucune mesure d’affichage.';
    const log = root.querySelector('article');
    log.replaceChildren();
    for (const f of frames.slice().reverse()) {
      log.append(node('p',stamp(f.time)+'  ·  '+duration(f.durationMs)+(f.interrupted?'  ·  interrompu':'')+
        '\nIntervalle médian '+duration(f.p50Ms)+'  ·  95ᵉ percentile '+duration(f.p95Ms)+
        '\n'+f.over50+' / '+f.intervals+' intervalles > 50 ms  ·  '+f.scrolls+' événements de défilement'+
        '\nTâches longues '+(f.longTasks??'non mesurées'),'sample'));
    }
    if (!events.length) log.append(node('p','Aucune opération chronométrée.'));
    for (const e of events.slice().reverse()) {
      const row = node('div','','row');
      row.append(node('span',labels[e.name]+' · '+phases[e.phase]),node('b',duration(e.ms)),
        node('small',stamp(e.time)+' · '+outcomes[e.status]+' · '+network(e.online)));
      log.append(row);
    }
    root.querySelector('pre').textContent = g ? JSON.stringify(g,null,2) : '—';
  }
  function mount(body) {
    if (!body?.prepend) return;
    if (!panel) {
      panel = document.createElement('section');
      const root = panel.attachShadow({mode:'open'});
      root.innerHTML = '<style>'+
        ':host{display:block;min-width:0;max-width:100%;margin:0 0 14px;color:#edf5ff;text-align:left}'+
        'section{font:14px/1.45 system-ui,sans-serif;padding:14px;background:#071323;border:1px solid #366aa4;border-radius:14px;overflow-wrap:anywhere}'+
        'h3{font-size:18px;margin:0 0 6px}output,b,summary{color:#8edcff}nav{display:flex;flex-wrap:wrap;gap:7px;margin:12px 0}'+
        'button{min-height:44px;background:#112a46;color:inherit;border:1px solid #4874a5;border-radius:9px;padding:6px 10px;font:inherit;cursor:pointer}'+
        'button:first-child{background:#1151ac}button:focus-visible,summary:focus-visible{outline:2px solid white}'+
        'article{max-height:32vh;overflow:auto;overscroll-behavior:contain}p{margin:6px 0;white-space:pre-line}.sample{padding:8px;background:#0f243d}'+
        '.row{padding:7px 0;border-top:1px solid #294669;display:flex;gap:2px 8px;flex-wrap:wrap;justify-content:space-between}'+
        'small{display:block;font-size:12px;color:#b1c9df;flex-basis:100%}details{margin:10px 0}summary{cursor:pointer}'+
        'pre{font:12px/1.4 monospace;white-space:pre-wrap;max-height:24vh;overflow:auto}</style>'+
        '<section><h3>Performance et affichage</h3><output aria-live="polite"></output><nav></nav>'+
        '<article aria-label="Mesures" tabindex="0"></article><details><summary>Dimensions et réglages</summary><pre></pre></details>'+
        '<small>Relevés locaux pendant 15 min. Les durées peuvent se chevaucher. La connexion indiquée ne confirme pas la disponibilité du serveur.</small></section>';
      for (const [label,action] of [['Mesurer 20 s',toggle],['Actualiser',()=>{sample();draw();}],['Effacer',clear]]) {
        const button = node('button',label);
        button.type = 'button';
        button.addEventListener('click',action);
        root.querySelector('nav').append(button);
      }
    }
    body.prepend(panel);
    sample(); draw();
  }
  window.cdqPerf = Object.freeze({start,end,measure,snapshot,sample,mount,clear});
  for (const ev of ['resize','orientationchange','pageshow','focus','online','offline'])
    window.addEventListener(ev,schedule,{passive:true});
  window.visualViewport?.addEventListener('resize',schedule,{passive:true});
  document.addEventListener('visibilitychange',schedule);
  const watchDpr = () => matchMedia('(resolution: '+devicePixelRatio+'dppx)').addEventListener('change',
    () => { watchDpr();schedule(); },{once:true});
  watchDpr();
  new MutationObserver(schedule).observe(document.documentElement,{attributes:true,
    attributeFilter:['data-cdq-season','data-cdq-skin']});
  window.addEventListener('cdq:access-state-v2527',e => {
    if (previousReady && e.detail!=='ready') clear();
    previousReady = e.detail==='ready';
    if (previousReady) schedule();
  });
  window.addEventListener('cdq:drive-cleared-v2632',clear);
  window.addEventListener('pagehide',clear);
  schedule();
})();
