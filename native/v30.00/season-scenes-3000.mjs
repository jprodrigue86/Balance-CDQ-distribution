const root=document.documentElement;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let scene=null,update=0,frame=0,last=0,elapsed=0;
const make=(tag,cls,parent)=>{const el=document.createElement(tag);el.className=cls;el.setAttribute('aria-hidden','true');parent.append(el);return el;};
function dressing(layer,theme,lower){
  if(theme==='christmas'){
    for(const name of ['aurora','smoke','lamp'])make('i','cdq-scene-'+name,layer);
  }else{
    make('i','cdq-scene-spider',layer);
    make('i',lower?'cdq-scene-shadow':'cdq-scene-pumpkin',layer);
    for(const [i,x] of (lower?[61.7,65,70]:[10.2,12,13.2]).entries()){
      const w=make('i','cdq-scene-window',layer);
      Object.assign(w.style,{left:x+'%',top:(lower?51+i%2*3:73+i%2*4)+'%'});
      w.style.setProperty('--period',(9.1+i*4.3+(lower?2.6:0))+'s');w.style.setProperty('--delay',(-i*3.2-(lower?4.4:0))+'s');
    }
  }
}
function dispose(){
  cancelAnimationFrame(frame);frame=0;last=0;
  if(!scene)return;
  scene.resize?.disconnect();scene.upper?.parentNode?.removeAttribute('data-scene-mounted');
  for(const node of [scene.upper,scene.lower,scene.weather])node?.remove();scene=null;
}
function position(){
  if(!scene)return;
  const footer=document.querySelector('.brand-footer'),nav=document.querySelector('.bottom-nav');
  const top=footer?.getBoundingClientRect().bottom||0,bottom=nav?.getBoundingClientRect().top||innerHeight;
  const home=!!footer?.getClientRects().length && getComputedStyle(footer).visibility==='visible' && top>0 &&
    !root.matches('.cdq-workspace-open,.cdq-workspace-reader-open') && !document.querySelector('dialog[open]') && ![...document.querySelectorAll('.modal-overlay')].some(e=>e.getClientRects().length && getComputedStyle(e).visibility==='visible');
  if(scene.lower){scene.lower.hidden=!home||bottom-top<28;scene.lower.style.top=top+'px';scene.lower.style.height=Math.max(0,bottom-top)+'px';}
  if(scene.weather)scene.weather.hidden=!!document.querySelector('#viewer,#readerTop,#cdqReaderFrame:not([hidden]),#cdqOfflineSheetViewerV2863,.modal-overlay[style*="display: flex"]')||root.classList.contains('cdq-workspace-reader-open')||['invoices','inventory'].includes(root.dataset.cdqWorkspace);
  scene.upperSize=[scene.upper.clientWidth,scene.upper.clientHeight];scene.lowerSize=scene.lower?[scene.lower.clientWidth,scene.lower.clientHeight]:[0,0];
}
function paint(now){
  frame=0;if(!scene||document.hidden)return;
  if(last && now-last<40 && !reduced.matches){frame=requestAnimationFrame(paint);return;}
  if(last)elapsed+=Math.min(now-last,120);last=now;
  for(const actor of scene.actors){
    const t=(elapsed/1000/actor.period+actor.offset)%2;
    const low=t>=1 && scene.lowerSize[1]>0;
    const layer=low?scene.lower:scene.upper;
    if(actor.el.parentElement!==layer)layer.append(actor.el);
    const [width,height]=low?scene.lowerSize:scene.upperSize;
    let progress=t%1, y=.05,scale=1,angle=0;
    if(actor.name==='buck'){
      progress=progress<.37?progress*.99:progress<.47?.3663:.3663+(progress-.47)*1.196;
      const moving=(t%1<.37||t%1>.47)&&!reduced.matches;
      actor.el.toggleAttribute('data-resting',!moving);
      y=(low?.75:.69)+(moving?.011*Math.sin(elapsed/130):0);angle=moving?1.8*Math.sin(elapsed/160):0;
    }else if(actor.name.startsWith('bat')){
      const perch=progress>.38&&progress<.58;
      progress=progress<.38?progress*1.68:perch?.6384:.6384+(progress-.58)*.861;
      y=perch?.055:.12+.11*Math.sin(progress*15+actor.offset);scale=perch?.38:.7+.29*Math.sin(elapsed/100);angle=perch?177:9*Math.sin(progress*16);
    }else y=.08+.07*Math.sin(progress*8);
    const actorWidth=width*(actor.name==='sleigh'?.25:actor.name==='buck'?.11:.07);
    actor.el.style.transform='translate3d('+(-actorWidth+(width+actorWidth)*progress)+'px,'+(height*y)+'px,0) rotate('+angle+'deg) scaleY('+scale+')';
  }
  if(!reduced.matches)frame=requestAnimationFrame(paint);
}
function synchronize(){
  update=0;const theme=root.dataset.cdqSeason,header=document.getElementById('appHeader');
  if(!['christmas','halloween'].includes(theme)||!header){dispose();return;}
  if(!scene||scene.theme!==theme||scene.upper.parentElement!==header){
    dispose();elapsed=0;
    const upper=make('div','cdq-landscape-3000',header);header.dataset.sceneMounted=theme;
    const lower=document.querySelector('.brand-footer')?make('div','cdq-landscape-3000 cdq-lower-3000',document.body):null;
    const logo=make('img','cdq-official-logo-3000',upper);
    logo.alt='';logo.src=new URL('./assets/material-v2799/logo.png',import.meta.url).href;
    dressing(upper,theme,false);if(lower)dressing(lower,theme,true);
    const weather=theme==='christmas'?make('div','cdq-weather-3000',document.body):null;
    if(weather)for(let i=0;i<20;i++){
      const f=make('i','',weather);for(const [k,v] of Object.entries({x:((i*43+5)%100)+'%',size:(1+i%3*.65)+'px',fall:(9+i%7)+'s',lag:-(i*2.37)+'s'}))f.style.setProperty('--'+k,v);
    }
    const actors=(theme==='christmas'?[['sleigh',14,.13],['buck',22,.29]]:[['bat1',11,.16],['bat2',16,.74],['bat3',18,1.32]]).map(([name,period,offset])=>{const el=make('i','cdq-scenic-actor',upper);el.dataset.actor=name;
      if(name==='buck'){make('b','cdq-buck-body',el);for(let leg=0;leg<4;leg++)make('b','cdq-buck-leg',el);}
      return {name,period,offset,el};});
    scene={theme,upper,lower,weather,actors,resize:new ResizeObserver(queue)};
    for(const el of [header,document.querySelector('.brand-footer'),document.querySelector('.bottom-nav'),document.querySelector('#cdqSendPendingOpenV20261112')])if(el)scene.resize.observe(el);
  }
  position();cancelAnimationFrame(frame);frame=0;last=0;
  root.toggleAttribute('data-scene-paused',document.hidden||reduced.matches);
  if(!document.hidden)paint(performance.now());
}
function queue(){if(!update)update=requestAnimationFrame(synchronize);}
new MutationObserver(queue).observe(root,{attributes:true,attributeFilter:['data-cdq-season','data-cdq-workspace','class']});
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;last=0;root.setAttribute('data-scene-paused','');}else queue();});
for(const type of ['scroll','click','close','toggle'])document.addEventListener(type,()=>{if(scene)queue();},{capture:true,passive:true});
addEventListener('resize',queue,{passive:true});addEventListener('pageshow',queue);addEventListener('pagehide',dispose);reduced.addEventListener('change',queue);queue();
