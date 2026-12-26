/* Le calendrier, les comptes et les dimensions restent gérés par CDQ.
   Une scène par fenêtre, déplacée entre les en-têtes, même dans un dialogue. */
(() => {
  'use strict';
  const root = document.documentElement;
  const base = new URL('.',document.currentScript.src).href;
  const mobile = document.currentScript.dataset.surface === 'android';
  const target = mobile ? '#appHeader[data-scene-mounted=christmas]>.cdq-landscape-3000' :
    'html[data-cdq-pc-scene=christmas] .cdq-pc-season-scene';
  const media = matchMedia('screen and (forced-colors:none)');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const observed = new Set();
  let stage, snow, stop, token, active = false, pending = false;
  const make=(parent,name)=>{
    const el=document.createElement('div');
    el.className=name;
    el.setAttribute('aria-hidden','true');
    parent?.append(el);
    return el;
  };
  function schedule() {
    if (!pending && active && !document.hidden) {
      pending=true;
      token=requestAnimationFrame(place);
    }
  }
  const sizes=new ResizeObserver(schedule);
  // Une bannière hors écran peut conserver sa taille. Ne pas arrêter la
  // neige de la page lorsque seule la vidéo quitte la zone visible.
  const outside=new Set();
  const visible=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!observed.has(target))continue;
      if(isIntersecting)outside.delete(target);else outside.add(target);
    }
    schedule();
  });
  function layout(){
    if(!stage) return;
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w || !h) return;
    if(stage.classList.contains('cdq-winter-video-mode')){stage.dataset.format=mobile?'mobile':'large';return;}
    // Les deux rives ont leur proportion d'origine. Seule la partie centrale,
    // ciel et lac, s'adapte au format. Pas de rognage du chalet ou du bonhomme.
    const portrait = mobile || w/h<5.7;
    const ratio = portrait ? 1640/358 : 2135/267;
    const unit = Math.min(h*ratio,w*1.27);
    const left=portrait ? .235 : .211, right=portrait ? .261 : .24;
    const width=w-unit*(left+right);
    stage.dataset.format=portrait?'mobile':'large';
    for(const [i,[x,length,span,offset]] of [
      [0,left*unit,unit,0],
      [left*unit,width,width/(1-left-right),-left*width/(1-left-right)],
      [w-right*unit,right*unit,unit,-(1-right)*unit]
    ].entries()){
      const el=stage.children[i];
      const l=Math.round(x),r=Math.round(x+length);
      Object.assign(el.style,{left:l+'px',width:(r-l)+'px',backgroundSize:span+'px 100%',backgroundPosition:offset+'px 0'});
    }
    stage.style.setProperty('--star-x',(w-unit*(portrait ? .194 : .183))+'px');
  }
  const stageSize = new ResizeObserver(layout);
  function place(){
    pending=false;
    if(!active || document.hidden) return;
    const hosts=[...document.querySelectorAll(target)];
    for(const el of observed) if(!hosts.includes(el)){
      observed.delete(el);outside.delete(el);sizes.unobserve(el);visible.unobserve(el);
    }
    for (const host of hosts) if(!observed.has(host)){
      observed.add(host);sizes.observe(host);visible.observe(host);
    }
    const available=hosts.filter(el=>el.clientHeight && el.clientWidth && el.checkVisibility?.()!==false);
    // Un dialogue modal se trouve au-dessus de la page, quel que soit son z-index.
    const host=available.find(el=>{
      const r=el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    }) || available.find(el=>el.closest('dialog[open]')) || available.at(-1);
    if(host && stage.parentNode!==host){
      const saved=stage.getAnimations({subtree:true}).map(a=>[a.animationName,a.currentTime]);
      host.append(stage);
      layout();
      for(const a of stage.getAnimations({subtree:true})){
        const old=saved.find(([key])=>key===a.animationName);
        if(old && old[1]!=null) a.currentTime=old[1];
      }
      if(!stop && !stage.classList.contains('cdq-winter-video-mode')) stop=window.cdqWinterMotion?.(stage,{base,mobile:mobile || undefined});
    }
    const dialog=host?.closest('dialog[open]');
    const parent=dialog||document.body;
    if(snow.parentNode!==parent) parent.append(snow);
    const amount = reduced.matches?0:Math.max(16,Math.min(108,Math.round(innerWidth*innerHeight/14750)));
    while(snow.childElementCount>amount)snow.lastElementChild.remove();
    for(let i=snow.childElementCount;i<amount;i++){
      const flake=document.createElement('i');
      flake.style.cssText='left:'+((i*61.803+2)%100)+'%;--size:'+(1+i%4*.38)+'px;--drift:'+((i*31%85)-42)+'px;animation-duration:'+(13+i*7%11)+'s;animation-delay:-'+(i*8.61%23)+'s';
      snow.append(flake);
    }
    pause();
  }
  let pendingVideo=null;
  function pause(){
    const paused=document.hidden || root.classList.contains('cdq-workspace-reader-open');
    for (const el of [stage,snow]) el?.toggleAttribute('data-winter-paused',paused);
    // Sur WebView, déplacer la bannière ou revenir du lecteur peut interrompre la lecture.
    const video=stage?.querySelector('video');
    if(!video)return;
    if(paused||!stage.isConnected||!observed.has(stage.parentNode)||outside.has(stage.parentNode)||!stage.clientWidth||!stage.clientHeight){
      if(!video.paused)video.pause();
      return;
    }
    if(video.paused&&!video.error&&pendingVideo!==video){
      pendingVideo=video;
      video.play().catch(()=>{}).finally(()=>{if(pendingVideo===video)pendingVideo=null;});
    }
  }
  const changes=new MutationObserver(records=>{
    for(const r of records) {
      if(r.type==='attributes' || !stage.isConnected) return schedule();
      for(const n of [...r.addedNodes,...r.removedNodes]){
        if(n.nodeType===1 && (n.matches(target) || n.querySelector(target))) return schedule();
      }
    }
  });
  function update(){
    const next=media.matches && root.dataset.cdqSeason==='christmas';
    if (active===next) { if(active){pause();schedule();}return; }
    active=next;
    if(!active){
      cancelAnimationFrame(token);pending=false;
      changes.disconnect();visible.disconnect();sizes.disconnect();stageSize.disconnect();observed.clear();outside.clear();
      const video=stage.querySelector('video');
      if(video){video.pause();video.removeAttribute('src');video.load();}
      pendingVideo=null;
      stop?.();stage.remove();snow.remove();stage=snow=stop=null;
      delete root.dataset.cdqBannerVideo;
      return;
    }
    // Bannière Noël v6 (2026-12-21) : la vidéo remplace ENTIÈREMENT la scène en
    // couches (rives/lac, lumières, reflet, étoile, canevas motion). Un seul
    // actif de bannière, aucune superposition. Voir winter.css, bloc v6.
    stage=make(null,'cdq-winter-view');
    stage.classList.add('cdq-winter-video-mode');
    root.dataset.cdqBannerVideo='v6';
    const video=document.createElement('video');
    video.className='cdq-winter-video';
    video.src=base+(mobile?'banner-noel-android.mp4':'banner-noel-pc.mp4');
    video.autoplay=false;video.muted=true;video.loop=true;video.playsInline=true;video.preload='auto';
    video.setAttribute('aria-hidden','true');
    stage.append(video);
    stageSize.observe(stage);
    snow=make(document.body,'cdq-fine-snow');
    changes.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','data-scene-mounted']});
    place();
  }
  new MutationObserver(update).observe(root,{attributes:true,attributeFilter:['class','data-cdq-season','data-cdq-pc-scene','data-cdq-workspace']});
  media.addEventListener('change',update);
  reduced.addEventListener('change',schedule);
  document.addEventListener('visibilitychange',update);
  document.addEventListener('pointerup',()=>{if(active&&stage?.querySelector('video')?.paused)pause();},{passive:true});
  for(const event of ['pageshow','resize'])window.addEventListener(event,update);
  update();
})();
