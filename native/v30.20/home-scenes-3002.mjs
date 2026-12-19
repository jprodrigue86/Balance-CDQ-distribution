import './season-controls-3005.mjs';
import {createWeb} from './home-webs-3002.mjs';
import {walk} from './season-walk-3001.mjs';
const root=document.documentElement;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let scene=null,update=0,frame=0,last=0,elapsed=0;
const make=(tag,cls,parent)=>{const el=document.createElement(tag);el.className=cls;el.setAttribute('aria-hidden','true');parent.append(el);return el;};
const panes=[[16.784,30.201,.987,7.383],[17.489,29.53,1.551,8.725],[11.848,41.611,1.269,8.725],[13.822,42.282,1.41,8.725],[14.104,55.705,2.398,14.094],[11.283,57.718,1.128,8.054],[18.477,55.034,.987,6.711]];
const colors=['#ff515e','#65e48a','#6babff'];
function dressIce(layer){
  // Work on alpha edges of the actual icon. A small offset rim gives the
  // metal its ice glaze without replacing a book, scale, pencil or skull.
  const defs=document.createElementNS('http://www.w3.org/2000/svg','svg');
  defs.setAttribute('width','0');defs.setAttribute('height','0');defs.setAttribute('aria-hidden','true');
  defs.style.cssText='position:absolute;pointer-events:none';
  defs.innerHTML='<defs><filter id="cdqGlaze3002" x="-14%" y="-14%" width="128%" height="135%" color-interpolation-filters="sRGB"><feMorphology in="SourceAlpha" operator="dilate" radius=".72" result="shell"/><feOffset in="shell" dy="1.3" result="under"/><feComposite in="under" in2="SourceAlpha" operator="out" result="edge"/><feFlood flood-color="#a8eaff"/><feComposite in2="edge" operator="in" result="rim"/><feSpecularLighting in="SourceAlpha" surfaceScale="2.5" specularConstant=".65" specularExponent="12" lighting-color="#d1f2ff" result="glint"><feDistantLight azimuth="212" elevation="42"/></feSpecularLighting><feComposite in="glint" in2="SourceAlpha" operator="in" result="highlight"/><feMerge><feMergeNode in="rim"/><feMergeNode in="SourceGraphic"/></feMerge><feBlend in2="highlight" mode="screen"/></filter></defs>';
  layer.append(defs);
}
function dressing(layer,theme){
  if(theme==='christmas'){
    dressIce(layer);
    for(const name of ['aurora','smoke','lamp'])make('i','cdq-scene-'+name,layer);
  }else{
    make('i','cdq-scene-spider',layer);
    make('i','cdq-apparition',layer).hidden=true;
    make('i','cdq-scene-pumpkin',layer);
    for(const [i,box] of panes.entries()){
      const w=make('i','cdq-scene-window',layer);
      const [left,top,width,height]=box.map(v=>v+'%');
      Object.assign(w.style,{left,top,width,height,backgroundImage:'url('+new URL('./assets/themes/home-3002/window-'+i+'.webp',import.meta.url)+')'});
    }
    for(let i=0;i<3;i++){const leaf=make('i','cdq-wind-leaf',layer);leaf.style.setProperty('--start',(-i*4.7)+'s');leaf.style.setProperty('--duration',(9+i*2.3)+'s');}
  }
}
function dispose(){
  cancelAnimationFrame(frame);frame=0;last=0;
  if(!scene)return;
  scene.webs.forEach(web=>web.remove());scene.resize?.disconnect();scene.upper?.parentNode?.removeAttribute('data-scene-mounted');
  for(const node of [scene.upper,scene.weather,scene.backing])node?.remove();scene=null;
}
function position(){
  if(!scene)return;
  if(scene.weather)scene.weather.hidden=!!document.querySelector('#viewer,#readerTop,#cdqReaderFrame:not([hidden]),#cdqOfflineSheetViewerV2863,.modal-overlay[style*="display: flex"]')||root.classList.contains('cdq-workspace-reader-open')||['invoices','inventory'].includes(root.dataset.cdqWorkspace);
  const header=scene.upper.parentElement.getBoundingClientRect();
  const menuTop=Math.max(0,Math.ceil(header.bottom))+'px';
  if(root.style.getPropertyValue('--cdq-season-page-top')!==menuTop)root.style.setProperty('--cdq-season-page-top',menuTop);
  scene.lights=[...document.querySelectorAll('.brand-footer .cdq-christmas-light-2991')];
  scene.webs.forEach(web=>web.layout());
  scene.upperSize=[scene.upper.clientWidth,scene.upper.clientHeight];
}
// Lamps retain their own schedules. A flicker is followed by darkness.
function illuminate(now,items,isWindow){
  for(const el of items){
    let lamp=scene.lampStates.get(el);
    if(!lamp){lamp={next:0,level:Math.floor(Math.random()*(isWindow?2:3))};scene.lampStates.set(el,lamp);}
    if(now<lamp.next)continue;
    if(isWindow){
      lamp.level=lamp.flicker?0:1-lamp.level;
      lamp.flicker=lamp.level===1 && Math.random()<.22;
      el.classList.toggle('cdq-flicker',lamp.flicker);
      el.style.opacity=String(lamp.level);
    }else{
      lamp.level=(lamp.level+1+Math.floor(Math.random()*2))%3;
      el.style.setProperty('--bulb',colors[lamp.level]);
    }
    lamp.next=now+(lamp.flicker?750:1600+Math.random()*5200);
  }
}
function haunt(now){
  const ghost=scene.ghost;
  const phase=(now/24500+.09)%1;
  const t=(1-Math.cos(phase*2*Math.PI))/2;
  ghost.hidden=false;
  ghost.style.left=(75-64*t)+'%';
  ghost.style.top=(43+20*Math.sin(t*Math.PI)-6*t+2*Math.sin(now/830))+'%';
  ghost.style.opacity=String(.89-.16*Math.sin(t*Math.PI));
  ghost.style.transform='scaleX('+(phase<.5?1:-1)+')';
  ghost.dataset.form=phase<.5?'vers-maison':'vers-arbre';
  illuminate(now,scene.windows,true);
}
function paint(now){
  frame=0;if(!scene||document.hidden)return;
  if(last && !reduced.matches)elapsed+=Math.min(now-last,200);
  last=reduced.matches?0:now;
  scene.webs.forEach(web=>web.paint(elapsed));
  for(const actor of scene.actors){
    let progress=(elapsed/1000/actor.period+actor.offset)%1;
    const [width,height]=scene.upperSize;
    let y=0;
    if(actor.name==='buck'){
      const phase=progress;
      const beforeSnowman=.754-.022-actor.el.offsetWidth/(2*Math.max(1,width));
      const stops=[[0,-.075],[.17,.18],[.32,.18],[.71,beforeSnowman],[.85,beforeSnowman],[1,1.015]];
      const end=stops.findIndex(([time])=>time>phase);
      const [t0,x0]=stops[end-1], [t1,x1]=stops[end];
      const segment=(phase-t0)/(t1-t0);
      // Ease into and out of a stop, keeping the middle of a long walk steady.
      const ease=segment-Math.sin(segment*2*Math.PI)*.095;
      const center=x0+(x1-x0)*ease;
      const grazing=x0===x1;
      actor.el.dataset.stop=grazing?(end===2?'house':'snowman'):'';
      actor.el.toggleAttribute('data-resting',grazing||reduced.matches);
      const tilt=grazing?Math.min(1,segment*7,(1-segment)*7)*(39+4*Math.sin(segment*15)):0;
      actor.el.style.setProperty('--graze',tilt+'deg');
      const amplitude=grazing?0:Math.min(1,segment*10,(1-segment)*10);
      walk(actor.legs,center*width*302/Math.max(1,actor.el.offsetWidth),amplitude);
      actor.el.style.transform='translate3d('+(center*width-actor.el.offsetWidth/2)+'px,'+(height*.69)+'px,0)';
      continue;
    }else if(actor.name.startsWith('bat')){
      const n=Number(actor.name.slice(-1));
      const u=progress;
      const cycle=Math.floor(elapsed/1000/actor.period+actor.offset);
      const rightward=(cycle+n)%3!==1;
      const bearing=rightward?1:-1;
      const wave=Math.sin(Math.PI*u);
      const course=u+.045*wave*Math.sin(9*u+n);
      progress=rightward?course:1-course;
      const glide=2*Math.PI*u+n+cycle*.81;
      y=.22+wave*(.16*Math.sin(glide)+.09*Math.sin(2.7*glide+n));
      const depth=.36+1.35*Math.pow(.5+.5*Math.sin(glide-.9),1.4);
      const angle=bearing*(14*Math.cos(glide)+9*Math.cos(2.7*glide+n));
      const x=(-.15+1.30*progress)*width;
      // The third bat periodically lands under the branch, folds its wings and
      // takes off again. Blending into its normal flight keeps entry continuous.
      let perch=0;
      if(n===3 && rightward && u>.57 && u<.94){
        const blend=Math.min(1,(u-.57)/.13,(.94-u)/.10);
        perch=blend*blend*(3-2*blend);
      }
      const mix=(a,b)=>a+(b-a)*perch;
      actor.el.dataset.perched=String(perch>.98);
      actor.el.style.transform='translate3d('+mix(x,.824*width)+'px,'+mix(height*y,height*.12)+'px,0) rotate('+mix(angle,172)+'deg) scale('+mix(depth,.72)+')';
      actor.el.firstElementChild.style.transform='scaleX('+bearing+')';
      const beat=.5+.5*Math.sin(elapsed/(85+n*8)+n+.4*Math.sin(glide));
      actor.el.style.setProperty('--wing-reach',mix(.42+.58*beat,.18));
      actor.el.style.setProperty('--wing-rise',mix(20-40*beat,-46)+'deg');
      continue;
    }else {
      const distance=.19;
      const x=-distance+(1+distance)*progress;
      y=.055+.055*Math.sin((x-.86)*7);
      actor.el.style.transform='translate3d('+(x*width)+'px,'+(height*y)+'px,0)';
    }
  }
  if(scene.theme==='halloween')haunt(elapsed);else illuminate(elapsed,scene.lights,false);
  if(!reduced.matches)frame=requestAnimationFrame(paint);
}
function synchronize(){
  update=0;const theme=root.dataset.cdqSeason,header=document.getElementById('appHeader');
  if(!['christmas','halloween'].includes(theme)||!header){dispose();return;}
  if(!scene||scene.theme!==theme||scene.upper.parentElement!==header){
    dispose();elapsed=0;
    const upper=make('div','cdq-landscape-3000',header);header.dataset.sceneMounted=theme;
    const logo=make('img','cdq-official-logo-3000',upper);
    logo.alt='';logo.src=new URL('./assets/material-v2799/logo.png',import.meta.url).href;
    dressing(upper,theme);
    const weather=theme==='christmas'?make('div','cdq-weather-3000',document.body):null;
    if(weather)for(let i=0;i<20;i++){
      const f=make('i','',weather);for(const [k,v] of Object.entries({x:((i*43+5)%100)+'%',size:(1+i%3*.65)+'px',fall:(9+i%7)+'s',lag:-(i*2.37)+'s'}))f.style.setProperty('--'+k,v);
    }
    const actors=(theme==='christmas'?[['sleigh',14,.13],['buck',32,.19]]:[['bat1',11,.16],['bat2',16,.74],['bat3',18,1.32]]).map(([name,period,offset])=>{const el=make('i','cdq-scenic-actor',upper);el.dataset.actor=name;
      if(name.startsWith('bat')){
        const wings=make('b','cdq-bat-wings',el);
        for(const part of ['left','right','body'])make('i','bat-'+part,wings);
      }
      if(name==='buck'){make('b','cdq-buck-body',el);for(let leg=0;leg<4;leg++){const joint=make('b','cdq-buck-leg',el);make('i','buck-upper',joint);make('i','buck-lower',joint);}make('b','cdq-buck-head',el);}
      return {name,period,offset,el,legs:[...el.querySelectorAll('.cdq-buck-leg')]};});
    const webs=theme==='halloween'?['actions','dock','page'].map(createWeb):[];
    const backing=make('div','cdq-season-underlay',document.body);
    scene={theme,upper,weather,actors,webs,backing,lights:[],lampStates:new WeakMap(),ghost:upper.querySelector('.cdq-apparition'),windows:[...upper.querySelectorAll('.cdq-scene-window')],resize:new ResizeObserver(queue)};
    for(const el of [header,document.querySelector('.brand-footer'),document.querySelector('.bottom-nav'),document.getElementById('filesContainer'),document.querySelector('#cdqSendPendingOpenV20261112')])if(el)scene.resize.observe(el);
  }
  position();
  const pinching=root.classList.contains('cdq-workspace-reader-open');
  root.toggleAttribute('data-scene-paused',document.hidden||reduced.matches||pinching);
  if(pinching){cancelAnimationFrame(frame);frame=0;last=0;return;}
  if(!document.hidden && (!frame||reduced.matches)){cancelAnimationFrame(frame);frame=0;paint(performance.now());}
}
function queue(){if(!update)update=requestAnimationFrame(synchronize);}
new MutationObserver(queue).observe(root,{attributes:true,attributeFilter:['data-cdq-season','data-cdq-workspace','class','data-cdq-reader-pinching']});
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;last=0;root.setAttribute('data-scene-paused','');}else queue();});
for(const type of ['scroll','click','close','toggle'])document.addEventListener(type,()=>{if(scene)queue();},{capture:true,passive:true});
addEventListener('resize',queue,{passive:true});addEventListener('pageshow',queue);addEventListener('pagehide',dispose);reduced.addEventListener('change',queue);queue();
