import {sharedNavigationIconV2685} from './navigation-art-v2685.mjs';
import {createCommercialWorkspace,commercialIcon,opportunityTabs} from './commercial-lazy-v2751.mjs';
import {driveFileIconV2710} from './drive-file-icons-v2710.mjs';
import {navigationStyleV2708} from './navigation-style-v2708.mjs';
import {divisions,convertMass} from './weighing-calculations-v2638.mjs';
import {calibrationIdentity,calibrationRpc} from './calibration-feedback-v2566.mjs';
import {createDriveCache} from './drive-cache-v2677.mjs';
import {saleTypesV2699,pipelinesV2699,stagesV2699,encodeOpportunityV2699,decodeOpportunityV2699,driveFileKindV2699} from './opportunity-fields-v2699.mjs';
import {installDriveActionsV2699} from './drive-actions-v2699.mjs';
import {createDriveTrashClientV2713} from './pc-drive-trash-v2718.mjs';
import {createDriveTrashClientV2713 as legacyTrashV2717} from './pc-drive-trash-v2717.mjs';
import {createSelectedDriveControllerV2752} from './selected-drive-controller-v2752.mjs';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>Number(v).toLocaleString('fr-CA',{maximumFractionDigits:8});
const GENERAL='0AOGVxTUTIJrQUk9PVA';
const paths={calcul:'<rect x="6" y="3" width="20" height="26" rx="3"/><path d="M10 7h12v5H10zM10 17h2m4 0h2m4 0h0M10 22h2m4 0h2m4 0v3"/>',opportunities:'<path d="M4 26h24M7 23V13h5v10m4 0V9h5v14m4-9V4M19 4h6v6M7 9l7-4 4 2 7-3"/>',drive:'<path d="M3 9V6h10l3 4h13v16H3z"/>',folder:'<path d="M3 9V6h10l3 4h13v16H3z"/>',report:'<path d="M7 3h13l6 6v20H7zM20 3v6h6M11 14h11m-11 5h11m-11 5h7"/>',camera:'<path d="M3 10h6l3-5h8l3 5h6v17H3z"/><circle cx="16" cy="18" r="6"/>',gallery:'<rect x="3" y="4" width="26" height="24" rx="3"/><circle cx="22" cy="10" r="2"/><path d="M4 24l8-10 7 7 4-4 6 7"/>',file:'<path d="M7 3h13l6 6v20H7zM20 3v6h6"/>'};
// Dossiers possède un seul jeu de commandes. Leurs gradients restent locaux
// à chaque dessin. Racine conserve le dessin HD de la maison du thème.
function driveActionArt(key,theme) {
  const native=driveNativeArt(key,theme);
  if(theme!=='metal-music'||!window.CDQBMW?.icon)return native;
  // Les deux palettes utilisent le même réglage d'icônes. Une bascule
  // de palette seule ne provoque donc pas un nouvel appel du résolveur.
  const strokes={
    back:['M2 11 10.8 3v5c6.4 0 10.5 3.4 11 12-3.4-4.9-7.1-5.4-11-5.4V19Z','M7.2 11l2-1.8m-2 1.8 2 1.8'],
    favorite:['M12 2l3.1 6.4 7.1 1-5.1 5 1.2 7L12 18l-6.3 3.4 1.2-7-5.1-5 7.1-1Z','m9.7 13.8 1.5-3.2m1.5 3.2 1.5-3.2'],
    refresh:['M3.1 10a9.1 9.1 0 0 1 16.7-2.7L21 9M20.9 14a9.1 9.1 0 0 1-16.7 2.7L3 15','M21 3.5V9h-5.5M3 20.5V15h5.5']
  }[key];
  const svg=key==='root'?window.CDQBMW.icon('home',64):strokes&&
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
      <defs><linearGradient id="steel" x2=".32" y2="1">
        <stop stop-color="#a2ccfc"/><stop offset=".25" stop-color="#fff"/><stop offset=".68" stop-color="#a9bdd4"/><stop offset=".9" stop-color="#fafdff"/><stop offset="1" stop-color="#96b2ce"/>
      </linearGradient></defs>
      <path d="${strokes[0]}" stroke="url(#steel)"/><path d="${strokes[1]}" stroke="#5cb7ff"/>
    </svg>`;
  if(!svg)return native;
  return native+`<span data-cdq-drive-bmw="${key}" hidden aria-hidden="true" style="background-image:url(&quot;data:image/svg+xml,${encodeURIComponent(svg)}&quot;)"></span>`;
}

// Le support BMW et le pictogramme d'accueil sont fournis par le résolveur existant.
function cdqForgedAction(key) {
  const id='cdqForged'+key+(cdqForgedAction.seq=(cdqForgedAction.seq||0)+1);
  const paths={
    back:'M4 44 43 6V26C74 25 94 47 91 86Q74 57 43 62V81Z',
    favorite:'M48 3 62 31 93 36 70 58 76 90 48 75 20 90 26 58 3 36 34 31Z',
    refresh:'M5 44A43 43 0 0 1 78 17L90 6 89 38 57 36 66 28A27 27 0 0 0 21 45ZM91 52A43 43 0 0 1 18 79L6 90 7 58 39 60 30 68A27 27 0 0 0 75 51Z'
  };
  const metal='url(#'+id+'M)',blue='url(#'+id+'B)',bone='url(#'+id+'S)';
  const shape=paths[key];
  const pos=key==='back'?'translate(39 43) scale(.85)':key==='favorite'?'translate(48 51) scale(.83)':'translate(48 48) scale(.87)';
  const half=flip=>`<g transform="scale(${flip} 1)">
   <path fill="#101929" stroke="#96b6ca" stroke-width="1.15" d="M2 -2Q8 -9 18 -7L17 1Q15 8 7 7L3 4Z"/>
   <path d="M2 -3 18 -9 14 -4 5 0Z" fill="#071020"/>
   <path d="M6 2 15 -2 12 2 8 3Z" fill="#58dfff"/>
   <path d="M17 4 20 8 14 12 11 19 9 12Z" fill="#293949"/>
   <path d="M4 -6 16 -11 18 -9 5 -4Z" fill="#fff" opacity=".87"/>
   <path d="M14 10 19 7 21 10 16 13 12 19" fill="none" stroke="#eaf7ff" stroke-width="1.6"/>
  </g>`;
  return `<svg data-cdq-drive-art="${key}" viewBox="0 0 96 96" aria-hidden="true" focusable="false" fill="none" stroke="none">
   <defs>
    <linearGradient id="${id}M" x2=".34" y2="1"><stop stop-color="#f5ffff"/><stop offset=".24" stop-color="#5c89aa"/><stop offset=".43" stop-color="#ebf9ff"/><stop offset=".62" stop-color="#1e477e"/><stop offset=".84" stop-color="#b5e4ff"/><stop offset="1" stop-color="#10234c"/></linearGradient>
    <linearGradient id="${id}B" x2=".16" y2="1"><stop stop-color="#78dfff"/><stop offset=".19" stop-color="#097ddb"/><stop offset=".42" stop-color="#063978"/><stop offset=".54" stop-color="#061436"/><stop offset=".84" stop-color="#064fa6"/><stop offset="1" stop-color="#16bfff"/></linearGradient>
    <radialGradient id="${id}S" cx=".37" cy=".24" r=".78"><stop stop-color="#fff"/><stop offset=".32" stop-color="#c3d2df"/><stop offset=".54" stop-color="#728699"/><stop offset=".7" stop-color="#e5eef8"/><stop offset=".88" stop-color="#506072"/><stop offset="1" stop-color="#142136"/></radialGradient>
   </defs>
   <g stroke-linejoin="round">
    <path d="${shape}" transform="translate(0 2.6)" fill="#071127" stroke="#040915" stroke-width="4"/>
    <path d="${shape}" fill="${blue}" stroke="${metal}" stroke-width="3.4"/>
    <path d="${shape}" stroke="#94e7ff" stroke-width="1.2" transform="translate(5.28 5.28) scale(.89)" opacity=".72"/>
   </g>
   <g transform="${pos}">
    <path fill="${bone}" stroke="#071329" stroke-width="3" d="M-22 -3C-28 -37 28 -37 22 -3L19 3 22 10 14 15 12 24 6 28H-6L-12 24 -14 15 -22 10 -19 3Z"/>
    <path d="M-18 -11Q-13 -26 5 -22" stroke="#fff" opacity=".85" stroke-width="2.4" stroke-linecap="round"/>
    ${half(1)}${half(-1)}
    <path d="M0 4 -4 13 -1 12 0 10 2 13 4 13Z" fill="#090e1c"/>
    <path d="M-10 17Q0 20 10 17L8 22Q0 25 -8 22Z" fill="${metal}" stroke="#26354a"/>
    <path d="M-6 17V23M-2 18V24M2 18V24M6 17V23M-10 20Q0 22 10 20" stroke="#243242" stroke-width="1.5"/>
   </g>
  </svg>`;
}

function driveNativeArt(key,theme) {
  if(theme==='metal-music' && ['back','favorite','refresh'].includes(key))
    return cdqForgedAction(key);
  return workspaceIcon(key,theme);
}


export function workspaceIcon(key,style='current'){
  if(key==='refresh')return '<svg'+(style==='metal-music'?' data-cdq-minor-v2965="refresh"':'')+' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 5v5h-5M4 19v-5h5"/><path d="M19.4 9.4A7.8 7.8 0 0 0 6 6.8M4.6 14.6A7.8 7.8 0 0 0 18 17.2"/></svg>';
  const material=window.cdqMaterialIconV2799?.(key,style);if(material)return material;
  const businessIcon=commercialIcon(key,style);if(businessIcon)return businessIcon;
  const matching=navigationStyleV2708(key,style);if(matching)return matching;
  const special=globalThis.window?.cdqSpecialIconsV2658?.svg(key,style);if(special)return special;
  if(!['current','minimal','dark-pro','metal-music','isometric'].includes(style))style='current';
  if(style==='metal-music'&&['calcul','opportunities','drive'].includes(key))return sharedNavigationIconV2685(key,'cdq-workspace-art-v2639','data-icon-theme');
  const badge={pdf:'PDF',sheet:'XLS',doc:'DOC',slides:'PPT'}[key];
  const body=paths[key]||(badge?paths.file+'<text x="16.5" y="22" text-anchor="middle" fill="currentColor" stroke="none" font-size="7" font-family="Arial,sans-serif" font-weight="700">'+badge+'</text>':paths.file);
  const drawing=style==='dark-pro'
    ?'<rect x="1" y="1" width="30" height="30" rx="7" fill="#111a24" stroke="#71899f"/><g transform="translate(3 3) scale(.81)" stroke="#c5e5f5" stroke-width="2">'+body+'</g>'
    :style==='isometric'
    ?'<path d="m2 8 7-5 21 5v19l-7 5-21-5z" fill="#18394b" stroke="#84c5df"/><path d="m2 8 21 5 7-5M23 13v19" stroke="#9ee1f3"/><g transform="matrix(.68,.16,0,.67,2,6)" stroke="#e0fbff" stroke-width="2.4">'+body+'</g>'
    :'<g stroke-width="'+(style==='minimal'?1.6:2.4)+'">'+body+'</g>';
  return '<svg data-icon-theme="'+style+'" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+drawing+'</svg>';
}
const companyId=()=>{try{return String(compagnieSelectionnee||'');}catch{return '';}};
const companyName=()=>{try{return String(nomCompagnieSelectionnee||'');}catch{return '';}};
const canRead=()=>!!window.cdqDriveEntryV2632?.canRead();
const canWrite=()=>canRead()&&['admin','technicien'].includes(calibrationIdentity().role);
const ownerKey=()=>calibrationIdentity().email+'|'+calibrationIdentity().role;
async function rpc(name,...args){const key=ownerKey();if(!canRead())throw Error('Accès Drive requis.');const result=await calibrationRpc(name,...args);if(key!==ownerKey()||!canRead())throw Error('Le compte a changé.');return result;}
const driveCache=createDriveCache({owner:()=>ownerKey()+'|'+GENERAL,allowed:canRead,fetchFolder:(id,mode)=>rpc(mode==='favorites'?'obtenirFavorisGenerauxCDQV2521':'obtenirDossierGeneralCDQV2521',...(mode==='favorites'?['']:[id,'']))});
let homeAfterReader=false,homeReaderSource=null,pendingNavigation=null;
let active='',observedOwner='',queued=false,driveEpoch=0,driveState={mode:'drive',id:GENERAL,lastDriveId:GENERAL,items:[],crumbs:[],token:'',query:'',loading:false},opportunities=[],opportunityEpoch=0;
const pageByRoute={dossier:'cdqDrivePageV2638',favorites:'cdqDrivePageV2638',calcul:'cdqCalculPageV2638',opportunities:'cdqOpportunitiesPageV2638',report:'cdqReportOverlayV2578',calibration:'cdqCalibrationDialogV2565',inventory:'cdqInventoryModernV2592',catalog:'cdqCatalogPageV2721',opportunityBoard:'cdqOpportunityBoardV2721',invoices:'cdqInvoicePageV2590',trash:'cdqTrashPageV2713',settings:'cdqSettingsModalV2294'};
const labels={Accueil:'home',Dossier:'dossier',Dossiers:'dossier',Favoris:'favorites',Rapport:'report',Calibration:'calibration',Calcul:'calcul',Inventaire:'inventory',Catalogue:'catalog',Factures:'invoices',Opportunités:'opportunities','Gestion des opportunités':'opportunityBoard',Réglages:'settings',Corbeille:'trash'};
const order=[...new Set(Object.values(labels))];
const navColors={home:'#2466ff',dossier:'#ff49b6',favorites:'#ffd34d',report:'#458fff',calibration:'#00deee',calcul:'#ff8b19',inventory:'#aa4dff',catalog:'#dce2e9',opportunityBoard:'#21e966',invoices:'#ffd839',opportunities:'#21e966',drive:'#48ceff',settings:'#af8bdc',trash:'#ff3544'};
function page(id,title,subtitle=''){
  let p=$('#'+id);if(p)return p;p=document.createElement('section');p.id=id;p.className='cdq-workspace-page';p.hidden=true;p.setAttribute('aria-label',title);if(subtitle)p.setAttribute('aria-description',subtitle);
  p.innerHTML='<header class="cdq-workspace-head"><h2>'+esc(title)+'</h2><button type="button" data-workspace-close aria-label="Fermer la page">×</button></header><main class="cdq-workspace-body"></main>';
  document.body.append(p);$('[data-workspace-close]',p).onclick=()=>navigate('');return p;
}
const commercial=createCommercialWorkspace({owner:ownerKey,canRead,canWrite,rpc,page,navigate,theme:iconTheme,getOpportunities:()=>opportunities,opportunityEpoch:()=>opportunityEpoch,setOpportunities:items=>{opportunityEpoch++;opportunities=items;},updateOpportunity:item=>{opportunityEpoch++;const old=opportunities.find(x=>x.id===item.id);if(old)Object.assign(old,item);else opportunities.unshift(item);const p=document.getElementById(pageByRoute.opportunities);if(p&&!p.hidden)renderOpportunities(p);}});
function measure(){
  const root=document.documentElement;if(!root.classList.contains('cdq-mobile-layout'))return;
  const header=$('#appHeader'),nav=$('.bottom-nav'),top=root.classList.contains('cdq-desktop-v2676')?(parseFloat(getComputedStyle(root).getPropertyValue('--cdq-pc-top'))||152):Math.max(0,Math.ceil(header?.getBoundingClientRect().bottom||0));
  const h=window.visualViewport?.height||innerHeight,bottom=root.classList.contains('cdq-desktop-v2676')?(parseFloat(getComputedStyle(root).getPropertyValue('--m5-edge'))||13):Math.max(0,Math.ceil(h-(nav?.getBoundingClientRect().top||h)));
  const set=(key,value)=>{if(root.style.getPropertyValue(key)!==value)root.style.setProperty(key,value);};
  set('--cdq-workspace-top',top+'px');set('--cdq-workspace-bottom',bottom+'px');
  root.dataset.cdqWorkspaceOwner=ownerKey();
  const accessState=typeof cdqAccessState==='undefined'?'ready':cdqAccessState,account=typeof utilisateurCourantEmail==='undefined'?'':String(utilisateurCourantEmail||'');
  const reader=$('#cdqReaderFrame');if(reader){reader.dataset.workspaceRoute??=active;reader.hidden=!canRead()&&!['pending','checking'].includes(accessState);root.classList.toggle('cdq-workspace-reader-open',!reader.hidden);const readerTop=root.classList.contains('cdq-desktop-v2676')?top:Math.max(0,Math.ceil(header?.getBoundingClientRect().bottom||0));reader.style.setProperty('height',Math.max(0,h-readerTop-bottom)+'px','important');set('--cdq-workspace-top',readerTop+'px');}
  const payload={type:'CDQ_WORKSPACE_LAYOUT_V2638',top,bottom,route:active,owner:ownerKey(),account,accessState,canRead:canRead()};
  const signature=JSON.stringify(payload);if(measure.last!==signature){measure.last=signature;window.parent.postMessage(payload,location.origin);}
}
function iconTheme(){if(window.cdqIconThemesV2514?.getStyle)return window.cdqIconThemesV2514.getStyle();try{return JSON.parse(localStorage.getItem('cdqIconThemeV2514:'+calibrationIdentity().email)||'null')?.style||'current';}catch{return 'current';}}
function syncHeadings(){
  const icon=path=>'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="'+path+'"/></svg>';
  for(const [head,title] of [
    ['.cdq-im-top','.cdq-im-title strong'],
    ['.cdq-workspace-head','h2'],
    ['.cdq-invoice-title','h2'],
    ['#cdqReportOverlayV2578 header','h2'],
    ['.cdq-cal-head','h2'],
    ['.deadline-head','h2'],
    ['.cdq-settings-head-v2967','h2']
  ])for(const h of $$(head)){
    h.setAttribute('data-cdq-heading-v2671','');
    $(title,h)?.setAttribute('data-cdq-heading-title-v2671','');
    const layout=$('.cdq-im-head',h)||h;
    layout.setAttribute('data-cdq-heading-layout-v2675','');
    const key=h.closest('#deadline-panel')?'deadline':h.closest('#cdqSettingsModalV2294')?'settings':h.closest('#cdqCatalogPageV2721')?'catalog':h.closest('#cdqOpportunityBoardV2721')?'opportunities':h.closest('#cdqTrashPageV2713')?'trash':h.closest('#cdqCalibrationDialogV2565')?'calibration':h.closest('#cdqInventoryModernV2592')?'inventory':h.closest('#cdqInvoicePageV2590')?'invoices':h.closest('#cdqReportOverlayV2578')?'report':h.closest('#cdqCalculPageV2638')?'calcul':h.closest('#cdqOpportunitiesPageV2638')?'opportunities':'dossier';
    const ink=window.cdqThemeBlueV2965.accent(key==='catalog'&&document.documentElement.dataset.cdqPalette==='light'?'#59616b':navColors[key],iconTheme());
    if(h.style.getPropertyValue('--cdq-close-ink')!==ink)h.style.setProperty('--cdq-close-ink',ink);
    let visual=$(':scope > [data-cdq-heading-icon-v2675]',layout);
    if(!visual){visual=document.createElement('span');visual.dataset.cdqHeadingIconV2675='';visual.setAttribute('aria-hidden','true');layout.prepend(visual);}
    const theme=iconTheme();const source=$(key==='deadline'?'.bottom-nav-item[data-open-deadlines] > :is(span,svg,img,div,i)':'.bottom-nav-item[data-workspace-route="'+key+'"] > :is(span,svg,img,div,i)'),art=source?.outerHTML||(key==='deadline'?$(':scope > img',h)?.outerHTML:null)||(key==='settings'?window.cdqHdArtworkV2963?.('settings',theme):null)||(key==='report'?window.cdqActionArtworkV2657?.('report',theme,document.documentElement.dataset.cdqPalette||'dark'):null)||workspaceIcon(key,theme);if(visual.dataset.theme!==theme||visual.dataset.art!==art){visual.innerHTML=art;visual.dataset.theme=theme;visual.dataset.art=art;}
    // Sprite artwork is painted by a navigation-only pseudo-element. Carry its
    // actual image and tile coordinates into the heading's independent square.
    if(source?.classList.contains('cdq-icon-host-v2514')){
      const sprite=visual.firstElementChild,paint=getComputedStyle(source,'::after');
      const styles={'background-image':paint.backgroundImage,'background-size':paint.backgroundSize,'background-position':paint.backgroundPosition,'background-repeat':'no-repeat','clip-path':paint.clipPath,filter:paint.filter,'visibility':'visible'};
      for(const [property,value]of Object.entries(styles))if(sprite.style.getPropertyValue(property)!==value)sprite.style.setProperty(property,value,'important');
    }
    const original=$(':scope > .cdq-calibration-indicator',layout);if(original)original.setAttribute('hidden','');
    if(h.matches('.cdq-invoice-title')){
      let center=$('[data-cdq-heading-center-v2675]',h);if(!center){center=$('h2',h)?.parentElement;center?.setAttribute('data-cdq-heading-center-v2675','');}
    }else{const title=$('h2',layout),center=$('.cdq-im-title',layout)||(title?.parentElement!==layout?title?.parentElement:title);center?.setAttribute('data-cdq-heading-center-v2675','');}

    for(const b of $$('[data-workspace-close],[data-inv-close],[data-report-close],[data-cal-close],#cdqImClose,.cdq-settings-close-v2708,[data-field="close"]',h)){
      if(b.hasAttribute('data-cdq-heading-close-v2671'))continue;
      b.setAttribute('data-cdq-heading-close-v2671','');b.innerHTML=icon('M6 6l12 12 M18 6L6 18');
    }
    for(const b of $$('[data-report-back],[data-cal-back],#cdqImBack',h)){
      if(window.cdqPcTrail)continue;
      if(b.hasAttribute('data-cdq-heading-back-v2671'))continue;
      b.setAttribute('data-cdq-heading-back-v2671','');b.innerHTML=icon('M19 12H5 M11 6l-6 6 6 6');
    }
  }
}
function activeOverlay(){
  const settings=document.getElementById('cdqSettingsModalV2294');
  if(settings&&!settings.hidden&&settings.style.display==='flex')return 'settings';
  return document.getElementById('deadline-panel')?.open?'deadlines':'';
}
function syncNav(){
  syncHeadings();
  const nav=$('.bottom-nav');if(!nav)return;
  document.documentElement.dataset.cdqWorkspaceUnlocked=calibrationIdentity().email?'true':'false';
  for(const [label,key] of [['Calcul','calcul'],['Catalogue','catalog'],['Opportunités','opportunities'],['Inventaire','inventory'],['Factures','invoices']]){
    if($('[data-workspace-route="'+key+'"]',nav))continue;
    const b=document.createElement('button');b.type='button';b.className='bottom-nav-item';b.dataset.workspaceRoute=key;if(key==='invoices')b.id='cdqInvoicesNavButton';b.setAttribute('aria-label',label);b.innerHTML='<span'+(['inventory','invoices'].includes(key)?'':' class="cdq-workspace-icon"')+'>'+workspaceIcon(key)+'</span><small>'+label+'</small>';nav.append(b);
  }
  for(const b of $$('.bottom-nav-item',nav))if(['drive','favorites','report','opportunityBoard'].includes(b.dataset.workspaceRoute)||['Drive général','Mon Drive','Favoris','Rapport','Gestion des opportunités'].includes($('small',b)?.textContent.trim()))b.remove();
  syncHome();
  const theme=iconTheme();document.documentElement.dataset.cdqIconStyle=theme;for(const [selector,key]of [['[data-drive-back] .cdq-drive-action-icon','back'],['[data-drive-favorites] .cdq-drive-action-icon','favorite'],['[data-drive-root] .cdq-drive-action-icon','root'],['[data-drive-refresh] .cdq-drive-action-icon','refresh']])for(const host of $$(selector))if(host.dataset.theme!==theme){host.dataset.theme=theme;host.innerHTML=driveActionArt(key,theme);}
  const overlay=activeOverlay();
  for(const [button,route] of [[nav.querySelector('[data-open-deadlines]'),'deadlines'],[nav.querySelector('#cdqPcSettingsNavV2871'),'settings']]){
    if(!button)continue;
    const selected=overlay===route;
    if(button.dataset.cdqCurrent!==String(selected))button.dataset.cdqCurrent=String(selected);
    if(button.getAttribute('aria-current')!==(selected?'page':'false'))button.setAttribute('aria-current',selected?'page':'false');
  }
  for(const b of $$('.bottom-nav-item',nav)){
    const name=$('small',b)?.textContent.trim(),key=labels[name]||b.dataset.workspaceRoute;if(!key)continue;b.dataset.workspaceRoute=key;
    const current=(!overlay && (active&&active!=='report'?key===(active==='opportunityBoard'?'opportunities':active):key==='home'))?'true':'false';if(b.dataset.cdqCurrent!==current)b.dataset.cdqCurrent=current;
    if(b.getAttribute('aria-current')!==(current==='true'?'page':'false'))b.setAttribute('aria-current',current==='true'?'page':'false');
    if(['calcul','opportunities','drive','catalog','opportunityBoard'].includes(key)){
      let host=$(':scope > span',b);const business=['catalog','opportunityBoard'].includes(key),drawing=host?.querySelector('svg[data-commercial-icon]');if(host&&(host.dataset.workspaceTheme!==theme||(business&&(!drawing||drawing.dataset.commercialIcon!==key||drawing.dataset.iconTheme!==theme)))){host.className='cdq-workspace-icon';host.innerHTML=workspaceIcon(key,theme);host.dataset.workspaceTheme=theme;}
    }
    const color=window.cdqThemeBlueV2965.accent(key==='catalog'&&document.documentElement.dataset.cdqPalette==='light'?'#59616b':navColors[key]||'#48ceff',theme);if(b.style.getPropertyValue('--cdq-nav-accent')!==color)b.style.setProperty('--cdq-nav-accent',color);
    const label=$('small',b);if(label){for(const prop of ['color','-webkit-text-fill-color'])if(label.style.getPropertyValue(prop)!=='var(--cdq-nav-label,var(--cdq-ink))')label.style.setProperty(prop,'var(--cdq-nav-label,var(--cdq-ink))','important');}
  }
  for(const svg of $$('svg[data-commercial-icon]'))if(svg.dataset.iconTheme!==theme){const markup=commercialIcon(svg.dataset.commercialIcon,theme);if(markup)svg.outerHTML=markup;}
  // The saved order is authoritative once installed. Sorting twice moves live
  // icons on every mutation, even when the final order does not change.
  if(typeof window.cdqInterfaceV2708?.applyOrder==='function')window.cdqInterfaceV2708.applyOrder();
  else {
    const sorted=$$('.bottom-nav-item',nav).sort((a,b)=>(order.indexOf(a.dataset.workspaceRoute)+1||99)-(order.indexOf(b.dataset.workspaceRoute)+1||99));
    sorted.forEach((b,i)=>{if(nav.children[i]!==b)nav.insertBefore(b,nav.children[i]||null);});
  }
  measure();
}
function status(p,text,error=false){let el=$('[data-workspace-status]',p);if(!el){el=document.createElement('p');el.dataset.workspaceStatus='';el.className='cdq-workspace-status';el.setAttribute('role','status');$('.cdq-workspace-body',p).append(el);}el.textContent=text;el.classList.toggle('cdq-workspace-error',error);}
function hidePages(){
  const reader=$('#cdqReaderFrame');if(reader)reader.hidden=true;
  window.cdqInventoryModernV2592?.close?.();window.cdqFacturesV2590?.close?.();window.cdqRapportsV2578?.close?.();
  for(const id of new Set(Object.values(pageByRoute))){const p=$('#'+id);if(!p)continue;if(p instanceof HTMLDialogElement){if(p.open)p.close();}else p.hidden=true;}
  for(const p of $$('.modal-overlay')){if(/access|music|auth|biometric/i.test(p.id))continue;if(getComputedStyle(p).display!=='none')p.style.display='none';}
  for(const p of $$('dialog[open]')){if(/access|auth|biometric/i.test(p.id))continue;p.close();}
  document.documentElement.classList.remove('cdq-report-open-v2578','cdq-inventory-modern-open-v2592','cdq-invoice-open-v2590');
}
export function navigate(route,{toggle=false,adopt=false,userInitiated=false}={}){
  if(!adopt&&document.documentElement.classList.contains('cdq-workspace-reader-open')){
    if(userInitiated){pendingNavigation={route,toggle};window.parent.postMessage({type:'CDQ_WORKSPACE_READER_NAV_V2677',userInitiated:true,readerSession:document.documentElement.dataset.cdqReaderSessionV2679},location.origin);}
    return;
  }
  const favorites=route==='favorites';
  if(route==='drive'||favorites)route='dossier';if(route==='home')route='';if(toggle&&active===route)route='';
  if(!calibrationIdentity().email)return;
  const target=$('#'+pageByRoute[route]);
  if(!adopt)hidePages();else if(active&&active!==route){for(const [key,id] of Object.entries(pageByRoute)){const p=$('#'+id);if(p&&p!==target){if(p instanceof HTMLDialogElement&&p.open)p.close();else if(!(p instanceof HTMLDialogElement)){p.hidden=true;if(p.id===pageByRoute.settings)p.style.display='none';}}}}
  active=route;document.documentElement.classList.toggle('cdq-workspace-open',!!route);document.documentElement.dataset.cdqWorkspace=route;
  if(!route){driveEpoch++;opportunityEpoch++;document.getElementById('companyMenu')?.style.setProperty('display','none');measure();syncNav();return;}
  if(!adopt){
    if(route==='dossier')openDrive(favorites?'favorites':'drive', !favorites);
    else if(route==='calcul')openCalcul();
    else if(route==='opportunities')openOpportunities();
    else if(route==='catalog')commercial.openCatalog();
    else if(route==='opportunityBoard')commercial.openBoard();
    else if(route==='report')window.cdqRapportsV2578?.open?.();
    else if(route==='calibration')window.cdqCalibrationV2565?.open?.();
    else if(route==='inventory')(window.cdqInventoryModernV2592?.resume||window.cdqInventoryModernV2592?.open)?.();
    else if(route==='invoices')(window.cdqFacturesV2590?.resume||window.cdqFacturesV2590?.open)?.();
    else if(route==='trash')openTrash();
    else if(route==='settings')window.cdqOpenSettingsV2294?.();
  }
  measure();syncNav();
  if(route==='report'&&!$('#cdqReportOverlayV2578:not([hidden])')){active='';document.documentElement.classList.remove('cdq-workspace-open');syncNav();}
}
function syncHome(){
  restoreDossierControls();
  document.querySelectorAll('#companyMenu .cdq-company-drive').forEach(button=>button.remove());
  const wrapper=$('.company-wrapper');
  if(wrapper&&!$('#cdqCreateClientV2640')){
    const create=document.createElement('button');create.type='button';create.id='cdqCreateClientV2640';create.className='company-reset-button';create.textContent='+';create.title='Créer un nouveau dossier client';create.setAttribute('aria-label','Créer un nouveau dossier client');
    create.onclick=()=>{if(!canWrite())return;try{if(companyId())window.cdqClientRenameV2665?.open({id:companyId(),nom:companyName()});else ouvrirCreationDossier();}catch(e){window.afficherErreur?.(e);}};wrapper.append(create);
  }
  const create=$('#cdqCreateClientV2640');if(create){
    const editing=!!companyId(),mode=editing?'rename':'create';create.hidden=false;create.disabled=!canWrite();
    if(create.dataset.companyAction!==mode){create.dataset.companyAction=mode;
      create.innerHTML=editing?'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m16 3 5 5M3 21l5-1L21 7a2 2 0 0 0-4-4L4 16z"/></svg>':'+';
      create.title=editing?'Modifier le nom de la compagnie':'Créer une nouvelle compagnie';create.setAttribute('aria-label',create.title);
    }
  }
  let actions=$('#cdqClientActionsV2640');const files=$('#filesContainer');
  if(!actions&&files){actions=document.createElement('div');actions.id='cdqClientActionsV2640';actions.className='cdq-workspace-actions';
    actions.innerHTML='<button type="button" data-client-folder>Nouveau dossier</button><button type="button" data-client-list>Liste de balances</button><button type="button" data-client-report>Nouveau rapport</button>';files.before(actions);
    $('[data-client-folder]',actions).onclick=()=>{if(!companyId()||!canWrite())return;try{ouvrirCreationDossier();}catch(e){window.afficherErreur?.(e);}};
    $('[data-client-report]',actions).onclick=()=>{if(companyId()&&canWrite())window.cdqRapportsV2578?.menu();};
    $('[data-client-list]',actions).onclick=()=>{if(companyId()&&canRead())window.cdqBalanceListV2638?.menu?.();};
  }
  if(actions){for(const [attr,key,label]of [['data-client-folder','newfolder','Nouveau dossier'],['data-client-list','list','Liste de balances'],['data-client-report','report','Nouveau rapport']]){const b=actions.querySelector('['+attr+']'),theme=iconTheme(),signature=theme+'|2799';if(b&&b.dataset.materialDrawing!==signature){const art=window.cdqMaterialIconV2799?.(key,theme)||workspaceIcon(key,theme);b.innerHTML='<span class="cdq-material-client-icon" aria-hidden="true">'+art+'</span><span>'+label+'</span>';b.dataset.materialDrawing=signature;}}}
  if(actions){
    const selected=!!companyId(), read=canRead(), write=canWrite();
    const hidden=!!active||!read;
    if(actions.hidden!==hidden)actions.hidden=hidden;
    $('[data-client-folder]',actions).disabled=!selected||!write;
    $('[data-client-report]',actions).disabled=!selected||!write;
    $('[data-client-list]',actions).disabled=!selected||!read;
  }
}
function drivePage(){return page(pageByRoute.dossier,driveState.mode==='favorites'?'Favoris':'Dossiers');}
const trashAccount=()=>String(window.cdqGoogleDefaultAccountV2294?.()||localStorage.getItem('cdqDefaultGoogleAccountV2294')||calibrationIdentity().email||'').trim().toLowerCase();
const selectedDriveAccountV2752=()=>String(window.cdqGoogleDefaultAccountV2294?.()||localStorage.getItem('cdqDefaultGoogleAccountV2294')||calibrationIdentity().email||'').trim().toLowerCase();
const trashClient=createDriveTrashClientV2713({identity:trashAccount,allowed:canRead,writable:canWrite,rpc,actor:()=>String(calibrationIdentity().email||'').trim().toLowerCase(),controller:()=>selectedDriveActionsV2752,selected:legacyTrashV2717({identity:selectedDriveAccountV2752,allowed:canRead,writable:canWrite,native:()=>null,oauth:()=>window.google?.accounts?.oauth2||window.parent.google?.accounts?.oauth2,clientId:()=>window.CDQ_GOOGLE_AUTH_CONFIG?.clientId||window.parent.CDQ_GOOGLE_AUTH_CONFIG?.clientId})});
let selectedDriveEpochV2752=0;
const selectedDriveActionsV2752=createSelectedDriveControllerV2752({client:trashClient,account:selectedDriveAccountV2752,actor:()=>String(calibrationIdentity().email||'').trim().toLowerCase(),allowed:canWrite,context:()=>selectedDriveEpochV2752,refresh:payload=>rpc('cdqPrepareSelectedDriveDeletionV2752',payload)});
window.cdqSelectedDriveActionsV2752=selectedDriveActionsV2752;
let trashEpoch=0,trashState={owner:'',items:[],next:'',query:'',loading:false,loaded:false};
function openTrash(){
 const p=page(pageByRoute.trash,'Corbeille');p.hidden=false;
 if(!canRead()){status(p,'Accès Drive requis.',true);return;}
 if(trashState.owner!==trashAccount()){trashClient.reset();trashState={owner:trashAccount(),items:[],next:'',query:'',loading:false,loaded:false};}
 if(!$('[data-trash-list]',p)){
  $('.cdq-workspace-body',p).innerHTML='<div class="cdq-context-3011" data-trash-account></div><input class="cdq-workspace-search" data-trash-search type="search" placeholder="Rechercher dans la corbeille" aria-label="Rechercher dans la corbeille"><div class="cdq-workspace-actions"><button type="button" data-trash-refresh>Actualiser</button></div><div class="cdq-workspace-list" data-trash-list></div><div class="cdq-workspace-actions"><button type="button" data-trash-more>Charger la suite</button></div><p data-workspace-status role="status" class="cdq-workspace-status"></p>';
  $('[data-trash-search]',p).oninput=e=>{trashState.query=e.target.value;renderTrash();};
  $('[data-trash-refresh]',p).onclick=async()=>{try{await trashClient.authorize();await loadTrash();}catch(e){status(p,e.message,true);}};$('[data-trash-more]',p).onclick=()=>loadTrash(true);
 }
 $('[data-trash-account]',p).textContent=trashAccount();renderTrash();if(!trashState.loaded)loadTrash();
}
async function loadTrash(append=false){
 if(trashState.loading)return;const epoch=++trashEpoch,owner=ownerKey(),google=trashAccount(),p=$('#'+pageByRoute.trash);trashState.loading=true;renderTrash();status(p,'Chargement…');
 try{const r=await trashClient.list(append?trashState.next:'');if(epoch!==trashEpoch||owner!==ownerKey()||google!==trashAccount()||!canRead())return;
  const seen=new Set();trashState.items=(append?[...trashState.items,...r.files]:r.files).filter(x=>!seen.has(x.id)&&seen.add(x.id));trashState.next=r.next;trashState.loaded=true;status(p,trashState.items.length+' élément(s)'+(r.next?' · autres éléments disponibles':''));
 }catch(e){if(epoch===trashEpoch&&owner===ownerKey()&&google===trashAccount())status(p,e.message,true);}
 finally{if(epoch===trashEpoch){trashState.loading=false;renderTrash();}}
}
function renderTrash(){
 const p=$('#'+pageByRoute.trash),list=$('[data-trash-list]',p);if(!list)return;list.replaceChildren();
 $('[data-trash-refresh]',p).disabled=trashState.loading;$('[data-trash-more]',p).disabled=trashState.loading;$('[data-trash-more]',p).hidden=!trashState.next;
 const items=trashState.items.filter(x=>x.name.toLocaleLowerCase('fr').includes(trashState.query.toLocaleLowerCase('fr')));
 for(const item of items){const row=document.createElement('article');row.className='cdq-workspace-row cdq-trash-row-v2713';const kind=driveFileKindV2699({kind:item.folder?'folder':'file',mimeType:item.mimeType,nom:item.name});row.innerHTML='<div class="open">'+driveFileIconV2710(kind.key,kind.label)+'<span><strong>'+esc(item.name)+'</strong><small>'+esc(kind.label)+'</small></span></div><button type="button" data-trash-restore>Restaurer</button>';
  const b=$('[data-trash-restore]',row);b.disabled=!canWrite()||!item.canRestore;b.onclick=async()=>{if(!canWrite())return;const epoch=trashEpoch,owner=ownerKey(),google=trashAccount();b.disabled=true;status(p,'Restauration…');try{await trashClient.restore(item.id);if(epoch!==trashEpoch||owner!==ownerKey()||google!==trashAccount()||!canRead())return;window.dispatchEvent(new CustomEvent('cdq:file-restored-v2746',{detail:{id:String(item.id),folder:item.folder===true,confirmed:true,owner:String(calibrationIdentity().email||'').trim().toLowerCase(),driveAccount:google}}));trashState.items=trashState.items.filter(x=>x.id!==item.id);driveCache.invalidate();renderTrash();status(p,'Élément restauré.');}catch(e){if(epoch===trashEpoch&&owner===ownerKey()&&google===trashAccount()){status(p,e.message,true);b.disabled=!canWrite()||!item.canRestore;}}};list.append(row);
 }
 if(!items.length)list.innerHTML='<section class="cdq-workspace-card"><h3>'+esc(trashState.loading?'Chargement…':trashState.query?'Aucun résultat':trashState.loaded?(trashState.next?'Aucun élément CDQ sur cette page':'Corbeille vide'):'Corbeille')+'</h3></section>';
}
function driveCacheKey(mode,id){return ownerKey()+'|'+mode+'|'+id;}
function openDrive(mode, fromNavigation=false){
  const p=drivePage();p.hidden=false;if(!canRead()){$('.cdq-workspace-body',p).innerHTML='<section class="cdq-workspace-card"><h3>Lecture seule</h3><p>Les dossiers et favoris restent masqués sans accès Drive.</p></section>';return;}
  if(mode==='favorites'&&driveState.mode==='drive')driveState.lastDriveId=driveState.id||GENERAL;
  const id=mode==='favorites'?'':fromNavigation?GENERAL:driveState.mode==='drive'?driveState.id||GENERAL:driveState.lastDriveId||GENERAL;
  driveState={...driveState,mode,id,query:''};loadDrive(false);
}
async function loadDrive(append=false,id=driveState.id,force=false){
  const p=drivePage(),mode=driveState.mode,key=driveCacheKey(mode,id),epoch=++driveEpoch,account=ownerKey();
  if(!append&&id!==driveState.id){
    driveState.query='';
    $('.cdq-workspace-body',p).scrollTop=0;
  }
  driveState.id=id;if(mode==='drive')driveState.lastDriveId=id;driveState.loading=true;
  const old=driveCache.peek(id,mode);if(!append){driveState.items=old?.items||[];driveState.crumbs=old?.crumbs||[];driveState.token=old?.nextPageToken||'';}driveState.loading=!old||append;renderDrive();status(p,old&&!append?driveState.items.length+' élément(s)':'Chargement…');
  try{const result=append?await rpc(mode==='favorites'?'obtenirFavorisGenerauxCDQV2521':'obtenirDossierGeneralCDQV2521',...(mode==='favorites'?[driveState.token]:[id,driveState.token])):await driveCache.request(id,mode,{force});if(epoch!==driveEpoch||account!==ownerKey()||!['dossier','favorites'].includes(active))return;
    const seen=new Set();driveState.items=(append?[...driveState.items,...(result.items||[])]:result.items||[]).filter(x=>!seen.has(x.id)&&seen.add(x.id));driveState.crumbs=result.crumbs||[];driveState.token=result.nextPageToken||'';driveState.loading=false;
    if(mode==='drive')driveCache.prefetch(driveState.items);renderDrive();status(p,driveState.items.length+' élément(s)'+(driveState.token?' · autres éléments disponibles':''));
  }catch(e){if(epoch===driveEpoch&&account===ownerKey()){driveState.loading=false;renderDrive();status(p,e.message,true);}}
}
function renderDrive(){
  const previousControl=document.activeElement;
  const keepCommand=previousControl?.closest?.('#cdqDrivePageV2638') &&
    ['refresh','favorites','root','back'].find(key=>previousControl.matches('[data-drive-'+key+']'));

  const p=drivePage(),body=$('.cdq-workspace-body',p),mode=driveState.mode;const label=mode==='favorites'?'Favoris':'Dossiers',heading=$('.cdq-workspace-head h2',p);
  if(heading.textContent!==label){heading.textContent=label;p.setAttribute('aria-label',label);}
  body.innerHTML='<input class="cdq-workspace-search" data-drive-search type="search" aria-label="Rechercher dans cette liste" placeholder="Rechercher dans cette liste" value="'+esc(driveState.query)+'"><div class="cdq-workspace-actions cdq-drive-toolbar"><button type="button" data-drive-back><span class="cdq-drive-action-icon">'+driveActionArt('back',iconTheme())+'</span>Retour</button><button type="button" data-drive-root><span class="cdq-drive-action-icon">'+driveActionArt('root',iconTheme())+'</span>Racine</button><button type="button" data-drive-favorites aria-pressed="'+(mode==='favorites')+'"><span class="cdq-drive-action-icon">'+driveActionArt('favorite',iconTheme())+'</span>Favoris</button><button type="button" data-drive-refresh><span class="cdq-drive-action-icon">'+driveActionArt('refresh',iconTheme())+'</span>Actualiser</button></div><nav class="cdq-workspace-crumbs" aria-label="Chemin du dossier"></nav><div class="cdq-workspace-list" data-drive-list></div><div class="cdq-workspace-actions"><button data-drive-more>Charger la suite</button></div><p data-workspace-status role="status" class="cdq-workspace-status"></p>';
  $('[data-drive-search]',p).oninput=e=>{driveState.query=e.target.value;renderDriveRows(p);};
  $('[data-drive-back]',p).disabled=mode!=='favorites'&&driveState.crumbs.length<2;$('[data-drive-back]',p).onclick=()=>mode==='favorites'?openDrive('drive'):loadDrive(false,driveState.crumbs.at(-2).id);
  $('[data-drive-favorites]',p).onclick=()=>openDrive('favorites');
  $('[data-drive-root]',p).onclick=()=>{driveState.mode='drive';active='dossier';document.documentElement.dataset.cdqWorkspace=active;syncNav();loadDrive(false,GENERAL);};$('[data-drive-refresh]',p).onclick=()=>loadDrive(false,driveState.id,true);
  
  if(window.cdqPcTrail){
    const steps=mode==='favorites'
      ? [['Drive',()=>openDrive('drive')],['Favoris']]
      : driveState.crumbs.map(c=>[c.id===GENERAL?'Drive':c.nom,()=>loadDrive(false,c.id)]);
    if(mode==='drive'&&driveState.crumbs[0]?.id!==GENERAL){
      steps.unshift(['Drive',()=>loadDrive(false,GENERAL)]);
    }
    // Utiliser le même parent pour Retour et pour le bouton latéral,
    // même si le service a omis la racine Drive du chemin retourné.
    const back=$('[data-drive-back]',p);
    back.disabled=steps.length<2;
    back.onclick=steps.at(-2)?.[1]||null;
    const nav=$('.cdq-workspace-crumbs',p);
    if(mode==='drive'&&driveState.loading&&!driveState.crumbs.length)nav.setAttribute('aria-busy','true');
    window.cdqPcTrail.render(body,steps,nav);
  }else for(const crumb of mode==='favorites'?[]:driveState.crumbs){const b=document.createElement('button');b.textContent=crumb.nom;b.onclick=()=>loadDrive(false,crumb.id);$('.cdq-workspace-crumbs',p).append(b);}
  $('[data-drive-more]',p).hidden=!driveState.token;$('[data-drive-more]',p).disabled=driveState.loading;$('[data-drive-more]',p).onclick=()=>loadDrive(true);renderDriveRows(p);
  if(keepCommand){
    const next=$('[data-drive-'+keepCommand+']',p);
    (next.disabled?$('[data-drive-root]',p):next).focus({preventScroll:true});
  }
}
function renderDriveRows(p){
  const list=$('[data-drive-list]',p);list.replaceChildren();const q=driveState.query.toLocaleLowerCase('fr'),items=driveState.items.filter(x=>(x.nom+' '+(x.path||'')).toLocaleLowerCase('fr').includes(q));
  for(const item of items){const row=document.createElement('article');row.className='cdq-workspace-row';const kind=driveFileKindV2699(item);row.dataset.driveKind=kind.key;row.innerHTML='<button type="button" class="open">'+driveFileIconV2710(kind.key,kind.label)+'<span><strong>'+esc(item.nom)+'</strong><small>'+esc(item.path||kind.label)+'</small></span></button><button type="button" class="pin" aria-label="'+esc(item.favori?'Retirer des favoris':'Ajouter aux favoris')+'" aria-pressed="'+!!item.favori+'">'+(item.favori?'★':'☆')+'</button>';
    if(item.kind==='folder')$('.open',row).onpointerenter=()=>driveCache.request(item.id).catch(()=>{});
    $('.open',row).onclick=async()=>{if(item.kind==='folder'){driveState.mode='drive';active='dossier';document.documentElement.dataset.cdqWorkspace=active;syncNav();await loadDrive(false,item.id);}else try{if(item.inClientTree===false){
      const url=new URL('https://drive.google.com/open');url.searchParams.set('id',item.id);url.searchParams.set('authuser',calibrationIdentity().email);
      window.open(url.href,'_blank','noopener');
    }else if(item.mimeType==='application/pdf')await window.cdqOpenPdfV2520?.(item.id,{nom:item.nom});else if(item.mimeType==='application/vnd.google-apps.spreadsheet')await window.cdqOpenSheetV2526?.(item.id);else window.open('https://drive.google.com/file/d/'+encodeURIComponent(item.id)+'/view','_blank','noopener');}catch(e){status(p,e.message,true);}};
    const pin=$('.pin',row);pin.onclick=async()=>{pin.disabled=true;try{const r=await rpc('definirFavoriGeneralCDQV2521',item.id,!item.favori);item.favori=r.favori;driveCache.invalidate();if(driveState.mode==='favorites')driveState.items=driveState.items.filter(x=>x.id!==item.id||item.favori);if(!p.hidden)renderDriveRows(p);}catch(e){status(p,e.message,true);}finally{pin.disabled=false;}};
    row.dataset.fileName=item.nom;if(item.inClientTree!==false)installDriveActionsV2699(row,item,{favorite:()=>pin.click(),rpc,canWrite});list.append(row);
  }
  if(!items.length)list.innerHTML='<section class="cdq-workspace-card"><h3>'+esc(q?'Aucun résultat':driveState.loading?'Chargement…':driveState.mode==='favorites'?'Aucun favori':'Dossier vide')+'</h3><p>'+esc(driveState.mode==='favorites'?'Touchez l’étoile d’un dossier ou d’un fichier pour le retrouver ici.':'Les dossiers s’ouvrent dans cette page; utilisez le chemin pour remonter.')+'</p></section>';
}
function field(label,name,value='',unit=''){return '<label>'+esc(label)+'<input name="'+name+'" inputmode="decimal" value="'+esc(value)+'" placeholder="'+esc(unit)+'"></label>';}
function units(name){return '<label>Unité<select name="'+name+'">'+['kg','g','mg','lb','oz','t'].map(u=>'<option>'+u+'</option>').join('')+'</select></label>';}
function calculatorCard(title,form){return '<section class="cdq-workspace-card"><h3>'+title+'</h3>'+form+'</section>';}
function openCalcul(){
  const p=page(pageByRoute.calcul,'Calcul');p.hidden=false;if($('[data-calcul-form]',p))return;const body=$('.cdq-workspace-body',p);
  body.innerHTML=calculatorCard('Divisions et GRADS','<p class="cdq-workspace-hint">Nombre de divisions = capacité maximale ÷ échelon. Les unités sont converties automatiquement. GRADS correspond au nombre de divisions pour les indicateurs qui emploient ce réglage.</p><form data-calcul-form="divisions"><div class="cdq-workspace-grid">'+field('Capacité maximale','capacity','5000')+units('capacityUnit')+field('Échelon','increment','0,5')+units('incrementUnit')+'</div><div class="cdq-workspace-actions"><button>Calculer</button></div><output class="cdq-workspace-result" aria-live="polite"></output></form>')+
    calculatorCard('Kilogrammes ↔ livres','<p class="cdq-workspace-hint">Facteur utilisé : 1 kg = 2,20462 lb.</p><form data-calcul-form="convert"><div class="cdq-workspace-grid">'+field('Valeur','value','1')+'<label>Conversion<select name="direction"><option value="kg">kg → lb</option><option value="lb">lb → kg</option></select></label></div><div class="cdq-workspace-actions"><button>Convertir</button></div><output class="cdq-workspace-result" aria-live="polite"></output></form>');
  const tabs=document.createElement('nav');tabs.className='cdq-calcul-tabs-v2668';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Choisir un calcul');
  const labels=['Divisions et GRADS','Conversion'];
  const panels=Array.from(body.children);panels.forEach((panel,i)=>{const key=$('[data-calcul-form]',panel).dataset.calculForm;
    panel.id='cdqCalculPanel-'+key;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','cdqCalculTab-'+key);
    const tab=document.createElement('button');tab.type='button';tab.id='cdqCalculTab-'+key;tab.setAttribute('role','tab');tab.setAttribute('aria-controls',panel.id);tab.dataset.calculTab=key;tab.textContent=labels[i];
    tab.onclick=()=>{for(const [j,other] of panels.entries()){other.hidden=j!==i;tabs.children[j].setAttribute('aria-selected',String(j===i));tabs.children[j].tabIndex=j===i?0:-1;}};tabs.append(tab);
  });body.prepend(tabs);tabs.firstElementChild.click();
  tabs.onkeydown=e=>{const i=Array.from(tabs.children).indexOf(document.activeElement);if(i<0)return;let next;if(e.key==='ArrowRight'||e.key==='ArrowDown')next=(i+1)%panels.length;else if(e.key==='ArrowLeft'||e.key==='ArrowUp')next=(i+panels.length-1)%panels.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=panels.length-1;else return;e.preventDefault();tabs.children[next].click();tabs.children[next].focus();};
  for(const form of $$('[data-calcul-form]',p))form.onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(form)),out=$('output',form);try{out.classList.remove('cdq-workspace-error');
    if(form.dataset.calculForm==='divisions'){const r=divisions(v.capacity,v.increment,v.capacityUnit,v.incrementUnit);out.textContent=fmt(r.count)+' divisions · GRADS = '+fmt(r.count)+(r.whole?'':' · résultat non entier : vérifiez la capacité et l’échelon.');}
    else if(form.dataset.calculForm==='convert'){const to=v.direction==='kg'?'lb':'kg';out.textContent=convertMass(v.value,v.direction,to).toLocaleString('fr-CA',{maximumFractionDigits:5})+' '+to;}
  }catch(e){out.textContent=e.message;out.classList.add('cdq-workspace-error');}};
}
function openOpportunities(){
  const p=page(pageByRoute.opportunities,'Opportunités','Suivi commercial CDQ');p.hidden=false;if(!canRead()){$('.cdq-workspace-body',p).innerHTML='<section class="cdq-workspace-card"><h3>Lecture seule</h3><p>Les opportunités et les modifications restent masquées sans accès Drive.</p></section>';return;}
  if(!$('[data-op-form]',p)){
    $('.cdq-workspace-body',p).innerHTML=opportunityTabs('create')+'<section class="cdq-workspace-card"><h3>Nouvelle opportunité</h3><form data-op-form><div class="cdq-workspace-grid"><label class="wide cdq-op-required">Nom de l’opportunité<input name="titre" maxlength="180" required placeholder="Projet ou besoin du client"></label><label class="cdq-op-required">Nom du compte<input name="clientNom" maxlength="180" required value="'+esc(companyName())+'"></label><label>Contact<input name="contact" maxlength="180"></label><label class="cdq-op-required">Type de vente<select name="typeVente" required><option value="">Aucune</option>'+saleTypesV2699.map(t=>'<option>'+esc(t)+'</option>').join('')+'</select></label><label class="cdq-op-required">Date de réception<input name="dateReception" type="date" required></label><label class="cdq-op-required">Pipeline<select name="pipeline" required>'+pipelinesV2699.map(t=>'<option '+(t===pipelinesV2699[1]?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label><label class="cdq-op-required">Étape<select name="etape" required>'+stagesV2699.map(t=>'<option>'+esc(t)+'</option>').join('')+'</select></label><label>Date de clôture<input name="dateCloture" type="date"></label><label>Valeur estimée (CAD)<input name="montant" inputmode="decimal"></label><label>Prochain suivi<input name="suivi" type="date"></label><label>Responsable<input name="responsable" value="'+esc(typeof utilisateurCourantNomRapport!=='undefined'?utilisateurCourantNomRapport:'')+'" maxlength="120"></label><label class="wide">Notes<textarea name="notes" maxlength="1450"></textarea></label></div><div class="cdq-workspace-actions"><button class="primary" data-op-save>Créer l’opportunité</button></div></form></section><input type="search" class="cdq-workspace-search" data-op-search aria-label="Rechercher une opportunité" placeholder="Client, titre ou étape"><div data-op-list class="cdq-workspace-list"></div><p data-workspace-status role="status" class="cdq-workspace-status"></p>';
    $('[data-opportunity-view=manage]',p).onclick=()=>navigate('opportunityBoard');
    $('[data-opportunity-view=create]',p).onclick=()=>{};
    $('[data-op-search]',p).oninput=()=>renderOpportunities(p);
    $('[data-op-form]',p).onsubmit=async e=>{e.preventDefault();const form=e.target,b=$('[data-op-save]',p);b.disabled=true;const payload=Object.fromEntries(new FormData(form));payload.clientId=payload.clientNom===companyName()?companyId():'';payload.requestId=form.dataset.requestId||(form.dataset.requestId='op-'+crypto.randomUUID());try{const r=await rpc('cdqEnregistrerOpportuniteV2638',encodeOpportunityV2699(payload));if(!r?.ok||!r.item)throw Error('Enregistrement non confirmé.');opportunityEpoch++;opportunities=[decodeOpportunityV2699(r.item),...opportunities.filter(x=>x.id!==r.item.id)];form.reset();delete form.dataset.requestId;renderOpportunities(p);status(p,'Opportunité enregistrée.');}catch(e){status(p,e.message,true);}finally{b.disabled=!canWrite();}};
  }
  $('[data-op-save]',p).disabled=!canWrite();for(const input of $$('[data-op-form] input,[data-op-form] select,[data-op-form] textarea',p))input.disabled=!canWrite();renderOpportunities(p);
  const epoch=++opportunityEpoch;status(p,'Actualisation…');rpc('cdqListerOpportunitesV2638').then(r=>{if(epoch!==opportunityEpoch)return;opportunities=(r.items||[]).map(decodeOpportunityV2699);if(!p.hidden){renderOpportunities(p);status(p,opportunities.length+' opportunité(s)');}}).catch(e=>{if(epoch===opportunityEpoch)status(p,e.message,true);});
}
function renderOpportunities(p){
  commercial.renderBoard();
  const list=$('[data-op-list]',p);if(!list)return;const query=$('[data-op-search]',p).value.toLocaleLowerCase('fr');list.replaceChildren();
  for(const item of opportunities.filter(x=>(x.titre+' '+x.clientNom+' '+x.etape).toLocaleLowerCase('fr').includes(query))){const card=document.createElement('article');card.className='cdq-workspace-card';card.innerHTML='<span class="cdq-opportunity-badge">'+esc(item.etape)+'</span><h3>'+esc(item.titre)+'</h3><p>'+esc(item.clientNom)+(item.contact?' · '+esc(item.contact):'')+'</p><p>'+esc(item.montant?fmt(item.montant)+' CAD':'Valeur à préciser')+(item.suivi?' · suivi : '+esc(item.suivi):'')+'</p><p class="cdq-workspace-hint">'+esc(item.responsable)+'</p><p class="cdq-workspace-hint">'+esc([item.typeVente,item.pipeline,item.dateReception?'Réception : '+item.dateReception:'',item.dateCloture?'Clôture : '+item.dateCloture:''].filter(Boolean).join(' · '))+'</p><p>'+esc(item.notes)+'</p><label>Étape<select data-op-stage>'+stagesV2699.map(t=>'<option '+(t===item.etape?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>';
    const select=$('[data-op-stage]',card);select.disabled=!canWrite();select.onchange=async()=>{select.disabled=true;try{const r=await rpc('cdqEnregistrerOpportuniteV2638',encodeOpportunityV2699({...item,etape:select.value,expectedRevision:item.revision,requestId:'op-'+crypto.randomUUID()},{existing:true}));if(!r?.ok||!r.item)throw Error('Enregistrement non confirmé.');opportunityEpoch++;Object.assign(item,decodeOpportunityV2699(r.item));commercial.renderBoard();$('.cdq-opportunity-badge',card).textContent=item.etape;status(p,'Étape enregistrée.');}catch(e){select.value=item.etape;status(p,e.message,true);}finally{select.disabled=!canWrite();}};list.append(card);
  }
  if(!list.children.length)list.innerHTML='<section class="cdq-workspace-card"><h3>Aucune opportunité</h3><p>Créez un suivi pour un besoin futur, une soumission ou un projet client.</p></section>';
}
function adoptPages(){
  if(!calibrationIdentity().email)return;
  for(const [route,id] of Object.entries(pageByRoute)){
    if(['drive','favorites','dossier','calcul','opportunities','catalog','opportunityBoard'].includes(route))continue;const p=$('#'+id);if(!p)continue;
    const shown=p instanceof HTMLDialogElement?p.open:!p.hidden&&(route!=='settings'||getComputedStyle(p).display!=='none');
    if(shown&&active!==route){navigate(route,{adopt:true});return;}
  }
  const p=$('#'+pageByRoute[active]);if(p&&(p instanceof HTMLDialogElement?!p.open:p.hidden||active==='settings'&&getComputedStyle(p).display==='none')){active='';document.documentElement.classList.remove('cdq-workspace-open');syncNav();}
}
function restoreDossierControls(){const host=document.querySelector('.desktop-main')||document.body;for(const name of ['selectionBar','filesContainer','sendArea','message']){const el=document.getElementById(name);if(el&&el.closest('#cdqDossierPageV2638'))host.append(el);}}
function clearPrivate(){selectedDriveEpochV2752++;commercial.reset();trashEpoch++;trashClient.reset();trashState={owner:'',items:[],next:'',query:'',loading:false,loaded:false};document.getElementById(pageByRoute.trash)?.remove();pendingNavigation=null;homeAfterReader=false;homeReaderSource=null;driveEpoch++;opportunityEpoch++;driveCache.clear();opportunities=[];driveState={mode:'drive',id:GENERAL,lastDriveId:GENERAL,items:[],crumbs:[],token:'',query:'',loading:false};restoreDossierControls();for(const id of ['cdqDossierPageV2638','cdqDrivePageV2638','cdqOpportunitiesPageV2638'])$('#'+id)?.remove();hidePages();active='';document.documentElement.classList.remove('cdq-workspace-open');syncNav();}
const workspaceChromeV2724='.bottom-nav,#appHeader,.company-wrapper,#companyMenu,.top-bar,#cdqTopActionsV2204,#cdqClientActionsV2640,#selectionBar,#sendArea,#message';
const workspacePagesV2724='.cdq-workspace-page,#cdqInventoryModernV2592,#cdqInvoicePageV2590,#cdqCalibrationDialogV2565,#cdqReportOverlayV2578,#cdqReaderFrame,dialog,.modal-overlay';
const workspaceHeadingsV2724='.cdq-im-top,.cdq-workspace-head,.cdq-invoice-title,.cdq-cal-head,.deadline-head,.cdq-settings-head-v2967,#cdqReportOverlayV2578 header';
const workspaceDecorationV2724='.cdq-workspace-icon,.cdq-icon-host-v2514,[data-cdq-heading-icon-v2675],[data-cdq-heading-close-v2671],[data-cdq-heading-back-v2671]';
function workspaceStructureV2724(node){return node.nodeType===1&&(node.matches(workspaceChromeV2724+','+workspacePagesV2724+','+workspaceHeadingsV2724)||!!node.querySelector(workspaceChromeV2724+','+workspacePagesV2724+','+workspaceHeadingsV2724));}
function workspaceMutationV2724(record){
  const target=record.target;
  if(record.type==='attributes')return record.oldValue!==target.getAttribute(record.attributeName)&&(target===document.documentElement||target.matches(workspaceChromeV2724+','+workspacePagesV2724+','+workspaceHeadingsV2724+',.bottom-nav-item,[data-cdq-heading-back-v2671]'));
  const nodes=[...record.addedNodes,...record.removedNodes];
  if(nodes.some(workspaceStructureV2724))return true;
  if(target.nodeType===1&&target.closest('.bottom-nav'))return true;
  if(target.nodeType!==1||target.closest(workspaceDecorationV2724))return false;
  return !!target.closest(workspaceChromeV2724+','+workspaceHeadingsV2724);
}
function observeWorkspaceV2724(){
  new MutationObserver(records=>{
    if(records.some(r=>[...r.removedNodes].some(n=>n.nodeType===1&&(n.id==='cdqReaderFrame'||n.querySelector('#cdqReaderFrame'))))&&!document.getElementById('cdqReaderFrame'))document.documentElement.classList.remove('cdq-workspace-reader-open');
    if(records.some(workspaceMutationV2724))schedule();
  }).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeOldValue:true,attributeFilter:['hidden','open','class','data-workspace-route','data-cdq-current','data-cdq-palette','data-cdq-workspace']});
}
function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;if(observedOwner!==ownerKey()){observedOwner=ownerKey();clearPrivate();}syncNav();adoptPages();});}
function returnHome(){
  homeAfterReader=false;homeReaderSource=null;navigate('');
  try{deselectionnerCompagnie();if(typeof cdqDossierOuvertId!=='undefined')cdqDossierOuvertId=null;if(typeof cdqDossierOuvertNom!=='undefined')cdqDossierOuvertNom='';}catch{}
  syncNav();window.scrollTo({top:0,left:0,behavior:'auto'});
}
function readerClosed(){if(homeAfterReader)returnHome();else if(pendingNavigation){const target=pendingNavigation;pendingNavigation=null;navigate(target.route,{toggle:target.toggle});}}
function readerCancelled(){homeAfterReader=false;homeReaderSource=null;pendingNavigation=null;}
function requestHome(){
  const reader=$('#cdqReaderFrame');
  if(document.documentElement.classList.contains('cdq-workspace-reader-open')){
    homeAfterReader=true;
    if(reader&&!reader.hidden){homeReaderSource=reader.contentWindow;homeReaderSource?.postMessage({type:'CDQ_READER_REQUEST_CLOSE'},new URL(reader.src||location.href,location.href).origin);}
    else window.parent.postMessage({type:'CDQ_WORKSPACE_READER_HOME_V2640',userInitiated:true,readerSession:document.documentElement.dataset.cdqReaderSessionV2679},location.origin);
    return;
  }
  returnHome();
}
function back(){
 const overlay=document.querySelector('dialog[open]:not(#cdqCalibrationDialogV2565)');
 if(overlay){if(overlay.querySelector('.copy-cancel,button[data-cancel]'))overlay.querySelector('.copy-cancel,button[data-cancel]').click();else overlay.dispatchEvent(new Event('cancel',{cancelable:true}));return true;}
 const calibration=document.querySelector('#cdqCalibrationDialogV2565');
 if(active==='calibration'&&calibration?.open){const b=calibration.querySelector('[data-cal-back]');if(b)b.click();else{calibration.close();navigate('');}return true;}
 if(active==='dossier'){if(driveState.mode==='favorites')openDrive('drive');else if(driveState.crumbs.length>1)loadDrive(false,driveState.crumbs.at(-2).id);else navigate('');return true;}
 if(['calcul','opportunities','trash','catalog','opportunityBoard','settings'].includes(active)){navigate('');return true;}
 return false;
}
function start(){
  observedOwner=ownerKey();syncNav();window.ouvrirCorbeilleDrive=()=>navigate('trash',{userInitiated:true});
  // Capture at window before legacy navigation handlers. The same route closes,
  // another route switches; unsaved invoice inputs remain in their existing DOM.
  const overlayChanges=new MutationObserver(syncNav);
  const observeSettings=()=>{
    const modal=document.getElementById('cdqSettingsModalV2294');
    if(modal)overlayChanges.observe(modal,{attributes:true,attributeFilter:['style','hidden']});
    if(modal&&!modal.hidden&&getComputedStyle(modal).display!=='none'){
      if(document.documentElement.classList.contains('cdq-workspace-reader-open')){
        modal.hidden=true;modal.style.display='none';navigate('settings',{userInitiated:true});return;
      }
      if(active!=='settings'){navigate('settings',{adopt:true});return;}
    }
    syncNav();
  };
  const deadlinePanel=document.getElementById('deadline-panel');
  if(deadlinePanel)overlayChanges.observe(deadlinePanel,{attributes:true,attributeFilter:['open']});
  window.addEventListener('cdq:settings-opened',observeSettings);
  observeSettings();
  window.addEventListener('click',e=>{
    const b=e.target.closest?.('.bottom-nav-item,#cdqPcSettingsNavV2871');
    if(!b)return;
    const overlay=activeOverlay();
    if(overlay==='settings'&&b.id!=='cdqPcSettingsNavV2871')document.getElementById('cdqSettingsCloseV2294')?.click();
    if(overlay==='deadlines'&&!b.hasAttribute('data-open-deadlines'))deadlinePanel.querySelector('[data-field=close]')?.click();
  },true);
  window.addEventListener('click',e=>{const b=e.target.closest?.('.bottom-nav-item');if(!b)return;const route=b.dataset.workspaceRoute||labels[$('small',b)?.textContent.trim()];if(!route)return;e.preventDefault();e.stopImmediatePropagation();if(route==='home'){requestHome();return;}if(document.documentElement.classList.contains('cdq-desktop-v2676')&&active===route)return;navigate(route,{toggle:true,userInitiated:true});},true);
  window.addEventListener('message',e=>{if(!homeReaderSource||e.source!==homeReaderSource)return;if(e.data?.type==='CDQ_READER_CLOSE')readerClosed();if(e.data?.type==='CDQ_READER_CLOSE_CANCELLED_V2640')readerCancelled();});
  const choose=window.choisirCompagnie;if(typeof choose==='function')window.choisirCompagnie=function(...args){const r=choose.apply(this,args);if(canRead()){navigate('');window.cdqFastContextV2642?.warm(companyId());}schedule();return r;};
  if(window.cdqDriveV2521){window.cdqDriveV2521.open=()=>navigate('dossier');window.cdqDriveV2521.openFavorites=()=>navigate('favorites');window.cdqDriveV2521.close=()=>{if(['dossier','favorites'].includes(active))navigate('');};}
  window.addEventListener('resize',measure,{passive:true});window.visualViewport?.addEventListener('resize',measure,{passive:true});
  if(window.ResizeObserver){const ro=new ResizeObserver(measure);for(const el of [$('#appHeader'),$('.bottom-nav')])if(el)ro.observe(el);}
  observeWorkspaceV2724();
  document.addEventListener('cdq:icons-changed',schedule);window.addEventListener('storage',schedule);window.addEventListener('cdq:access-ready',schedule);window.addEventListener('cdq:drive-cleared-v2632',clearPrivate);window.addEventListener('cdq:access-state-v2527',e=>{if(e.detail!=='ready')clearPrivate();});
  // Existing data modules are bundled and may be warmed only after both checks.
  window.addEventListener('cdq:drive-ready-v2632',()=>{if(!canRead())return;setTimeout(()=>{if(canRead())driveCache.request(GENERAL).then(r=>driveCache.prefetch(r.items)).catch(()=>{});},250);});
  // CDQ 30.11: a confirmed removal may emit unit notifications before
  // the group receipt. The absence of ok is not a failure or a group success.
  let pendingDriveRefresh3011;
  function clearDriveRefresh3011(){
    const ticket=pendingDriveRefresh3011;
    if(ticket)clearTimeout(ticket.timer);
    pendingDriveRefresh3011=null;
  }
  function finishDriveRefresh3011(ticket){
    if(!ticket||ticket!==pendingDriveRefresh3011)return;
    clearDriveRefresh3011();
    if(ticket.epoch===driveEpoch&&ticket.account===ownerKey()&&ticket.id===driveState.id&&
       ticket.mode===driveState.mode&&active==='dossier'&&canRead())loadDrive(false,ticket.id,true);
  }
  window.addEventListener('cdq:drive-cleared-v2632',clearDriveRefresh3011);
  window.addEventListener('cdq:delete-batch-finished',({detail})=>{
    const ticket=pendingDriveRefresh3011;
    if(ticket&&ticket.client===detail?.clientId&&ticket.account===ownerKey()&&
       detail.owner===calibrationIdentity().email)finishDriveRefresh3011(ticket);
  });
  for(const event of ['cdq:copied','cdq:moved','cdq:renamed','cdq:deleted'])window.addEventListener(event,({detail})=>{
    if(detail?.owner&&detail.owner!==calibrationIdentity().email)return;
    clearDriveRefresh3011();
    driveCache.invalidate();
    if(active!=='dossier'||!canRead())return;
    const client=detail?.clientId;
    if(event==='cdq:deleted'&&client&&detail.engineDeletionV2754===true&&detail.pending===false&&
       detail.ok===undefined&&!detail.requestId&&!detail.restored&&
       window.cdqFileDeletionV2746?.activeForClient?.(client)){
      // Quarantine any earlier read. A missing group receipt must not
      // leave the visible folder stale, even if the connection drops.
      const ticket={client,account:ownerKey(),id:driveState.id,mode:driveState.mode,epoch:++driveEpoch};
      pendingDriveRefresh3011=ticket;
      ticket.timer=setTimeout(()=>finishDriveRefresh3011(ticket),1200);
      return;
    }
    loadDrive(false,driveState.id,true);
  });
}
window.cdqWorkspaceV2638={prepareNavigation:syncNav,navigate,back,driveCache,measure,readerClosed,readerCancelled,active:()=>active,version:'26.77'};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();



