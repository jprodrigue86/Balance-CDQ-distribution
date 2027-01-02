// Both the silk and its travellers use the same quadratic curves in CSS pixels.
const NS='http://www.w3.org/2000/svg';
const spiderArt=new URL('./assets/themes/scenes-3000/spider.webp',import.meta.url).href;
function svg(tag,attrs,parent){
  const el=document.createElementNS(NS,tag);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
  parent.append(el);return el;
}
const selectors=['#cdqV19OfflineStatus','#clientNoteButton','#clientPhotoButton','#cdqClientPortalButton20261028',
  '#cdqClientActionsV2640>[data-client-folder]','#cdqClientActionsV2640>[data-client-list]','#cdqClientActionsV2640>[data-client-report]'];
function lerp(a,b,t){return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};}
function at(edge,t){return lerp(lerp(edge.a,edge.c,t),lerp(edge.c,edge.b,t),t);}
function weave(layer,nodes,pairs,fans){
  const edges=[];
  for(const [from,to,sag] of pairs){
    const a=nodes[from],b=nodes[to];if(!a||!b)continue;
    const c=lerp(a,b,.5);c.y+=sag ?? Math.min(14,Math.abs(a.x-b.x)*.16);
    const edge={from,to,a,b,c,length:Math.max(2,Math.hypot(b.x-a.x,b.y-a.y))};
    edges.push(edge);
    svg('path',{d:'M'+a.x+' '+a.y+' Q'+c.x+' '+c.y+' '+b.x+' '+b.y},layer);
  }
  for(const panel of fans){
    svg('image',{href:new URL('./assets/themes/home-3003/silk-'+panel.art+'.webp',import.meta.url).href,
      x:panel.x,y:panel.y,width:panel.width,height:panel.height,preserveAspectRatio:'none',class:'reference-silk'},layer);
  }
  return edges;
}
// Measure the space between the page title and its controls. Silk follows
// the divider and the two outer margins, leaving the contents free.
function pageLayout(el) {
  const shells = '#deadline-panel[open],.cdq-workspace-page,#cdqInventoryModernV2592,#cdqInvoicePageV2590,#cdqCalibrationDialogV2565,#cdqSettingsModalV2294,#cdqReportOverlayV2578';
  const modal = [...document.querySelectorAll('dialog[open]')].at(-1);
  const visible = e => e.getClientRects().length && getComputedStyle(e).visibility === 'visible';
  const overlays = [...document.querySelectorAll('.modal-overlay,[role="dialog"][aria-modal="true"]')].filter(visible);
  if (!modal && !overlays.length && !document.documentElement.classList.contains('cdq-workspace-open') &&
      !document.querySelector('#deadline-panel[open]')) return null;
  const pages = [...document.querySelectorAll(shells)].filter(visible);
  const headerBottom = document.querySelector('#appHeader').getBoundingClientRect().bottom;
  const hit = document.elementFromPoint(innerWidth / 2, Math.min(innerHeight - 1, Math.max(0, headerBottom + 22)));
  const page = modal || overlays.at(-1) || hit?.closest(shells) || pages.at(-1);
  if (!page || !visible(page)) return null;
  const bounds = page.getBoundingClientRect();
  const heading = [...page.querySelectorAll('header,.cdq-workspace-head,.cdq-cal-head,.deadline-head,.cdq-im-top,.cdq-settings-head-v2967,.cdq-invoice-title,[data-cdq-heading-layout-v2675],h1,h2')].find(visible);
  const top = Math.max(0, bounds.top, Math.min(heading?.getBoundingClientRect().bottom ?? bounds.top + 12, innerHeight) - 8);
  const left = Math.max(0, bounds.left), right = Math.min(innerWidth, bounds.right);
  const width = right - left;
  const dock = document.querySelector('.bottom-nav')?.getBoundingClientRect();
  const available = Math.min(bounds.bottom, dock?.top > top ? dock.top : innerHeight, innerHeight) - top;
  if (width < 100 || available < 18) return null;
  const height = Math.min(available, Math.max(160,width*.77));
  const edge = Math.min(7,width*.018);
  const nodes = {
    left:{x:edge*.7,y:height*.91}, fork:{x:edge+2,y:9}, a:{x:width*.17,y:4},
    middle:{x:width*.49,y:5}, b:{x:width*.81,y:3}, corner:{x:width-edge,y:8},
    right:{x:width-edge*.55,y:height*.74}
  };
  const pairs = [['left','fork',0],['fork','a',5],['a','middle',4],
                 ['middle','b',5],['b','corner',3],['corner','right',0]];
  const fans = [];
  // Build irregular radial webs on the same graph that the spiders travel.
  // Heights fall away quickly towards the text. The long outermost spokes
  // stay in the application gutter, clear of labels and editable controls.
  function fan(origin,sign,span,depth,vertical=1) {
    const center=nodes[origin];
    const rays=[[1,0],[.79,.10],[.52,.19],[.28,.33],[.15,.52],[.055,.73],[0,1]];
    let last=[];
    for(let tier=1;tier<=4;tier++){
      const row=[],t=tier/4;
      for(let i=0;i<rays.length;i++){
        const [dx,dy]=rays[i],key=origin+'-'+i+'-'+tier;
        nodes[key]={x:center.x+sign*dx*span*t,y:center.y+vertical*dy*depth*t};
        pairs.push([tier===1?origin:last[i],key,0]);
        if(i)pairs.push([row[i-1],key,vertical*(.4+t*1.6)]);
        row.push(key);
      }
      last=row;
    }
  }
  fan('fork',1,Math.min(62,width*.15),Math.min(62,height*.37));
  fan('corner',-1,Math.min(44,width*.11),Math.min(40,height*.27));
  const groups=page.querySelectorAll('.cdq-workspace-card,.cdq-settings-card,.cdq-invoice-panel,.cdq-cal-card,.cdq-im-card,.deadline-bands');
  for(const group of groups){
    const r=group.getBoundingClientRect(), seam=r.top-top-4;
    if(!r.width || seam<36 || seam>height-14 ||r.width<width*.66)continue;
    nodes.junction={x:edge*.72,y:seam};
    nodes.inner={x:width*.20,y:seam};
    pairs.push(['fork','junction',0],['junction','inner',2],['junction','left',0]);
    fan('junction',1,Math.min(46,width*.12),Math.min(44,seam-8),-1);
    break;
  }
  // A settings sheet paints above the workspace. Keep the silk inside
  // that sheet's stacking context and below any later confirmation dialog.
  const parent = modal || page.closest('.modal-overlay,[aria-modal="true"],#cdqSettingsModalV2294') || document.body;
  if(el.parentNode !== parent) parent.append(el);
  return {left,top,width,height,nodes,pairs,fans};
}

