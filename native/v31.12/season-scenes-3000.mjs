import {createWeb} from './season-webs-3001.mjs';
import {walk} from './season-walk-3001.mjs';
const root=document.documentElement;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let scene=null,update=0,frame=0,last=0,elapsed=0;
const make=(tag,cls,parent)=>{const el=document.createElement(tag);el.className=cls;el.setAttribute('aria-hidden','true');parent.append(el);return el;};
function dressing(layer,theme){
  if(theme==='christmas'){
    for(const name of ['aurora','smoke','lamp'])make('i','cdq-scene-'+name,layer);
  }else{
    make('i','cdq-scene-spider',layer);
    make('i','cdq-apparition',layer).hidden=true;
    make('i','cdq-scene-pumpkin',layer);
    for(const [i,x] of [8.2,11.8,18.1].entries()){
      const w=make('i','cdq-scene-window',layer);
      Object.assign(w.style,{left:x+'%',top:[67,63,42][i]+'%'});
      w.style.setProperty('--period',(9.1+i*4.3)+'s');
      w.style.setProperty('--delay',(-i*3.2)+'s');
    }
  }
}
function dispose(){
  cancelAnimationFrame(frame);frame=0;last=0;
  root.removeAttribute('data-cdq-banner-video');
  if(!scene)return;
  scene.webs.forEach(web=>web.remove());scene.resize?.disconnect();scene.upper?.parentNode?.removeAttribute('data-scene-mounted');
  for(const node of [scene.upper,scene.weather])node?.remove();scene=null;
}
function position(){
  if(!scene)return;
  if(scene.weather)scene.weather.hidden=!!document.querySelector('#viewer,#readerTop,#cdqReaderFrame:not([hidden]),#cdqOfflineSheetViewerV2863,.modal-overlay[style*="display: flex"]')||root.classList.contains('cdq-workspace-reader-open')||['invoices','inventory'].includes(root.dataset.cdqWorkspace);
  scene.webs.forEach(web=>web.layout());
  scene.upperSize=[scene.upper.clientWidth,scene.upper.clientHeight];
  for(const actor of scene.actors)actor.width=actor.el.offsetWidth;
}
// Draw a different apparition and choose a different patch of mist each time.
function haunt(now){
  const ghost=scene.upper.querySelector('.cdq-apparition');
  if(!ghost)return;
  if(reduced.matches){ghost.hidden=true;return;}
  const event=scene.haunt;
  if(now<event.next){ghost.hidden=true;return;}
  if(!event.active){
    event.kind=(event.kind+1+Math.floor(Math.random()*2))%3;
    event.zone=(event.zone+1+Math.floor(Math.random()*3))%4;
    event.x=[.015,.15,.73,.84][event.zone]+Math.random()*.06;
    event.y=.28+Math.random()*.14;
    event.drift=(Math.random()<.5?-1:1)*(.035+Math.random()*.045);
    event.duration=2700+Math.random()*1900;
    event.start=now;event.active=true;
    ghost.style.backgroundPositionX=['0%','50%','100%'][event.kind];
    ghost.dataset.form=String(event.kind);
    ghost.style.width=(event.kind===1?9:7)+Math.random()*2+'%';
  }
  const phase=(now-event.start)/event.duration;
  if(phase>=1){
    ghost.hidden=true;event.active=false;event.next=now+2100+Math.random()*5900;return;
  }
  ghost.hidden=false;
  ghost.style.left=(100*(event.x+phase*event.drift))+'%';
  ghost.style.top=100*(event.y-.035*Math.sin(Math.PI*phase))+'%';
  ghost.style.opacity=String(.76*Math.pow(Math.sin(Math.PI*phase),.8));
  ghost.style.transform='scale('+(.86+.2*phase)+')';
}
function paint(now){
  frame=0;if(!scene||document.hidden)return;
  if(last && !reduced.matches)elapsed+=Math.min(Math.max(0,now-last),48);
  last=reduced.matches?0:now;
  scene.webs.forEach(web=>web.paint(elapsed));
  for(const actor of scene.actors){
    let progress=(elapsed/1000/actor.period+actor.offset)%1;
    const [width,height]=scene.upperSize;
    let y=0;
    if(actor.name==='buck'){
      const phase=progress;
      const stops=[[0,-.075],[.17,.14],[.32,.14],[.71,.84],[.85,.84],[1,1.015]];
      const end=stops.findIndex(([time])=>time>phase);
      const [t0,x0]=stops[end-1], [t1,x1]=stops[end];
      const segment=(phase-t0)/(t1-t0);
      // Ease into and out of a stop, keeping the middle of a long walk steady.
      const ease=segment-Math.sin(segment*2*Math.PI)*.095;
      const center=x0+(x1-x0)*ease;
      const grazing=x0===x1;
      const stop=grazing?(end===2?'house':'snowman'):'';if(actor.el.dataset.stop!==stop)actor.el.dataset.stop=stop;
      actor.el.toggleAttribute('data-resting',grazing||reduced.matches);
      const tilt=grazing?Math.min(1,segment*7,(1-segment)*7)*(39+4*Math.sin(segment*15)):0;
      actor.el.style.setProperty('--graze',tilt+'deg');
      const amplitude=grazing?0:Math.min(1,segment*10,(1-segment)*10);
      walk(actor.legs,center*width*302/Math.max(1,actor.width),amplitude);
      actor.el.style.transform='translate3d('+(center*width-actor.width/2)+'px,'+(height*.69)+'px,0)';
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
  if(scene.theme==='halloween')haunt(elapsed);
  if(!reduced.matches)frame=requestAnimationFrame(paint);
}
function synchronize(){
  update=0;const theme=root.dataset.cdqSeason,header=document.getElementById('appHeader');
  if(!['christmas','halloween'].includes(theme)||!header){dispose();return;}
  if(!scene||scene.theme!==theme||scene.upper.parentElement!==header){
    dispose();elapsed=0;
    const upper=make('div','cdq-landscape-3000',header);header.dataset.sceneMounted=theme;
    // Bannière Noël v6 (2026-12-21) : en christmas, la vidéo remplace ENTIÈREMENT
    // la scène dessinée dans cet en-tête — aucun fond, aucun logo, aucun acteur
    // par-dessus. Un seul actif de bannière, aucune superposition.
    const bannerVideo=theme==='christmas';
    if(bannerVideo){
      root.dataset.cdqBannerVideo='v6';
      const video=document.createElement('video');
      video.className='cdq-banner-video-3030';
      video.src=new URL('./assets/cdq-hiver/'+(root.classList.contains('android')?'banner-noel-android.mp4':'banner-noel-pc.mp4'),import.meta.url).href;
      video.autoplay=true;video.muted=true;video.loop=true;video.playsInline=true;video.preload='auto';
      video.setAttribute('aria-hidden','true');
      upper.append(video);
    }else{
      const logo=make('img','cdq-official-logo-3000',upper);
      logo.alt='';logo.src=new URL('./assets/material-v2799/logo.png',import.meta.url).href;
      dressing(upper,theme);
    }
    const weather=theme==='christmas'?make('div','cdq-weather-3000',document.body):null;
    if(weather)for(let i=0;i<20;i++){
      const f=make('i','',weather);for(const [k,v] of Object.entries({x:((i*43+5)%100)+'%',size:(1+i%3*.65)+'px',fall:(9+i%7)+'s',lag:-(i*2.37)+'s'}))f.style.setProperty('--'+k,v);
    }
    const actors=(theme==='christmas'?[] /* v6 : aucun acteur dessiné, la vidéo porte la scène */ :[['bat1',11,.16],['bat2',16,.74],['bat3',18,1.32]]).map(([name,period,offset])=>{const el=make('i','cdq-scenic-actor',upper);el.dataset.actor=name;
      if(name.startsWith('bat')){
        const wings=make('b','cdq-bat-wings',el);
        for(const part of ['left','right','body'])make('i','bat-'+part,wings);
      }
      if(name==='buck'){make('b','cdq-buck-body',el);for(let leg=0;leg<4;leg++){const joint=make('b','cdq-buck-leg',el);make('i','buck-upper',joint);make('i','buck-lower',joint);}make('b','cdq-buck-head',el);}
      return {name,period,offset,el,legs:[...el.querySelectorAll('.cdq-buck-leg')]};});
    const webs=theme==='halloween'?['actions','dock'].map(createWeb):[];
    scene={theme,upper,weather,actors,webs,haunt:{next:1800,kind:Math.floor(Math.random()*3),zone:Math.floor(Math.random()*4),active:false},resize:new ResizeObserver(queue)};
    for(const el of [header,document.querySelector('.brand-footer'),document.querySelector('.bottom-nav'),document.getElementById('filesContainer'),document.querySelector('#cdqSendPendingOpenV20261112')])if(el)scene.resize.observe(el);
  }
  position();
  root.toggleAttribute('data-scene-paused',document.hidden||reduced.matches);
  if(!document.hidden && (!frame||reduced.matches)){cancelAnimationFrame(frame);frame=0;paint(performance.now());}
}
function queue(){if(!update)update=requestAnimationFrame(synchronize);}
new MutationObserver(queue).observe(root,{attributes:true,attributeFilter:['data-cdq-season','data-cdq-workspace','class']});
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;last=0;root.setAttribute('data-scene-paused','');}else queue();});
for(const type of ['scroll','click','close','toggle'])document.addEventListener(type,()=>{if(scene)queue();},{capture:true,passive:true});
addEventListener('resize',queue,{passive:true});addEventListener('pageshow',queue);addEventListener('pagehide',dispose);reduced.addEventListener('change',queue);queue();
