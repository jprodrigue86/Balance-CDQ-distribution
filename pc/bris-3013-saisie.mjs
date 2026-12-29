/**
 * La page fournie est celle de l'original vierge, rendue par PDF.js.
 * layout est le résultat de readLayout dans formulaire.mjs. Aucun champ
 * supplémentaire, stockage, accès réseau ou geste de signature ici.
 *
 * Les callbacks reçoivent chacun un instantané des champs, jamais le canvas.
 * Un rejet, false ou {ok:false} laisse la saisie ouverte. L'hôte valide et
 * enregistre la copie avant de résoudre onSubmit. Seul l'hôte peut ensuite
 * reprendre la sortie du rapport. onBack retourne au brouillon de travail.
 */
const noms = Object.freeze({
  dateIntervention:'Date de l’intervention', commercant:'Nom du commerçant',
  adresse:'Adresse de l’établissement', instrument:'Instrument', marque:'Marque',
  modele:'Modèle', capacite:'Capacité et unité', serie:'Numéro de série',
  compteurCalibration:'Compteur de calibration', compteurConfiguration:'Compteur de configuration',
  descriptionComplementaire:'Description complémentaire', causeReparation:'Cause de la réparation',
  usageCommercial:'Prêt pour usage commercial', sceau:'Description du sceau',
  verificationApresReparation:'Résultat après réparation', dateBas:'Date de bas de page'
});
const modales = new WeakMap();
const ordonner = (liste, id) => liste.findIndex(x => x.id === id);
const cloner = obj => JSON.parse(JSON.stringify(obj));
const estEchec = r => r === false || (r != null && (r.ok === false || r.saved === false || r.success === false));
const estDate = id => id === 'dateBas' || id === 'dateIntervention';
const compteur = id => id === 'compteurCalibration' || id === 'compteurConfiguration';
const okDate = v => /^20\d{2}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v;
function verifier(canvas, layout, values) {
  const m = layout.model;
  if (!m || m.form !== 'IC3161F (2013/07)' || m.pageIndex !== 0 ||
      m.sourceSha256 !== 'ec81ed4a5680040b8e44fa4d37422a4f49fbb3112509aca52f0235a07da1e1d9' ||
      m.widthPt !== 792 || m.heightPt !== 612 || m.rotation !== 0 ||
      canvas?.localName !== 'canvas' || !canvas.width || !canvas.height ||
      Math.abs(canvas.height - canvas.width * 612/792) > 2) throw Error('Page IC3161F non conforme.');
  const row = layout.firstRow, footer = layout.footer.editableDate;
  const controls = [...row.auto, ...row.manual, ...row.manualChoices, footer];
  const ids = controls.map(f=>f.id);
  if (new Set(ids).size !== ids.length || ids.length !== Object.keys(noms).length ||
    ids.some(id=>!Object.prototype.hasOwnProperty.call(noms,id)) ||
    Object.keys(values).some(id=>!ids.includes(id)) || footer.id !== 'dateBas')
    throw Error('Zones non autorisées pour IC3161F.');
  const dedans = (r,b) => Array.isArray(r) && r.length === 4 && r.every(Number.isFinite) &&
    r[0] >= b[0] && r[1] >= b[1] && r[2] <= b[2] && r[3] <= b[3] && r[0]<r[2] && r[1]<r[3];
  for (const f of [...row.auto,...row.manual,...row.fixedLabels,footer]) {
    if (!dedans(f.rect, f===footer ? [698,433.4,753.6,452.3] : [36.36,160.92,755.64,250.2]) ||
        !Number.isFinite(f.fontPt) || f.baselineY <= f.rect[1] || f.baselineY >= f.rect[3])
      throw Error('Placement de texte hors des zones permises.');
  }
  for (const f of row.manualChoices) {
    const labels = f.options.map(o=>o.label), list = values[f.id] ?? [];
    if (!Array.isArray(list) || list.some(v=>!labels.includes(v)) || new Set(list).size!==list.length ||
        (f.id==='usageCommercial' && list.length>1) || f.options.some(o=>!dedans(o.circleBounds,[576,195,755.64,208])))
      throw Error('Choix du formulaire non conforme.');
  }
  return controls;
}
const css = `
  :host{all:initial}
  *{box-sizing:border-box}
  dialog{position:fixed;top:0;left:0;right:0;bottom:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;
    color:#f4f8ff;background:#070c14;overflow:hidden;font:15px/1.3 "Segoe UI",Arial,sans-serif;color-scheme:dark}
  dialog::backdrop{background:#05090f}
  dialog[open]{display:flex;flex-direction:column}
  button{font:inherit;font-weight:600;color:inherit;border:1px solid #316292;border-radius:10px;background:#0b192a;
    min-height:44px;padding:8px 14px;cursor:pointer;touch-action:manipulation}
  button:hover:not(:disabled){background:#123157}
  button:disabled{opacity:.55;cursor:default}
  button:focus-visible{outline:2px solid #92d6ff;outline-offset:2px}
  .bar,.tools,.step,.actions,.access{display:flex;align-items:center}
  .bar,.actions{justify-content:space-between}
  .bar,.dock{flex:none;background:#0a121f}
  .bar{border-bottom:1px solid #294667;padding:8px 16px;padding-top:max(8px,env(safe-area-inset-top));flex-wrap:wrap}
  h1{font-size:18px;margin:0;font-weight:650}
  .tools>button{padding:6px 10px;min-width:44px}
  .tools .scale{font-size:23px;font-weight:400;line-height:1}
  .tools output{width:72px;text-align:center;font-size:14px;font-variant-numeric:tabular-nums}
  .tools .fit{margin-left:8px}
  .scroll{position:relative;overflow:auto;min-height:0;flex:1;background:#101c29;overscroll-behavior:contain;
    overflow-anchor:none;scroll-behavior:auto;touch-action:pan-x pan-y pinch-zoom;-webkit-overflow-scrolling:touch}
  .stage{min-height:100%;min-width:100%;display:grid;place-items:center;padding:12px}
  .page{position:relative;background:white;box-shadow:0 4px 18px #0007;color:#0b1f3e;isolation:isolate}
  .page>canvas{position:absolute!important;left:0!important;top:0!important;width:100%!important;height:100%!important;
    display:block!important;transform:none!important;margin:0!important;max-width:none!important;max-height:none!important;
    border:none!important;padding:0!important;pointer-events:none}
  .box{position:absolute;overflow:hidden;display:block}
  .fixed{position:absolute;left:0;white-space:nowrap;font-family:Arial,sans-serif;color:#0b1f3e;line-height:1}
  .entry,.mark{position:absolute;top:0;left:0;right:0;bottom:0;display:block;margin:0;width:100%;height:100%;
    appearance:none;-webkit-appearance:none;outline:0;border:0;border-radius:0;
    background:rgba(27,135,238,.095);color:#0b1f3e;caret-color:#0059bd;padding:0;resize:none;
    font-family:Arial,sans-serif;font-weight:400;box-shadow:none}
  .entry{overflow:auto;scrollbar-width:none}
  .entry::-webkit-scrollbar{display:none}
  .entry:placeholder-shown,.mark{background:rgba(10,134,255,.16)}
  .mark{border-radius:50%;cursor:pointer}
  .mark:checked{background:transparent}
  .mark+svg{display:none;pointer-events:none;position:absolute;inset:0;width:100%;height:100%}
  .mark:checked+svg{display:block}
  .entry[aria-invalid=true],.mark[aria-invalid=true]{background-color:#ffd9cf}
  .entry:focus,.mark:focus{background-color:#d5edff;box-shadow:inset 0 0 0 1.5px #006fc8}
  .dock{border-top:1px solid #31587e;padding:9px 16px;padding-bottom:max(9px,env(safe-area-inset-bottom))}
  .inner{max-width:1080px;margin:auto}
  .step{margin-bottom:9px}
  .step button{width:44px;flex:none;padding:0;font-size:25px;line-height:1}
  .current{flex:1;text-align:center;padding:0 6px;min-width:0;overflow-wrap:anywhere}
  .current b{display:block;font-size:15px}.current small{display:block;color:#b9cce2;font-size:13px}
  .notice{padding:9px 12px;border:1px solid #bb7542;background:#2c1b13;border-radius:9px;margin:0 0 9px;
    font-size:14px;color:#ffe1bd;max-height:6em;overflow:auto;overflow-wrap:anywhere}
  .notice[hidden]{display:none}
  .access>*+*,.actions>*+*{margin-left:8px}
  .go{background:#0865c7;border-color:#449df7;color:white}
  .go:hover:not(:disabled){background:#1076dc}
  .access button{font-size:14px}
  .remaining{color:#aad9ff}
  .remaining.done{color:#91e2bb}
  .small{display:none}
  @media(max-width:760px){
    .bar{padding:7px 10px;padding-top:max(7px,env(safe-area-inset-top))}
    .dock{padding:7px 10px;padding-bottom:max(7px,env(safe-area-inset-bottom))}
    .wide{display:none}.small{display:inline}
    h1{font-size:16px}
    .tools .fit{padding:4px 9px;margin-left:6px;font-size:14px}
    .tools output{width:59px;font-size:13px}
    .actions{flex-wrap:wrap}
    .actions .access{width:100%;order:-1;margin:0 0 7px}
    .access button{padding:6px 3px;min-width:0;flex:1;font-size:13px}
    .access .remaining{flex:1.1}
    .actions>button{flex:1;font-size:14px;padding:6px 4px;min-width:0}
    .current b{font-size:14px}.current small{font-size:12px}
    .step{margin-bottom:7px}
    .notice{font-size:13px;padding:7px 9px;margin-bottom:7px}
  }
  @media(max-width:359px){.bar h1{font-size:14px}.tools .fit{margin-left:4px}.tools output{width:50px}
    .tools>button{min-width:40px}.tools .fit{font-size:13px}.actions>button{font-size:13px}}
  .compact .bar,.compact .dock{padding-top:4px;padding-bottom:4px}
  .compact .step{margin-bottom:4px}
  .compact button{min-height:38px}
  .compact .actions .access{display:none}
  .compact .current small{font-size:12px}
  .compact .notice{max-height:3.7em}
  .compact.tiny .bar{display:none}
  .compact.tiny .current small{display:none}
`;
export function ouvrirSaisie({document:doc,canvas,layout,values,onChange,onBack,onSubmit}){
  if (!doc?.body || !doc.defaultView || canvas?.ownerDocument!==doc ||
      ![onChange,onBack,onSubmit].every(f=>typeof f==='function')) throw Error('Lecteur ou gestionnaires de saisie absents.');
  if (modales.has(doc)) throw Error('Une saisie de bris de sceau est déjà en cours.');
  const win=doc.defaultView, spec=cloner(layout), fields=verifier(canvas,spec,values);
  const oldParent=canvas.parentNode, nextSibling=canvas.nextSibling, former=doc.activeElement;
  const state={}, refs=new Map(), touched=new Set();
  for(const f of fields){
    const v=values[f.id];
    if(f.options){state[f.id]=[...(v??[])];continue}
    if(v!=null && typeof v!=='string' && !Number.isFinite(v)) throw Error('Valeur incorrecte dans '+noms[f.id]);
    state[f.id]=String(v??'');
  }
  const snapshot=()=>cloner(state);
  const el=(tag,klass,text)=>{
    const e=doc.createElement(tag);
    if(klass)e.className=klass;
    if(text!=null)e.textContent=text;
    return e;
  };
  const host=el('div');host.setAttribute('data-cdq-ic3161f','');
  const root=host.attachShadow({mode:'open'}), dialog=el('dialog');
  dialog.lang='fr-CA';dialog.setAttribute('aria-label','Bris de sceau');
  root.append(el('style','',css),dialog);
  const button=(label,klass,action,aria)=>{
    const b=el('button',klass,label);
    b.type='button';b.addEventListener('click',action);
    if(aria){b.setAttribute('aria-label',aria);b.title=aria}
    return b;
  };
  const bar=el('div','bar'),tools=el('div','tools'),percent=el('output');
  const scroll=el('div','scroll'),stage=el('div','stage'),page=el('div','page');
  const dock=el('div','dock'),inner=el('div','inner'),step=el('div','step'),current=el('div','current');
  const title=el('b'),hint=el('small'),notice=el('div','notice'),actions=el('div','actions'),access=el('div','access');
  notice.setAttribute('role','alert');notice.hidden=true;current.setAttribute('aria-live','polite');
  scroll.setAttribute('role','region');scroll.setAttribute('aria-label','Formulaire IC3161F de Mesures Canada');
  page.setAttribute('role','group');page.setAttribute('aria-label','Premier instrument et date de bas de page');
  const minus=button('−','scale',()=>manualZoom(-1),'Réduire');
  const plus=button('+','scale',()=>manualZoom(1),'Agrandir');
  const fit=button('','fit',()=>{mode='page';applyZoom(fitZoom(true))},'Afficher la page entière');
  fit.append(el('span','wide','Page entière'),el('span','small','Page'));
  tools.append(minus,percent,plus,fit);
  bar.append(el('h1','','Bris de sceau'),tools);
  scroll.append(stage);stage.append(page);
  const backButton=button('Retour au travail','back',()=>finish(false));
  const submit=button('Enregistrer le bris','go',()=>finish(true));
  const prev=button('‹','',()=>stepTo(-1),'Champ précédent'),next=button('›','',()=>stepTo(1),'Champ suivant');
  const remaining=button('','remaining',()=>focusField(issues()[0]?.id || fields[0].id));
  access.append(remaining,button('Compteurs','',()=>focusField('compteurCalibration')),button('Choix','',()=>focusField('causeReparation')));
  current.append(title,hint);step.append(prev,current,next);
  actions.append(backButton,access,submit);inner.append(notice,step,actions);dock.append(inner);
  dialog.append(bar,scroll,dock);
  let busy=false,closed=false,showErrors=false,zoom=1,mode='width',active=-1,optionIndex=0,frame=0;
  let pending=null,draftError=false,sealed=false;
  const measure=doc.createElement('canvas').getContext('2d');
  function problem(f){
    const v=state[f.id];
    if(f.options)return v.length?'':'Faites un choix.';
    const s=v.trim();
    if(!s)return f.id==='descriptionComplementaire'?'':'Champ obligatoire.';
    if(estDate(f.id)&&!okDate(s))return 'Indiquez une date valide au format AAAA-MM-JJ.';
    if(compteur(f.id)&&!/^\d+$/.test(s))return 'Entrez un nombre entier de 0 ou plus.';
    // Contrôle pratique de la zone de saisie. Le moteur PDF vérifie à nouveau
    // les métriques Helvetica exactes avant tout enregistrement.
    if(measure){
      const width=f.rect[2]-f.rect[0]-.7;
      measure.font=f.fontPt*100+'px Arial, sans-serif';
      const fits=str=>measure.measureText(str).width<=width*100;
      let lines=0;
      for(const paragraph of s.replace(/\r\n?/g,'\n').split('\n')){
        let line='';lines++;
        for(const word of paragraph.trim().split(/\s+/)){
          if(!fits(word))return 'Un mot ou un nombre dépasse la largeur de la case.';
          if(line&&!fits(line+' '+word)){line='';lines++}
          line+=line?' '+word:word;
        }
      }
      if(lines>(f.maxLines||1))return 'Le texte dépasse la case. Raccourcissez-le.';
    }
    return '';
  }
  const issues=()=>fields.filter(f=>problem(f));
  function alert(text=''){notice.textContent=text;notice.hidden=!text}
  function refresh(){
    const missing=issues(), invalid=new Set(missing.map(f=>f.id));
    remaining.textContent=missing.length?missing.length+' à remplir':'Tout est rempli';
    remaining.classList.toggle('done',!missing.length);
    fields.forEach(f=>{
      const flag=invalid.has(f.id)&&(showErrors||touched.has(f.id));
      for(const item of refs.get(f.id))item.input.setAttribute('aria-invalid',String(flag));
    });
    const f=fields[active];
    if(sealed){title.textContent='Bris de sceau enregistré';hint.textContent='La copie est conservée.'}
    else if(!f){title.textContent='Premier instrument';hint.textContent='Touchez une case ou utilisez les flèches.'}
    else{
      const opt=f.options?.[optionIndex];
      title.textContent=noms[f.id];
      hint.textContent=opt ? opt.label+(state[f.id].includes(opt.label)?' · Sélectionné':' · Non sélectionné')
        : (touched.has(f.id)||showErrors?problem(f):'') ||
        (compteur(f.id)?'Nombre entier, zéro compris.':estDate(f.id)?'AAAA-MM-JJ':
         f.id==='descriptionComplementaire'?'Facultatif · 4 lignes':f.maxLines>1?f.maxLines+' lignes au maximum':'Vérifiez ou complétez la valeur.');
    }
    prev.disabled=busy||active<=0;next.disabled=busy||active===fields.length-1;
    minus.disabled=busy||zoom<=fitZoom(true)+.001;
    plus.disabled=busy||zoom>=6;
  }
  function emitChange(){
    const value=snapshot();
    const save=async()=>{
      try{
        const r=await onChange(value);
        if(estEchec(r))throw Error();
        if(draftError&&!closed)alert();
        draftError=false;
      }catch(error){
        draftError=true;
        if(!closed)alert(error?.message||'Le brouillon n’a pas été sauvegardé. La saisie reste ouverte.');
      }
    };
    const task=pending?pending.then(save):save();
    pending=task;
    task.then(()=>{if(pending===task)pending=null});
    return task;
  }
  const placements=[];
  function addBox(r){
    const box=el('span','box');
    const [left,top,right,bottom]=r;
    Object.assign(box.style,{left:left/792*100+'%',top:top/612*100+'%',width:(right-left)/792*100+'%',height:(bottom-top)/612*100+'%'});
    page.append(box);
    return box;
  }
  function fontPlacement(item,f){
    const top=f.baselineY-f.rect[1]-.85*f.fontPt;
    const step=f.lineStepPt||f.fontPt;
    item.style.fontSize=f.fontPt*zoom+'px';
    item.style.lineHeight=step*zoom+'px';
    item.style.textAlign=f.align||'left';
    const pad=Math.max(0,(top-(step-f.fontPt)/2)*zoom)+'px';
    if(item.tagName==='SPAN')item.style.top=pad;
    else if(f.maxLines>1)item.style.paddingTop=pad;
  }
  for(const f of spec.firstRow.fixedLabels){
    const item=el('span','fixed',f.value);
    addBox(f.rect).append(item);placements.push(()=>fontPlacement(item,f));
  }
  for(const [i,f] of fields.entries()){
    const group=[];
    refs.set(f.id,group);
    for(const [index,opt] of (f.options||[null]).entries()){
      const r=opt?opt.circleBounds:f.rect;
      const box=addBox(r), input=el(f.maxLines>1?'textarea':'input',opt?'mark':'entry');
      input.name=f.id;input.autocomplete='off';input.spellcheck=false;
      input.setAttribute('aria-label',noms[f.id]+(opt?' · '+opt.label:''));
      input.title=input.getAttribute('aria-label');
      if(opt){
        input.type='checkbox';input.value=opt.label;input.checked=state[f.id].includes(opt.label);
        // Avant l'agrandissement, un tap sur une minuscule case sert à la viser.
        let zoomOnly=false,pointing=false;
        input.addEventListener('pointerdown',e=>{
          pointing=true;
          zoomOnly=zoom<(e.pointerType==='mouse'?1.2:2.4);
          if(zoomOnly){e.preventDefault();focusField(f.id,index,false)}
        });
        input.addEventListener('pointerup',()=>{pointing=false});
        input.addEventListener('pointercancel',()=>{pointing=false});
        input.addEventListener('click',e=>{
          if(zoomOnly&&e.detail>0)e.preventDefault();
          zoomOnly=false;
        });
        input.addEventListener('focus',()=>{if(!pointing&&!busy&&!closed&&zoom<2.4)reveal(f,index)});
        input.addEventListener('change',()=>{
          if(busy||closed||sealed)return;
          if(f.id==='usageCommercial'&&input.checked)for(const other of group)if(other.input!==input)other.input.checked=false;
          state[f.id]=group.filter(x=>x.input.checked).map(x=>x.input.value);
          changed();
        });
      }else{
        if(input.tagName==='INPUT')input.type='text';
        input.value=state[f.id];input.placeholder=' ';
        input.setAttribute('aria-required',String(f.id!=='descriptionComplementaire'));
        if(compteur(f.id)){input.inputMode='numeric';input.pattern='[0-9]+'}
        if(estDate(f.id))input.title+=' · AAAA-MM-JJ';
        input.addEventListener('input',()=>{if(!busy&&!closed&&!sealed){state[f.id]=input.value;changed()}});
        input.addEventListener('keydown',e=>{
          if(e.key==='Enter'&&!e.isComposing&&input.tagName==='INPUT'){
            e.preventDefault();
            if(i<fields.length-1)stepTo(1);else input.blur();
          }
        });
        placements.push(()=>fontPlacement(input,f));
      }
      function changed(){
        active=i;optionIndex=index;touched.add(f.id);
        if(!draftError)alert();
        refresh();emitChange();
      }
      input.addEventListener('focus',()=>{
        if(busy||closed)return;
        active=i;optionIndex=index;refresh();
        if(!opt){
          const box=input.getBoundingClientRect(),windowBox=scroll.getBoundingClientRect();
          if(zoom*f.fontPt<15||box.left<windowBox.left+4||box.right>windowBox.right-4||
            box.top<windowBox.top+4||box.bottom>windowBox.bottom-4)reveal(f,index);
        }
      });
      input.addEventListener('blur',()=>{if(!closed&&!busy){touched.add(f.id);refresh()}});
      group.push({input,r});box.append(input);
      if(opt){
        const ns='http://www.w3.org/2000/svg';
        const svg=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');
        const [x,y]=opt.center;
        svg.setAttribute('viewBox',[r[0]-x,r[1]-y,r[2]-r[0],r[3]-r[1]].join(' '));
        svg.setAttribute('aria-hidden','true');
        path.setAttribute('d','M-2.22 -2.22L2.22 2.22M-2.22 2.22L2.22 -2.22');
        path.setAttribute('stroke','#0b1f3e');
        path.setAttribute('stroke-width','1.26');
        path.setAttribute('fill','none');
        svg.append(path);box.append(svg);
      }
    }
  }
  function fitZoom(height){
    const width=Math.max(1,scroll.clientWidth-26)/792;
    return Math.min(6,width,height?Math.max(1,scroll.clientHeight-26)/612:6);
  }
  function center(x,y){
    scroll.scrollLeft=page.offsetLeft+x*zoom-scroll.clientWidth/2;
    scroll.scrollTop=page.offsetTop+y*zoom-scroll.clientHeight/2;
  }
  function applyZoom(value,point){
    zoom=Math.max(fitZoom(true),Math.min(6,value));
    page.style.width=792*zoom+'px';page.style.height=612*zoom+'px';
    stage.style.width=(792*zoom+24)+'px';stage.style.height=(612*zoom+24)+'px';
    for(const place of placements)place();
    percent.textContent=Math.round(zoom*100)+' %';
    if(point)center(...point);
    else{scroll.scrollLeft=0;scroll.scrollTop=0}
    refresh();
  }
  function manualZoom(dir){
    const focus=fields[active];
    const point=focus?target(focus,optionIndex):
      [(scroll.scrollLeft+scroll.clientWidth/2-page.offsetLeft)/zoom,(scroll.scrollTop+scroll.clientHeight/2-page.offsetTop)/zoom];
    mode='manual';applyZoom(zoom*(dir>0?1.3:1/1.3),point);
  }
  function target(f,index){
    const [x,y,right,bottom]=refs.get(f.id)[index].r;
    if(compteur(f.id)){
      const labels=spec.firstRow.fixedLabels;
      return [(labels[0].rect[0]+right)/2,(labels[0].rect[1]+labels[1].rect[3])/2];
    }
    if(f.options){
      const mid=(f.options[0].center[0]+f.options[f.options.length-1].center[0])/2;
      return [mid,(y+bottom)/2-Math.min(30,scroll.clientHeight/zoom*.30)];
    }
    return [(x+right)/2,(y+bottom)/2];
  }
  function reveal(f,index){
    mode='field';
    const width=f.options?f.options.length*15.12:f.rect[2]-(compteur(f.id)?spec.firstRow.fixedLabels[0].rect[0]:f.rect[0]);
    const desired=f.options?4.5:Math.max(2.7,Math.min(3.4,zoom));
    const level=Math.min(desired,(scroll.clientWidth-24)/width);
    applyZoom(level);center(...target(f,index));
  }
  function focusField(id,index=0,focus=true){
    if(busy||closed)return false;
    const i=ordonner(fields,id),item=refs.get(id)?.[index];
    if(i<0||!item)return false;
    const f=fields[i];
    active=i;optionIndex=index;
    reveal(f,index);
    if(focus)item.input.focus({preventScroll:true});
    refresh();return true;
  }
  function stepTo(dir){
    const n=active+dir;
    if(fields[n])focusField(fields[n].id);
  }
  // Android peut réduire seulement la zone visible quand le clavier s'ouvre.
  // Laisser le pincement natif fonctionner indépendamment du zoom du document.
  const viewport=win.visualViewport;
  function viewportSize(){
    const normal=viewport&&Math.abs(viewport.scale-1)<.01;
    const height=normal?Math.min(win.innerHeight,viewport.height):win.innerHeight;
    dialog.style.height=height+'px';
    dialog.style.top=(normal?viewport.offsetTop:0)+'px';
    dialog.classList.toggle('compact',height<=520);
    dialog.classList.toggle('tiny',height<=290);
  }
  function resize(){
    if(closed)return;
    if(frame)win.cancelAnimationFrame(frame);
    frame=win.requestAnimationFrame(()=>{
      frame=0;if(closed)return;
      viewportSize();
      if(mode==='field'&&fields[active])reveal(fields[active],optionIndex);
      else if(mode!=='manual')applyZoom(fitZoom(mode==='page'));
    });
  }
  const observer=win.ResizeObserver?new win.ResizeObserver(resize):null;
  function lock(value){
    busy=value;dialog.setAttribute('aria-busy',String(value));
    root.querySelectorAll('button,input,textarea').forEach(e=>{e.disabled=value||(sealed&&e.tagName!=='BUTTON')});
    submit.textContent=value?'Patientez…':sealed?'Relancer la finalisation':'Enregistrer le bris';
    refresh();
  }
  function dispose(){
    if(closed)return;
    closed=true;
    if(frame)win.cancelAnimationFrame(frame);
    observer?.disconnect();win.removeEventListener('resize',resize);
    viewport?.removeEventListener('resize',resize);viewport?.removeEventListener('scroll',resize);
    if(dialog.open&&typeof dialog.close==='function')dialog.close();
    if(canvas.parentNode===page){
      if(oldParent)oldParent.insertBefore(canvas,nextSibling?.parentNode===oldParent?nextSibling:null);
      else canvas.remove();
    }
    host.remove();modales.delete(doc);
    if(former?.isConnected)former.focus({preventScroll:true});
  }
  async function finish(final){
    if(busy||closed)return false;
    if(final){
      showErrors=true;
      const missing=issues();
      if(missing.length){
        const first=missing[0];
        alert(noms[first.id]+' · '+problem(first));
        focusField(first.id);return false;
      }
    }
    lock(true);alert();
    try{
      if(pending)await pending;
      if(draftError)await emitChange();
      if(draftError)return false;
      const result=await (final?onSubmit:onBack)(snapshot());
      if(estEchec(result))throw Object.assign(Error(result?.message||''),{sealSaved:result?.sealSaved===true});
      dispose();return true;
    }catch(err){
      const field=fields.find(f=>String(err?.message||'').includes(f.id));
      if(final&&err?.sealSaved===true)sealed=true;
      const detail=typeof err?.message==='string'?err.message.trim():(typeof err==='string'?err.trim():'');
      const message=field?detail.replace(field.id,noms[field.id]):detail;
      if(sealed)alert(message||'La finalisation du rapport reste à reprendre.');
      else alert(message||(final?'Enregistrement non confirmé. Vos valeurs sont conservées. Réessayez quand le service sera disponible.':
        'Retour impossible pour le moment. Les valeurs restent disponibles.'));
      if(field){lock(false);focusField(field.id)}
      return false;
    }finally{if(!closed)lock(false)}
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();finish(false)});
  dialog.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='Escape'&&!e.isComposing){e.preventDefault();finish(false)}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s')e.preventDefault();
  });
  try{
    page.prepend(canvas);
    doc.body.append(host);
    modales.set(doc,host);
    if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
    viewportSize();
    applyZoom(fitZoom(false));
    observer?.observe(scroll);win.addEventListener('resize',resize);
    viewport?.addEventListener('resize',resize);viewport?.addEventListener('scroll',resize);
  }catch(error){dispose();throw error}
  // Une fermeture demandée par le lecteur emprunte aussi le retour au travail.
  const back=()=>finish(false);
  return Object.freeze({element:host,getValues:snapshot,focusField,back,destroy:back});
}