function mapLayout(kind){
  const dock=kind==='dock',nav=document.querySelector('.bottom-nav');
  const buttons=dock?[...(nav?.querySelectorAll('.bottom-nav-item')||[])].filter(b=>b.offsetWidth):selectors.map(s=>document.querySelector(s));
  if(buttons.length<2||buttons.some(b=>!b?.offsetWidth))return null;
  const cells=buttons.map(b=>b.getBoundingClientRect());
  const left=dock?nav.getBoundingClientRect().left:Math.min(...cells.map(r=>r.left));
  const right=dock?nav.getBoundingClientRect().right:Math.max(...cells.map(r=>r.right));
  const top=Math.min(...cells.map(r=>r.top)),bottom=Math.max(...cells.map(r=>r.bottom));
  const nodes={};const pairs=[],fans=[];
  function point(key,i,x,y){const r=cells[i];nodes[key]={x:r.left-left+x*r.width,y:r.top-top+y*r.height};}
  if(!dock){
    // A separate scale-foot anchor keeps every line below the two pans.
    const points=[[.34,.19],[.33,.18],[.34,.19],[.27,.29],[.28,.18],[.31,.84],[.29,.20]];
    points.forEach(([x,y],i)=>point(i,i,x,y));
    const scale=(right-left)/709;
    point('left',0,.28,1.08);point('right',3,.52,1.03);point('fork',2,.34,.81);
    point('skirt',5,.18,.91);point('case',4,.32,.79);point('pdf',6,.26,.74);
    for(const [a,b,bend] of [[0,1,26],[1,2,48],[2,3,37],[0,'left',8],['left',4,2],[4,'case',0],['case','skirt',31],['skirt',5,12],[5,'pdf',47],['pdf',6,0],[1,'skirt',6],[2,'fork',8],['fork',5,37],['fork','right',52],['right',6,8],[3,'right',14]]){
      pairs.push([a,b,bend*scale]);
    }
    fans.push({art:'actions',x:0,y:0,width:right-left,height:bottom-top});
  }else{
    // Horizontal scrolling shows a sliding window onto the same continuous silk.
    const order=buttons.map((b,i)=>({b,i})).sort((a,b)=>cells[a.i].left-cells[b.i].left);
    order.forEach(({b,i},j)=>{
      const id=b.dataset.workspaceRoute||b.dataset.cdqNavKey||b.textContent.trim()||String(i);
      point(id,i,.43,.14+(j%3)*.026);
      if(j){
        const prev=order[j-1].id;
        if([prev,id].includes('calibration')&&[prev,id].includes('dossier')){
          nodes.drop=lerp(nodes[prev],nodes[id],.52);nodes.drop.y+=3;
          pairs.push([prev,'drop'],['drop',id]);
        }else pairs.push([prev,id]);
      }
      order[j].id=id;
      if(j%6===0){
        const last=order[Math.min(j+5,order.length-1)].i;
        const cell=cells[i];
        const span=cells[last].right-cell.left;
        fans.push({art:'dock',x:cell.left-left,y:cell.top-top,width:span,height:cell.height});
      }
    });
  }
  return {left,top,width:right-left,height:bottom-top,nodes,pairs,fans};
}
function nextEdge(w,graph){
  let options=graph.edges.filter(e=>String(e.from)===w.node||String(e.to)===w.node);
  if(options.length>1)options=options.filter(e=>e!==w.edge);
  w.edge=options[Math.floor(Math.random()*options.length)];
  w.back=String(w.edge.to)===w.node;w.t=0;
}
export function createWeb(kind){
  const el=svg('svg',{'aria-hidden':'true',focusable:'false',class:'cdq-silk-network','data-net':kind},document.body);
  const strands=svg('g',{class:'silk-strands'},el);
  const travelers=svg('g',{},el);
  let layoutKey='',graph=null,walkers=[],lastTime=null;
  function layout(){
    const dialogOpen=!!document.querySelector('dialog[open],.modal-overlay[style*="display: flex"]');
    const blocked=document.documentElement.classList.contains('cdq-workspace-reader-open')||
      (kind==='actions'&&(dialogOpen||document.documentElement.classList.contains('cdq-workspace-open')));
    const l=blocked?null:kind==='page'?pageLayout(el):mapLayout(kind);
    el.style.display=l?'block':'none';
    if(!l){lastTime=null;return;}
    Object.assign(el.style,{left:l.left+'px',top:l.top+'px',width:l.width+'px',height:l.height+'px'});
    const stamp=JSON.stringify(l.nodes);
    if(stamp===layoutKey)return;layoutKey=stamp;
    strands.replaceChildren();graph={edges:weave(strands,l.nodes,l.pairs,l.fans)};
    if(!graph.edges.length)return;
    const old=walkers;walkers=[];travelers.replaceChildren();
    const starts=kind==='page'?['fork','corner']:kind==='actions'?[1,6]:[graph.edges[0].from,l.nodes.drop?'drop':graph.edges[Math.floor(graph.edges.length/3)].from,graph.edges[Math.floor(graph.edges.length*.4)].to];
    for(const [i,origin] of starts.entries()){
      const prior=old[i];const keep=prior&&l.nodes[prior.node];
      const node=String(keep?prior.node:origin);
      const group=svg('g',{'data-walker':i},travelers);
      const line=svg('line',{class:'silk-dragline'},group);
      const size=kind==='actions'?13:12;
      const art=svg('image',{href:spiderArt,x:-size/2,y:-size*.35,width:size,height:size*.7},group);
      const w={group,line,art,node,speed:prior?.speed||12+Math.random()*7,t:0,wait:0,drop:node==='drop'?0:null};
      nextEdge(w,graph);
      if(keep&&prior.edge){
        const same=graph.edges.find(e=>e.from===prior.edge.from&&e.to===prior.edge.to);
        if(same)Object.assign(w,{edge:same,back:prior.back,t:prior.t,drop:prior.drop,wait:prior.wait});
      }
      walkers.push(w);
    }
  }
  function paint(time){
    if(!graph||el.style.display==='none')return;
    const dt=lastTime===null?0:Math.max(0,Math.min(.20,(time-lastTime)/1000));lastTime=time;
    for(const w of walkers){
      let fall=0;
      if(w.drop!==null){
        w.drop+=dt;fall=17*Math.sin(Math.PI*Math.min(1,w.drop/4.8))**2;
        if(w.drop>=4.8)w.drop=null;
      }else if(w.wait>0)w.wait-=dt;
      else{
        w.t+=dt*w.speed/w.edge.length;
        if(w.t>=1){
          w.node=String(w.back?w.edge.from:w.edge.to);nextEdge(w,graph);
          w.wait=Math.random()*1.1;if(w.node==='drop')w.drop=0;
        }
      }
      const t=w.back?1-w.t:w.t,p=at(w.edge,t);
      const tangent=lerp({x:w.edge.c.x-w.edge.a.x,y:w.edge.c.y-w.edge.a.y},{x:w.edge.b.x-w.edge.c.x,y:w.edge.b.y-w.edge.c.y},t);
      const angle=Math.atan2(tangent.y,tangent.x)*180/Math.PI+(w.back?90:-90);
      w.group.setAttribute('transform','translate('+p.x+' '+p.y+')');
      w.line.setAttribute('y2',fall);
      w.art.setAttribute('transform','translate(0 '+fall+') rotate('+(w.drop!==null?0:angle)+')');
      w.group.dataset.edge=w.edge.from+'-'+w.edge.to;
    }
  }
  return {layout,paint,remove:()=>el.remove()};
}
