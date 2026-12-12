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
  for(const [from,to] of pairs){
    const a=nodes[from],b=nodes[to];if(!a||!b)continue;
    const c=lerp(a,b,.5);c.y+=Math.min(9,Math.abs(a.x-b.x)*.095);
    const edge={from,to,a,b,c,length:Math.max(2,Math.hypot(b.x-a.x,b.y-a.y))};
    edges.push(edge);
    svg('path',{d:'M'+a.x+' '+a.y+' Q'+c.x+' '+c.y+' '+b.x+' '+b.y},layer);
  }
  for(const {center,rx,ry,arc,rotation,rings} of fans){
    // Webs span the two rows at the junctions. Limit their radius separately
    // from the length of the travel strands, especially near two-line labels.
    const h=nodes[center],spokes=Math.ceil(arc/27),rays=[];
    for(let i=0;i<=spokes;i++){
      const theta=(rotation+arc*i/spokes)*Math.PI/180;
      const rim=.87+.13*Math.cos(i*1.87+rotation);
      rays.push({x:h.x+Math.cos(theta)*rx*rim,y:h.y+Math.sin(theta)*ry*rim});
    }
    let silk='';
    for(const r of rays)silk+='M'+h.x+' '+h.y+'L'+r.x+' '+r.y;
    for(let ring=1;ring<=rings;ring++){
      const pts=rays.map((ray,i)=>lerp(h,ray,(ring/rings)**1.12*(.98+.02*Math.sin(i))));
      silk+='M'+pts[0].x+' '+pts[0].y;
      for(let i=1;i<pts.length;i++){
        const sag=lerp(lerp(pts[i-1],pts[i],.5),h,.20);
        silk+='Q'+sag.x+' '+sag.y+' '+pts[i].x+' '+pts[i].y;
      }
    }
    svg('path',{d:silk,class:'silk-lace'},layer);
  }
  return edges;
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
    const points=[[.34,.25],[.32,.18],[.33,.18],[.25,.30],[.30,.18],[.28,.89],[.29,.17]];
    points.forEach(([x,y],i)=>point(i,i,x,y));
    const unit=Math.min(1.3,(right-left)/393);
    point('left',0,.55,1.02);point('right',3,.11,1.03);point('fork',2,.36,.81);
    point('skirt',5,.13,.9);point('case',4,.32,.78);point('pdf',6,.28,.78);
    pairs.push([0,1],[1,2],[2,3],[0,'left'],['left',4],[4,'case'],['case','skirt'],['skirt',5],[5,'pdf'],['pdf',6],
      [1,'left'],[1,'skirt'],[2,'fork'],['fork',5],['fork','right'],['right',6],[3,'right']);
    fans.push({center:'left',rx:48*unit,ry:23*unit,arc:316,rotation:140,rings:4},
      {center:'right',rx:42*unit,ry:26*unit,arc:323,rotation:-156,rings:4},
      {center:'skirt',rx:24*unit,ry:13*unit,arc:174,rotation:189,rings:3});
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
      if(j%4===0){
        const corner='rim'+i;point(corner,i,.08,.13);
        pairs.push([corner,id]);fans.push({center:corner,rx:cells[i].width*.42,ry:cells[i].height*.24,
          arc:119,rotation:-16,rings:3});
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
    const l=blocked?null:mapLayout(kind);
    el.style.display=l?'block':'none';
    if(!l){lastTime=null;return;}
    Object.assign(el.style,{left:l.left+'px',top:l.top+'px',width:l.width+'px',height:l.height+'px'});
    const stamp=JSON.stringify(l.nodes);
    if(stamp===layoutKey)return;layoutKey=stamp;
    strands.replaceChildren();graph={edges:weave(strands,l.nodes,l.pairs,l.fans)};
    if(!graph.edges.length)return;
    const old=walkers;walkers=[];travelers.replaceChildren();
    const starts=kind==='actions'?[1,6]:[graph.edges[0].from,l.nodes.drop?'drop':graph.edges[Math.floor(graph.edges.length/3)].from,graph.edges[Math.floor(graph.edges.length*.4)].to];
    for(const [i,origin] of starts.entries()){
      const prior=old[i];const keep=prior&&l.nodes[prior.node];
      const node=String(keep?prior.node:origin);
      const group=svg('g',{'data-walker':i},travelers);
      const line=svg('line',{class:'silk-dragline'},group);
      const size=kind==='actions'?18:15;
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
