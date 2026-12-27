// La liste représente le catalogue actuellement chargé, y compris les modèles
// découverts chez les clients. Une même clé peut exister dans les deux onglets.
const pageSize=32;
const fold=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const byName=new Intl.Collator('fr-CA',{numeric:true,sensitivity:'base'});
export function cataloguePage(devices,group,{category,brand,query,reverse,page=0}){
  const terms=fold(query).split(/\s+/).filter(Boolean);
  const groups=new Map(),counts=new Map();
  for(const d of devices){
    if(d.category!==category&&!terms.length)continue;
    const name=group(d.manufacturer);
    if(terms.length){
      const haystack=fold([name,d.manufacturer,d.model,...(d.aliases||[])].join(' '));
      if(!terms.every(t=>haystack.includes(t)))continue;
      counts.set(d.category,(counts.get(d.category)||0)+1);
      if(d.category!==category)continue;
    }
    if(!groups.has(name))groups.set(name,[]);
    groups.get(name).push(d);
  }
  const brands=Array.from(groups,([name,rows])=>[name,rows.length])
    .sort(([a],[b])=>byName.compare(a,b));
  // Au premier affichage, remplir le volet droit sans ouvrir de fiche.
  if(!groups.has(brand)){
    const first=brands.reduce((best,b)=>!best||b[1]>best[1]?b:best,null);
    brand=first?.[0]??'';
  }
  if(reverse)brands.reverse();
  const rows=groups.get(brand)||[];
  rows.sort((a,b)=>byName.compare(a.model,b.model));
  const total=rows.length,pages=Math.ceil(total/pageSize);
  page=Math.max(0,Math.min(page,pages-1));
  const start=page*pageSize;
  return {brands,brand,total,pages,page,start,counts,items:rows.slice(start,start+pageSize)};
}

function el(tag,cls,text){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!=null)node.textContent=text;
  return node;
}
function button(label,action){
  const b=el('button','',label);
  b.type='button';
  b.onclick=action;
  return b;
}

export function mountPanes(root,{devices,group,initial={},openDevice}){
  const get=s=>root.querySelector(s);
  const search=get('[data-cal-filter]'),sort=get('[data-cal-sort]');
  const brands=get('[data-cal-brands]'),models=get('[data-cal-models]'),pages=get('[data-cal-pages]');
  const tabs=Array.from(root.querySelectorAll('[data-cat]'));
  const choices={category:'indicator',query:'',reverse:false,page:0,...initial};
  const snapshot=()=>({...choices,left:brands.scrollTop,right:models.scrollTop});
  search.value=choices.query;
  for(const b of tabs)b.append(el('span','cal-matches'));
  function reveal(selected){
    if(!selected)return;
    const r=selected.getBoundingClientRect(),v=brands.getBoundingClientRect();
    if(r.top<v.top||r.bottom>v.bottom)brands.scrollTop+=r.top-v.top-(v.height-r.height)/2;
  }
  // Garder la ligne active visible en changeant la taille de la fenêtre.
  new ResizeObserver(()=>reveal(brands.querySelector('[aria-pressed=true]'))).observe(brands);
  function draw({focus,restore=false,refresh=false}={}){
    const left=restore?initial.left:brands.scrollTop,right=restore?initial.right:models.scrollTop;
    const p=cataloguePage(devices,group,choices);
    choices.page=p.page;
    if(p.brands.length)choices.brand=p.brand;
    const hasQuery=Boolean(search.value.trim());
    for(const b of tabs){
      b.setAttribute('aria-pressed',String(b.dataset.cat===choices.category));
      const count=b.querySelector('.cal-matches');
      count.textContent=hasQuery?'('+(p.counts.get(b.dataset.cat)||0)+')':'';
      count.hidden=!hasQuery;
    }
    sort.textContent=choices.reverse?'De Z à A':'De A à Z';
    get('[data-cal-count]').textContent=String(p.brands.length);
    get('[data-cal-brand]').textContent=p.brand||'Modèles';
    get('[data-cal-total]').textContent=p.total?p.total+(p.total===1?' modèle':' modèles'):'';
    const rows=document.createDocumentFragment();
    let selected;
    for(const [name,count] of p.brands){
      const b=button('',()=>{
        if(name===choices.brand)return;
        choices.brand=name;
        choices.page=0;
        draw({focus:'brand'});
      });
      b.dataset.mfr=name;
      b.setAttribute('aria-pressed',String(p.brand===name));
      b.append(el('span','',name),el('span','cal-count',count));
      if(p.brand===name)selected=b;
      rows.append(b);
    }
    if(!selected)rows.append(el('p','cal-empty','Aucun fabricant'));
    brands.replaceChildren(rows);
    brands.scrollTop=left||0;
    reveal(selected);
    const cards=p.items.map((d,i)=>{
      const b=button('',()=>openDevice(d,{...snapshot(),index:i}));
      b.dataset.deviceKey=d.key;
      const label=d.verified?'Vérifiée dans le manuel':d.review?.label||'Manuel à vérifier';
      b.title=d.manufacturer+' · '+d.model+' — '+label;
      b.setAttribute('aria-label',b.title);
      const name=el('span','',d.model);
      b.append(name);
      if(d.verified)b.append(el('span','cal-verified','✓'));
      return b;
    });
    models.classList.toggle('cal-no-match',!cards.length);
    models.replaceChildren(...(cards.length?cards:[el('p','cal-empty',hasQuery?
      'Aucun modèle dans cet onglet. Essayez l’autre catégorie ou changez la recherche.':
      'Aucun modèle dans cette catégorie.')]));
    models.scrollTop=(restore||refresh)?right||0:0;
    const end=p.start+p.items.length;
    get('[data-cal-range]').textContent=p.total?(p.start+1)+' à '+end+' sur '+p.total+(p.total===1?' modèle':' modèles'):'';
    pages.replaceChildren();
    if(p.pages>1){
      const add=(label,index,title)=>{
        const b=button(label,()=>{
          if(choices.page===index)return;
          choices.page=index;
          draw({focus:'page'});
        });
        b.disabled=index<0||index>=p.pages;
        b.setAttribute('aria-label',title);
        if(index===p.page)b.setAttribute('aria-current','page');
        pages.append(b);
      };
      add('‹',p.page-1,'Page précédente');
      // Même une longue liste doit rester utilisable dans une fenêtre étroite.
      const from=Math.max(0,Math.min(p.page-1,p.pages-3));
      for(let i=from;i<Math.min(p.pages,from+3);i++)add(i+1,i,'Page '+(i+1));
      add('›',p.page+1,'Page suivante');
    }
    const target=restore?cards[initial.index]:focus==='brand'?selected:focus==='page'?pages.querySelector('[aria-current]'):null;
    target?.focus({preventScroll:true});
  }
  for(const tab of tabs)tab.onclick=()=>{
    if(choices.category===tab.dataset.cat)return;
    choices.category=tab.dataset.cat;
    choices.page=0;
    choices.brand='';
    draw();
  };
  sort.onclick=()=>{choices.reverse=!choices.reverse;draw();};
  search.oninput=()=>{
    choices.query=search.value;
    choices.page=0;
    draw();
  };
  draw({restore:true});
  return {snapshot,refresh:()=>draw({refresh:true})};
}
