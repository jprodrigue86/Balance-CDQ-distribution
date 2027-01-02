import {openLocalWorkbook,workbookLabel,sameWorkbook} from './sheet-launcher-v2526.mjs';
import {sharedNavigationIconV2685} from './navigation-art-v2685.mjs';
import {createCommercialWorkspace,commercialIcon,opportunityTabs} from './commercial-lazy-v2751.mjs';
import {driveFileIconV2710} from './drive-file-icons-v2710.mjs';
import {navigationStyleV2708} from './navigation-style-v2708.mjs';
import {divisions,convertMass} from './weighing-calculations-v2638.mjs';
import {calibrationIdentity,calibrationRpc} from './calibration-feedback-v2566.mjs';
import {createDriveCache} from './drive-cache-v2677.mjs';
import {saleTypesV2699,pipelinesV2699,stagesV2699,encodeOpportunityV2699,decodeOpportunityV2699,driveFileKindV2699} from './opportunity-fields-v2699.mjs';
import {installDriveActionsV2699} from './drive-actions-v2699.mjs';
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

function driveNativeArt(key,theme) {
  if(theme==='metal-music' && ['back','favorite','refresh','search'].includes(key)) {
    const hd=window.cdqHdArtworkV2963?.(key,theme);
    if(hd)return hd;
  }
  if(theme!=='metal-music' || !['back','favorite','refresh'].includes(key))
    return window.cdqHdArtworkV2963?.(key,theme)||window.cdqActionArtworkV2657?.(key,theme)||workspaceIcon(key,theme);

  const id='cdqDriveArt-'+key;
  const skull=(x,y,scale,eyes)=>`
    <g transform="translate(${x} ${y}) scale(${scale})">
      <path d="M0-24C-14-24-23-15-22-2L-19 7Q-21 13-12 14L-10 21Q0 25 10 21L12 14Q21 13 19 7L22-2C23-15 14-24 0-24Z"
            fill="url(#${id}-steel)" stroke="#020918" stroke-width="3.3"/>
      <path d="M-18-6Q-14-20 0-21Q12-20 17-11Q2-17-18-6" fill="#fbfdff" opacity=".38"/>
      <path d="M-17 2L-12 8L-18 9L-14 12L-9 12L-7 17L-10 19L-13 14L-18 13Z
               M17 2L12 8L18 9L14 12L9 12L7 17L10 19L13 14L18 13Z" fill="#344762"/>
      <path d="M-17-7Q-21 9-10 8Q-4 7-2-1ZM17-7Q21 9 10 8Q4 7 2-1Z
               M0 3L-4 11L0 10L4 11Z" fill="#010711"/>
      <path d="M-15-2L-5 1Q-14 9-15-2M15-2L5 1Q14 9 15-2" fill="${eyes}"/>
      <path d="M-9 14Q0 17 9 14M0 15V23M-6 14L-5.5 22M6 14L5.5 22" fill="none" stroke="#081226" stroke-width="2.8"/>
    </g>`;

  let body;
  if(key==='back') {
    // Contour bleu mat d'un seul tenant, sans filtre lumineux ni biseau blanc.
    body=`<path d="M5 43L45 6V26C78 25 95 48 89 86C81 65 67 57 45 60V80Z"
                 stroke="#156dde" stroke-width="6.5" stroke-linejoin="round" fill="#0b234d"/>
          ${skull(40,43,.96,'#45edff')}`;
  } else if(key==='favorite') {
    body=`<path d="M48 6L61 33L91 37L69 58L75 88L48 74L21 88L27 58L5 37L35 33Z"
                 stroke="url(#${id}-blue)" stroke-width="6.5" stroke-linejoin="round" fill="#0a1932"/>
          <path d="M48 15L48 48L39 35ZM80 39L48 48L68 51ZM69 80L48 48L56 72ZM27 80L48 48L30 61ZM16 39L48 48L36 38Z"
                fill="#435c87"/>
          ${skull(48,51,.93,'#ffc13e')}`;
  } else {
    const arrow='M5 44C7 10 48-9 76 16L86 6L91 38L59 34L68 25C49 7 20 20 17 44Z';
    body=`<path d="${arrow}" fill="url(#${id}-blue)" stroke="#082962" stroke-width="2" stroke-linejoin="round"/>
          <path d="${arrow}" transform="rotate(180 48 48)" fill="url(#${id}-blue)" stroke="#082962" stroke-width="2" stroke-linejoin="round"/>
          ${skull(48,48,1,'#48eaff')}`;
  }
  return `<svg data-cdq-drive-art="${key}" viewBox="0 0 96 96" aria-hidden="true" focusable="false" fill="none" stroke="none">
    <defs>
      <radialGradient id="${id}-steel" cx=".4" cy=".36" r=".72">
        <stop stop-color="#fff"/><stop offset=".49" stop-color="#dbe5f1"/>
        <stop offset=".83" stop-color="#75859c"/><stop offset="1" stop-color="#23374f"/>
      </radialGradient>
      ${key==='back'?'':`<linearGradient id="${id}-blue" x1="0" y1="0" x2=".7" y2=".85">
        <stop stop-color="#0a3fba"/><stop offset=".33" stop-color="#328cff"/>
        <stop offset=".5" stop-color="#63ceff"/><stop offset=".69" stop-color="#1353d7"/>
        <stop offset="1" stop-color="#0b6ef6"/>
      </linearGradient>`}
    </defs>
    ${body}
  </svg>`;
}

export function workspaceIcon(key,style='current'){
  if(key==='pdf')return '<svg data-file-icon="pdf" viewBox="0 0 64 64" aria-hidden="true"><image href="./assets/theme-blue-2965/pdf.webp" width="64" height="64"/></svg>';
  if(key==='refresh')return '<svg'+(style==='metal-music'?' data-cdq-minor-v2965="refresh"':'')+' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 5v5h-5M4 19v-5h5"/><path d="M19.4 9.4A7.8 7.8 0 0 0 6 6.8M4.6 14.6A7.8 7.8 0 0 0 18 17.2"/></svg>';
  const material=window.cdqMaterialIconV2799?.(key,style);if(material)return material;
  const businessIcon=commercialIcon(key,style);if(businessIcon)return businessIcon;
  const matching=navigationStyleV2708(key,style);if(matching)return matching;
  const special=globalThis.window?.cdqSpecialIconsV2658?.svg(key,style);if(special)return special;
  if(!['current','minimal','dark-pro','metal-music','isometric'].includes(style))style='current';
  if(style==='metal-music'&&['calcul','opportunities','drive'].includes(key))return sharedNavigationIconV2685(key,'cdq-workspace-art-v2639','data-icon-theme');
  const badge={sheet:'XLS',doc:'DOC',slides:'PPT'}[key];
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
const labels={Accueil:'home',Dossier:'dossier',Dossiers:'dossier',Favoris:'favorites',Rapport:'report',Calibration:'calibration',Calcul:'calcul',Inventaire:'inventory',Catalogue:'catalog','Dépenses':'invoices',Opportunités:'opportunities','Gestion des opportunités':'opportunityBoard',Réglages:'settings',Corbeille:'trash'};
const order=[...new Set(Object.values(labels))];
const driveRoutes=new Set(['drive','favorites','dossier','trash','catalog','opportunities','opportunityBoard','inventory','invoices','report']);
const navColors={home:'#2466ff',dossier:'#ff49b6',favorites:'#ffd34d',report:'#458fff',calibration:'#00deee',calcul:'#ff8b19',inventory:'#aa4dff',catalog:'#dce2e9',opportunityBoard:'#21e966',invoices:'#ffd839',opportunities:'#21e966',drive:'#48ceff',settings:'#af8bdc',trash:'#ff3544'};
// Relevé 2026-12-24 (E) : le slogan « La qualité, un souci partagé » ferme
// aussi les pages workspace, au bout du défilement — clone du pied de
// l'accueil du sélecteur (même œuvre, styles du document hôte).
function brandFooterCloneV3044(){
  const src=[...document.querySelectorAll('.brand-footer')].find(n=>!n.closest('.cdq-workspace-page'));
  if(!src)return null;
  const f=src.cloneNode(true);f.removeAttribute('id');return f;
}
function page(id,title,subtitle=''){
  let p=$('#'+id);if(p)return p;p=document.createElement('section');p.id=id;p.className='cdq-workspace-page';p.hidden=true;p.setAttribute('aria-label',title);if(subtitle)p.setAttribute('aria-description',subtitle);
  p.innerHTML='<header class="cdq-workspace-head"><h2>'+esc(title)+'</h2><button type="button" data-workspace-close aria-label="Fermer la page">×</button></header><main class="cdq-workspace-body"></main>';
  document.body.append(p);$('[data-workspace-close]',p).onclick=()=>navigate('');const pied=brandFooterCloneV3044();if(pied)p.append(pied);return p;
}
const commercial=createCommercialWorkspace({owner:ownerKey,canRead,canWrite,rpc,page,navigate,theme:iconTheme,getOpportunities:()=>opportunities,opportunityEpoch:()=>opportunityEpoch,setOpportunities:items=>{opportunityEpoch++;opportunities=items;},updateOpportunity:item=>{opportunityEpoch++;const old=opportunities.find(x=>x.id===item.id);if(old)Object.assign(old,item);else opportunities.unshift(item);const p=document.getElementById(pageByRoute.opportunities);if(p&&!p.hidden)renderOpportunities(p);}});
function measure(){
  const root=document.documentElement;if(!root.classList.contains('cdq-mobile-layout'))return;
  const header=$('#appHeader'),nav=$('.bottom-nav'),top=root.classList.contains('cdq-desktop-v2676')?(parseFloat(getComputedStyle(root).getPropertyValue('--cdq-pc-top'))||152):Math.max(0,Math.ceil(header?.getBoundingClientRect().bottom||0));
  const h=window.visualViewport?.height||innerHeight,bottom=root.classList.contains('cdq-desktop-v2676')?0:Math.max(0,Math.ceil(h-(nav?.getBoundingClientRect().top||h)));
  const set=(key,value)=>{if(root.style.getPropertyValue(key)!==value)root.style.setProperty(key,value);};
  set('--cdq-workspace-top',top+'px');set('--cdq-workspace-bottom',bottom+'px');
  root.dataset.cdqWorkspaceOwner=ownerKey();
  const accessState=typeof cdqAccessState==='undefined'?'ready':cdqAccessState,account=typeof utilisateurCourantEmail==='undefined'?'':String(utilisateurCourantEmail||'');
  const reader=$('#cdqReaderFrame');if(reader){reader.dataset.workspaceRoute??=active;reader.hidden=!canRead()&&!['pending','checking'].includes(accessState);root.classList.toggle('cdq-workspace-reader-open',!reader.hidden);const readerTop=Math.max(0,Math.ceil(header?.getBoundingClientRect().bottom||0));reader.style.setProperty('height',Math.max(0,h-readerTop-bottom)+'px','important');set('--cdq-workspace-top',readerTop+'px');}
  const payload={type:'CDQ_WORKSPACE_LAYOUT_V2638',top,bottom,route:active,owner:ownerKey(),account,accessState,canRead:canRead()};
  const signature=JSON.stringify(payload);if(measure.last!==signature){measure.last=signature;window.parent.postMessage(payload,location.origin);}
}
function iconTheme(){if(window.cdqIconThemesV2514?.getStyle)return window.cdqIconThemesV2514.getStyle();try{return JSON.parse(localStorage.getItem('cdqIconThemeV2514:'+calibrationIdentity().email)||'null')?.style||'current';}catch{return 'current';}}
// View boxes center the visible metal artwork at 42px inside the existing 44px title slot.
const metalHeadingViews={
  deadline:'31.01 34.69 449.98 449.98',
  folder:'39.74 34.47 432.13 432.13',
  calibration:'17.95 20.40 467.94 467.94',
  calcul:'11.55 8.89 488.90 488.90',
  inventory:'18.87 16.62 472.22 472.22',
  catalogue:'23.06 26.33 458.53 458.53',
  invoices:'14.82 10.32 479.92 479.92',
  opportunities:'19.68 13.35 472.65 472.65',
  settings:'19.69 17.85 472.22 472.22',
  trash:'12.82 14.66 486.76 486.76',
  report:'29.51 33.39 452.97 452.97'
};
function metalHeadingIcon(key,theme){
  if(theme!=='metal-music')return '';
  const mobile=document.documentElement.matches('.cdq-mobile-layout:not(.cdq-desktop-v2676)');
  // Étalonnage uses the home route. Keep its drawing independent of the menu's inline dimensions.
  if(mobile&&key==='home'&&$('.bottom-nav-item[data-cdq-etal] > .cdq-etal-art > img'))key='calibration';
  const artKey=({dossier:'folder',catalog:'catalogue',opportunityBoard:'opportunities'})[key]||key;
  const url=window.cdqHdAssetV2963?.(artKey,theme);
  if(!metalHeadingViews[artKey]||!url)return '';
  // Current mobile WebPs already have consistent transparent margins on their longest side.
  const box=mobile?'0 0 512 512':metalHeadingViews[artKey];
  return '<svg aria-hidden="true" focusable="false" data-heading-art="'+artKey+'" viewBox="'+box+'"><image width="512" height="512" preserveAspectRatio="xMidYMid meet" href="'+url+'"/></svg>';
}
function syncHeadings(){
  const icon=path=>'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="'+path+'"/></svg>';
  for(const [head,title] of [
    ['.cdq-im-top','.cdq-im-title strong'],
    ['.cdq-workspace-head','h2'],
    ['.cdq-invoice-title','h2'],
    ['#cdqReportOverlayV2578 header','h2'],
    ['.cdq-cal-head','h2'],
    ['.deadline-head','h2'],
    ['.cdq-settings-head-v2967','h2'],
    ['.cdq-home-head-v3044','h1']
  ])for(const h of $$(head)){
    h.setAttribute('data-cdq-heading-v2671','');
    $(title,h)?.setAttribute('data-cdq-heading-title-v2671','');
    const layout=$('.cdq-im-head',h)||h;
    layout.setAttribute('data-cdq-heading-layout-v2675','');
    const key=h.classList.contains('cdq-home-head-v3044')?'home':h.closest('#deadline-panel')?'deadline':h.closest('#cdqSettingsModalV2294')?'settings':h.closest('#cdqCatalogPageV2721')?'catalog':h.closest('#cdqOpportunityBoardV2721')?'opportunities':h.closest('#cdqTrashPageV2713')?'trash':h.closest('#cdqCalibrationDialogV2565')?'calibration':h.closest('#cdqInventoryModernV2592,[data-opening-section="inventory"]')?'inventory':h.closest('#cdqInvoicePageV2590,[data-opening-section="invoices"]')?'invoices':h.closest('#cdqReportOverlayV2578')?'report':h.closest('#cdqCalculPageV2638')?'calcul':h.closest('#cdqOpportunitiesPageV2638')?'opportunities':'dossier';
    const ink=window.cdqThemeBlueV2965.accent(key==='catalog'&&document.documentElement.dataset.cdqPalette==='light'?'#59616b':navColors[key],iconTheme());
    if(h.style.getPropertyValue('--cdq-close-ink')!==ink)h.style.setProperty('--cdq-close-ink',ink);
    let visual=$(':scope > [data-cdq-heading-icon-v2675]',layout);
    if(!visual){visual=document.createElement('span');visual.dataset.cdqHeadingIconV2675='';visual.setAttribute('aria-hidden','true');layout.prepend(visual);}
    const theme=iconTheme(),headingArt=metalHeadingIcon(key,theme);const source=$(key==='deadline'?'.bottom-nav-item[data-open-deadlines] > :is(span,svg,img,div,i)':'.bottom-nav-item[data-workspace-route="'+key+'"] > :is(span,svg,img,div,i)'),art=headingArt||source?.outerHTML||(key==='deadline'?$(':scope > img',h)?.outerHTML:null)||(key==='settings'?window.cdqHdArtworkV2963?.('settings',theme):null)||(key==='report'?window.cdqActionArtworkV2657?.('report',theme,document.documentElement.dataset.cdqPalette||'dark'):null)||workspaceIcon(key,theme);if(visual.dataset.theme!==theme||visual.dataset.art!==art){visual.innerHTML=art;visual.dataset.theme=theme;visual.dataset.art=art;}
    // Sprite artwork is painted by a navigation-only pseudo-element. Carry its
    // actual image and tile coordinates into the heading's independent square.
    if(!headingArt&&source?.classList.contains('cdq-icon-host-v2514')){
      const sprite=visual.firstElementChild,paint=getComputedStyle(source,'::after');
      const styles={'background-image':paint.backgroundImage,'background-size':paint.backgroundSize,'background-position':paint.backgroundPosition,'background-repeat':'no-repeat','clip-path':paint.clipPath,filter:paint.filter,'visibility':'visible',width:'44px',height:'44px','min-width':'44px','max-width':'44px','min-height':'44px','max-height':'44px'};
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
      if(b.hasAttribute('data-cdq-heading-back-v2671'))continue;
      b.setAttribute('data-cdq-heading-back-v2671','');b.innerHTML=icon('M19 12H5 M11 6l-6 6 6 6');
    }
  }
}
function syncNav(){
  syncHeadings();
  const nav=$('.bottom-nav');if(!nav)return;
  document.documentElement.dataset.cdqWorkspaceUnlocked=calibrationIdentity().email?'true':'false';
  for(const [label,key] of [['Calcul','calcul'],['Catalogue','catalog'],['Opportunités','opportunities'],['Inventaire','inventory'],['Dépenses','invoices']]){
    if($('[data-workspace-route="'+key+'"]',nav))continue;
    const b=document.createElement('button');b.type='button';b.className='bottom-nav-item';b.dataset.workspaceRoute=key;if(key==='invoices')b.id='cdqInvoicesNavButton';b.setAttribute('aria-label',label);b.innerHTML='<span'+(['inventory','invoices'].includes(key)?'':' class="cdq-workspace-icon"')+'>'+workspaceIcon(key)+'</span><small>'+label+'</small>';nav.append(b);
  }
  for(const b of $$('.bottom-nav-item',nav))if(['drive','favorites','report','opportunityBoard'].includes(b.dataset.workspaceRoute)||['Drive général','Mon Drive','Favoris','Rapport','Gestion des opportunités'].includes($('small',b)?.textContent.trim()))b.remove();
  syncHome();
  const theme=iconTheme();if(document.documentElement.dataset.cdqIconStyle!==theme)document.documentElement.dataset.cdqIconStyle=theme;for(const [selector,key]of [['[data-drive-root] .cdq-drive-action-icon','root'],['[data-drive-back] .cdq-drive-action-icon','back'],['[data-drive-favorites] .cdq-drive-action-icon','favorite'],['[data-drive-refresh] .cdq-drive-action-icon','refresh']])for(const host of $$(selector))if(host.dataset.theme!==theme){host.dataset.theme=theme;host.innerHTML=driveActionArt(key,theme);}
  const deadline=document.getElementById('deadline-panel')?.open===true;
  const calendar=nav.querySelector('[data-open-deadlines]');
  if(calendar){
    const current=deadline?'true':'false';
    if(calendar.dataset.cdqCurrent!==current)calendar.dataset.cdqCurrent=current;
    if(calendar.getAttribute('aria-current')!==(deadline?'page':'false'))calendar.setAttribute('aria-current',deadline?'page':'false');
  }
  for(const b of $$('.bottom-nav-item',nav)){
    if(b===calendar)continue;
    const name=$('small',b)?.textContent.trim(),key=labels[name]||b.dataset.workspaceRoute;if(!key)continue;
    b.toggleAttribute('data-cdq-drive-action',driveRoutes.has(key));
    if(b.dataset.workspaceRoute!==key)b.dataset.workspaceRoute=key;
    const current=(!deadline && (active?key===(active==='opportunityBoard'?'opportunities':active):key==='home'))?'true':'false';if(b.dataset.cdqCurrent!==current)b.dataset.cdqCurrent=current;
    if(b.getAttribute('aria-current')!==(current==='true'?'page':'false'))b.setAttribute('aria-current',current==='true'?'page':'false');
    if(['calcul','opportunities','drive','catalog','opportunityBoard'].includes(key)){
      const host=$(':scope > span',b);
      if(host && (host.dataset.workspaceTheme!==theme || host.dataset.workspaceArtKey!==key || !host.firstElementChild)){
        host.className='cdq-workspace-icon';
        host.innerHTML=workspaceIcon(key,theme);
        host.dataset.workspaceTheme=theme;
        host.dataset.workspaceArtKey=key;
      }
    }
    const color=window.cdqThemeBlueV2965.accent(key==='catalog'&&document.documentElement.dataset.cdqPalette==='light'?'#59616b':navColors[key]||'#48ceff',theme);if(b.style.getPropertyValue('--cdq-nav-accent')!==color)b.style.setProperty('--cdq-nav-accent',color);
    const label=$('small',b);if(label){for(const prop of ['color','-webkit-text-fill-color'])if(label.style.getPropertyValue(prop)!=='var(--cdq-nav-label,var(--cdq-nav-accent))')label.style.setProperty(prop,'var(--cdq-nav-label,var(--cdq-nav-accent))','important');}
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
// Le chargement initial ne doit ni dévoiler l’accueil ni réutiliser un ancien formulaire.
function openSection(route,api,title,loading){
  if(!api?.resumeForNavigation)return (api?.resume||api?.open)?.();
  const waiting=page('cdqOpeningSection',title),account=ownerKey();
  waiting.dataset.openingSection=route;
  status(waiting,loading);
  waiting.hidden=false;
  const current=()=>waiting.isConnected&&!waiting.hidden&&active===route&&account===ownerKey();
  const failure=()=>{
    if(current())status(waiting,'Chargement impossible. Touchez à nouveau l’onglet pour réessayer.',true);
  };
  return api.resumeForNavigation(current).then(()=>{
    if(!current())return;
    const target=document.getElementById(pageByRoute[route]);
    if(target&&!target.hidden)waiting.remove();
    else failure();
  },failure);
}
// La vérification Drive peut faire passer le même compte de lecture à technicien.
// Purger l’ancien rôle avant de reprendre uniquement l’onglet encore en attente.
function resumeWaitingCatalog(){
  if(active!=='catalog'||!canRead()||document.documentElement.classList.contains('cdq-workspace-reader-open'))return;
  const panel=document.getElementById(pageByRoute.catalog);
  if(!panel||panel.hidden||!panel.querySelector('[data-waiting-drive]'))return;
  const email=calibrationIdentity().email;
  if(!email||observedOwner.split('|')[0]!==email)return;
  if(observedOwner!==ownerKey()){observedOwner=ownerKey();clearPrivate();}
  navigate('catalog');
}
function hidePages(){
  document.getElementById('cdqOpeningSection')?.remove();
  const reader=$('#cdqReaderFrame');if(reader)reader.hidden=true;
  window.cdqInventoryModernV2592?.close?.();window.cdqFacturesV2590?.close?.();window.cdqRapportsV2578?.close?.();
  for(const id of new Set(Object.values(pageByRoute))){const p=$('#'+id);if(!p)continue;if(p instanceof HTMLDialogElement){if(p.open)p.close();}else p.hidden=true;}
  for(const p of $$('.modal-overlay')){if(/access|music|auth|biometric/i.test(p.id))continue;if(getComputedStyle(p).display!=='none')p.style.display='none';}
  for(const p of $$('dialog[open]')){if(/access|auth|biometric/i.test(p.id))continue;p.close();}
  document.documentElement.classList.remove('cdq-report-open-v2578','cdq-inventory-modern-open-v2592','cdq-invoice-open-v2590');
}
// A second tap returns to the category root without closing the workspace.
// In particular it must not run hidePages(), cancel OCR or rebuild the calculator.
function reselectCategory(route,p,favorites){
  if(route==='calcul')$('[data-calcul-tab="divisions"]',p)?.click();
  else if(route==='settings')$('#cdq-settings-tab-sizes',p)?.click();
  else if(route==='calibration'){
    if($('[data-cal-comment]',p)?.value.trim()&&!window.confirm('Quitter sans enregistrer le commentaire de calibration ?'))return;
    window.cdqCalibrationV2565?.open?.();
  }else if(route==='catalog'){
    const home=$('[data-catalog-home]',p);
    if(home)home.click();
    else if($('[data-commercial-lazy-status]',p))commercial.openCatalog();
  }else if(route==='dossier'){
    const mode=favorites?'favorites':'drive',id=favorites?'':GENERAL;
    if(driveState.mode!==mode||driveState.id!==id||driveState.query){
      renderedDrive=null;
      drivePositions.delete(locationKey(mode,id));
      driveState.mode=mode;driveState.query='';
      loadDrive(false,id);
    }
  }else if(route==='inventory')window.cdqInventoryModernV2592?.home?.();
  else if(route==='report'){
    const back=$('[data-report-back]',p);
    if(back&&!back.hidden&&!back.disabled)back.click();
  }
  // Factures and Opportunités keep their live forms and pending operations.
  p.scrollTop=0;
  for(const area of $$('.cdq-workspace-body,.cdq-im-body,.cdq-cal-body,.cdq-invoice-shell,.cdq-settings-panel',p))area.scrollTop=0;
}
// Un changement entre deux modules marque une seule étape. Les sous-pages
// du bon restent sous la responsabilité de leur propre routeur.
const panes3103=[]
let restoringPane3103=false,openingFromOne3103=false,calcTabs3103=[]
const paneOwner3103=()=>JSON.stringify([ownerKey(),window.cdqAppSessionV2661?.id,
  window.cdqTerrainHost?.modeState?.()?.role])
function storePane3103(resume){
 if(restoringPane3103)return
 panes3103.push({owner:paneOwner3103(),resume})
 if(panes3103.length>60)panes3103.shift()
}
let departingCalendar3103=null
function rememberPane3103(savedDrive){
 if(departingCalendar3103){
  const resume=departingCalendar3103
  departingCalendar3103=null
  storePane3103(resume)
  return
 }
 const route=active
 // null signifie que la capture a déjà eu lieu sans position à restaurer.
 const drive=savedDrive===undefined&&route==='dossier'?captureDrivePosition():savedDrive
 const page=route?document.getElementById(pageByRoute[route]):null
 const y=page?.scrollTop??window.scrollY,body=page?.querySelector('.cdq-workspace-body'),pos=body?.scrollTop
 const tab=page?.querySelector('[role="tab"][aria-selected="true"]')?.id
 const trail=calcTabs3103.slice()
 storePane3103(()=>{
  navigate(drive?.mode==='favorites'?'favorites':route,{driveResume:drive,userInitiated:true})
  if(active!==route)return
  if(tab){
   const button=document.getElementById(tab)
   if(button?.getAttribute('aria-selected')==='false'&&page?.contains(button))button.click()
  }
  if(route==='calcul')calcTabs3103=trail
  if(page?.isConnected){page.scrollTop=y;if(body?.isConnected)body.scrollTop=pos}
  else if(!route)window.scrollTo({top:y,behavior:'instant'})
 })
}
function returnPane3103(beforeResume){
 if(restoringPane3103)return true
 const prev=panes3103.pop()
 if(!prev)return false
 if(prev.owner!==paneOwner3103()){clearPanes3103();return false}
 restoringPane3103=true
 try{beforeResume?.();prev.resume();return true}finally{restoringPane3103=false}
}
function clearPanes3103(){departingCalendar3103=null;panes3103.length=0;calcTabs3103=[];openingFromOne3103=false}
window.cdqReturn3103=Object.freeze({
 clear:clearPanes3103,
 fromOne(resume,throughHome){
  storePane3103(resume)
  // Une icône du dock utilise Étalonnage comme transition technique.
  // Ne pas transformer cette transition en écran visité.
  if(throughHome){
   openingFromOne3103=true
   setTimeout(()=>{openingFromOne3103=false},0)
  }
 },
 toHome(){if(active||departingCalendar3103)rememberPane3103()},
 toCalendar(){if(!openingFromOne3103)rememberPane3103()},
 fromCalendar(resume){departingCalendar3103=resume},
 toOne(initial){if(!initial)rememberPane3103()},
 pop:returnPane3103
})

export function navigate(route,{reselect=false,adopt=false,userInitiated=false,driveResume=null}={}){
  if(document.documentElement.hasAttribute?.('data-cdq-drive-restricted')&&driveRoutes.has(route))return;
  if((route==='opportunities'||route==='opportunityBoard') &&
     (window.cdqTerrainHost?.modeState?.()?.role || window.cdqTerrainNav?.role?.())==='terrain')return;
  if(route==='deadlines'&&window.cdqCanOpenDeadlinesV3059?.()!==true)return;
  if(!adopt&&document.documentElement.classList.contains('cdq-workspace-reader-open')){
    if(userInitiated){pendingNavigation={route,reselect};window.parent.postMessage({type:'CDQ_WORKSPACE_READER_NAV_V2677',userInitiated:true,readerSession:document.documentElement.dataset.cdqReaderSessionV2679},location.origin);}
    return;
  }
  // The PDF reader resumes a pending destination only after a confirmed close.
  // Go through the calendar's own click handler so it rechecks current access.
  if(route==='deadlines'){
    if(!document.getElementById('deadline-panel')?.open)$('.bottom-nav [data-open-deadlines]')?.click();
    return;
  }
  const leavingSettings=active==='settings';
  const savedDrive=active==='dossier'?captureDrivePosition():null;
  const favorites=route==='favorites';
  if(route==='drive'||favorites)route='dossier';if(route==='home')route='';
  if(!calibrationIdentity().email)return;
  const target=$('#'+pageByRoute[route]);
  if(reselect&&!adopt&&route&&active===route&&target&&!target.hidden&&
     (!(target instanceof HTMLDialogElement)||target.open)){
    reselectCategory(route,target,favorites);
    return;
  }
  if(route&&active!==route){
    if(!openingFromOne3103)rememberPane3103(savedDrive);
    calcTabs3103=[];
  }
  if(adopt)document.getElementById('cdqOpeningSection')?.remove();
  if(!adopt)hidePages();else if(active&&active!==route){for(const [key,id] of Object.entries(pageByRoute)){const p=$('#'+id);if(p&&p!==target){if(p instanceof HTMLDialogElement&&p.open)p.close();else if(!(p instanceof HTMLDialogElement)){p.hidden=true;if(p.id===pageByRoute.settings)p.style.display='none';}}}}
  active=route;document.documentElement.classList.toggle('cdq-workspace-open',!!route);document.documentElement.dataset.cdqWorkspace=route;
  if(!route){driveEpoch++;opportunityEpoch++;document.getElementById('companyMenu')?.style.setProperty('display','none');measure();syncNav();
    if(leavingSettings && document.documentElement.classList.contains('cdq-mobile-layout')){
      requestAnimationFrame(()=>{
        if(active||document.getElementById('deadline-panel')?.open)return;
        const home=$('.bottom-nav [data-workspace-route="home"]');
        home?.focus({preventScroll:true});
        home?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
      });
    }
    return;
  }
  if(!adopt){
    if(route==='dossier')openDrive(favorites?'favorites':'drive', !favorites,driveResume);
    else if(route==='calcul')openCalcul();
    else if(route==='opportunities')openOpportunities();
    else if(route==='catalog')commercial.openCatalog();
    else if(route==='opportunityBoard')commercial.openBoard();
    else if(route==='report')window.cdqRapportsV2578?.open?.();
    else if(route==='calibration')window.cdqCalibrationV2565?.open?.();
    else if(route==='inventory')openSection(route,window.cdqInventoryModernV2592,'Inventaire','Chargement de l’inventaire…');
    else if(route==='invoices')openSection(route,window.cdqFacturesV2590,'Reçus et dépenses','Chargement des reçus…');
    else if(route==='trash')openTrash();
    else if(route==='settings')window.cdqOpenSettingsV2294?.();
  }
  measure();syncNav();
  if(route==='report'&&!$('#cdqReportOverlayV2578:not([hidden])')){resetWorkspaceRoute();}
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
    const editing=!!companyId(),mode=editing?'rename':'create';
    create.hidden=editing&&calibrationIdentity().role!=='admin';create.disabled=create.hidden||!canWrite();
    if(create.dataset.companyAction!==mode){create.dataset.companyAction=mode;
      create.innerHTML=editing?'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m16 3 5 5M3 21l5-1L21 7a2 2 0 0 0-4-4L4 16z"/></svg>':'+';
      create.title=editing?'Modifier le nom de la compagnie':'Créer une nouvelle compagnie';create.setAttribute('aria-label',create.title);
    }
  }
  let actions=$('#cdqClientActionsV2640');const files=$('#filesContainer');
  if(!actions&&files){actions=document.createElement('div');actions.id='cdqClientActionsV2640';actions.className='cdq-workspace-actions';
    actions.innerHTML='<button type="button" data-client-folder>Nouveau dossier</button><button type="button" data-client-list>Liste de balance</button><button type="button" data-client-report>Nouveau rapport</button>';files.before(actions);
    $('[data-client-folder]',actions).onclick=()=>{if(!companyId()||!canWrite())return;try{ouvrirCreationDossier();}catch(e){window.afficherErreur?.(e);}};
    $('[data-client-report]',actions).onclick=()=>{if(companyId()&&canWrite())window.cdqRapportsV2578?.menu();};
    $('[data-client-list]',actions).onclick=()=>{if(companyId()&&canRead())window.cdqBalanceListV2638?.open?.();};
  }
  if(actions){for(const [attr,key,label]of [['data-client-folder','newfolder','Nouveau dossier'],['data-client-list','list','Liste de balance'],['data-client-report','report','Nouveau rapport']]){const b=actions.querySelector('['+attr+']'),theme=iconTheme(),signature=theme+'|2799';if(b&&b.dataset.materialDrawing!==signature){const art=window.cdqMaterialIconV2799?.(key,theme)||workspaceIcon(key,theme);b.innerHTML='<span class="cdq-material-client-icon" aria-hidden="true">'+art+'</span><span>'+label+'</span>';b.dataset.materialDrawing=signature;}}}
  if(actions){
    const onPhone=/BalanceCDQAndroid\//i.test(navigator.userAgent)&&!document.documentElement.classList.contains('cdq-desktop-v2676');
    const selected=!!companyId(),read=canRead(),write=canWrite();
    const hidden=!!active||!read||(!onPhone&&!selected);if(actions.hidden!==hidden)actions.hidden=hidden;
    $('[data-client-folder]',actions).disabled=!write||(onPhone&&!selected);
    $('[data-client-report]',actions).disabled=!write||(onPhone&&!selected);
    if(onPhone)$('[data-client-list]',actions).disabled=!read||!selected;
  }
}
function drivePage(){return page(pageByRoute.dossier,driveState.mode==='favorites'?'Favoris':'Dossiers');}
// Only the old selected-account operations are held. They must not be
// replayed as fresh team deletions after changing providers.
const retiredAccountAction = async () => {
  throw Object.assign(Error('Suppression historique en attente de vérification dans CDQ Drive.'), {
    code:'CDQ_DELETE_UNCONFIRMED'
  });
};
window.cdqSelectedDriveActionsV2752 = Object.freeze({
  account:()=>String(calibrationIdentity().email||'').trim().toLowerCase(),
  authorize:retiredAccountAction, apply:retiredAccountAction
});
function openTrash() {
  const p=page(pageByRoute.trash,'Corbeille'),body=$('.cdq-workspace-body',p);
  p.hidden=false;
  body.replaceChildren();
  const owner=calibrationIdentity().email,key=ownerKey(),session=window.cdqAppSessionV2661?.id;
  if(!owner||!canRead()){status(p,'Votre compte n’a pas accès à la corbeille.',true);return}
  const make=(tag,cls,text)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text)el.textContent=text;
    return el;
  };
  const action=(text,click)=>{
    const b=make('button','',text);b.type='button';b.onclick=click;return b;
  };
  const bar=make('div','cdq-workspace-actions');
  const msg=make('p','cdq-workspace-status');
  msg.setAttribute('role','status');msg.dataset.workspaceStatus='';
  const list=make('section','cdq-workspace-list');
  list.setAttribute('aria-label','Éléments supprimés');
  const refresh=action('',()=>load(null)),more=action('Voir la suite',()=>load(next));
  refresh.title='Actualiser la corbeille';refresh.setAttribute('aria-label','Actualiser la corbeille');
  const icon=make('span','cdq-secondary-icon-v2710','↻');
  icon.setAttribute('aria-hidden','true');
  refresh.append(icon,make('span','','Actualiser'));
  bar.append(refresh);more.hidden=true;
  body.append(bar,msg,list,more);
  p.scrollTop=body.scrollTop=0;
  // A request from an earlier opening, session or account cannot refill the page.
  const same=()=>key===ownerKey()&&session===window.cdqAppSessionV2661?.id&&canRead();
  const current=()=>same()&&active==='trash'&&list.isConnected&&!p.hidden;
  let busy=false,next=null;
  const lock=value=>{
    busy=value;
    list.setAttribute('aria-busy',String(value));
    for(const b of $$('button',body))b.disabled=value;
  };
  function failure(e,writing){
    if(!current())return;
    const code=e?.code||e?.message||'';
    let message='La corbeille est indisponible. Appuyez sur « Actualiser » pour réessayer.';
    if(writing)message='Restauration à vérifier. Actualisez la corbeille avant de réessayer.';
    if(navigator.onLine===false)message='Connexion Internet requise pour consulter la corbeille.';
    else if(code==='CDQ_RESTORE_UPDATE_REQUIRED')message='La restauration complète des rapports exige la mise à jour du serveur.';
    else if(code==='CDQ_RESTORE_INCOMPLETE')message='Restauration à terminer. Actualisez la corbeille pour reprendre le rapport.';
    else if(code==='CDQ_RESTORE_RECHECK')message='Restauration à terminer. Vérifiez le rapport avec une connexion active.';
    else if(code==='LOCAL_EDIT_CONFLICT')message='Une copie plus récente ou en attente est conservée sur cet appareil. Vérifiez-la avant de rouvrir ce rapport.';
    else if(code==='CDQ_NAME_CONFLICT')message='Ce nom existe déjà dans le dossier de destination. Aucun fichier n’a été remplacé.';
    else if(/CHANGED|CONFLICT/.test(code)&&!/^SESSION_/.test(code))message='Cet élément a changé. Actualisez la corbeille.';
    else if(e?.httpStatus===403||e?.httpStatus===401||/SESSION_|ROLE_FORBIDDEN|CDQ_ACCESS_DENIED|CDQ_MEMBER_REQUIRED/.test(code))
      message='Votre accès à la corbeille n’est plus confirmé.';
    // In case the account has lost its access, do not keep old metadata visible.
    setEmptyAvailable(false);
    list.replaceChildren();next=null;more.hidden=true;status(p,message,true);
    if(writing)window.cdqActivityStatusV2745?.announce?.(message,false);
  }
  // L'annonce du serveur est requise même pour un compte administrateur.
  let emptyButton=null;
  const mayEmpty=()=>current()&&calibrationIdentity().email===owner&&calibrationIdentity().role==='admin';
  function setEmptyAvailable(allowed){
    if(allowed&&mayEmpty()){
      if(!emptyButton){
        emptyButton=action('Vider la corbeille',()=>emptyTrash());
        bar.append(emptyButton);
      }
    }else if(emptyButton){
      emptyButton.remove();
      emptyButton=null;
    }
  }
  const elements=n=>n+(n===1?' élément':' éléments');
  async function emptyTrash(preview=null){
    if(!mayEmpty()||busy||!emptyButton?.isConnected)return;
    cancelConfirmation?.();
    lock(true);
    let result;
    try{
      status(p,preview?'Retrait en cours…':'Vérification des éléments de la corbeille…');
      const request=preview?{action:'empty',owner,...preview}:{action:'previewEmpty',owner};
      result=await rpc('cdqTrashV3026',request);
      if(!mayEmpty())return;
      if(result?.ok!==true||result.owner!==owner||!Number.isSafeInteger(result.retained)||result.retained<0||
         typeof result.more!=='boolean'||!/^[0-9a-f]{64}$/.test(result.stamp))throw Error('CDQ_TRASH_UNAVAILABLE');
      if(!preview){
        const {count,stamp,issued,retained,more}=result;
        if(!Number.isSafeInteger(count)||count<0||count>100||!Number.isSafeInteger(issued))throw Error('CDQ_TRASH_UNAVAILABLE');
        if(!count){
          status(p,more?'Aucun élément admissible dans la partie vérifiée.':'Aucun élément ne peut être retiré en toute sécurité.');
          return;
        }
        const panel=make('section','cdq-workspace-actions');
        panel.style.cssText='flex:1 1 100%;min-width:0;margin:0';
        const prompt='Retirer définitivement '+elements(count)+' de la corbeille de CDQ One ?';
        panel.setAttribute('role','group');
        panel.setAttribute('aria-label',prompt);
        const explanation=make('p','','La restauration dans CDQ One ne sera plus possible. Les sauvegardes sont conservées.'+
          (retained?' Éléments protégés ou à vérifier laissés en place · '+retained+'.':'')+
          (more?' Les autres éléments devront être vérifiés dans un autre lot.':''));
        explanation.style.cssText='flex:1 1 100%;margin:0';
        const cancel=()=>{
          cancelConfirmation=null;
          panel.remove();
          status(p,elements(list.childElementCount));
        };
        cancelConfirmation=cancel;
        const back=action('Annuler',()=>{
          if(cancelConfirmation!==cancel||busy||!current())return;
          cancel();
          emptyButton?.focus?.({preventScroll:true});
        });
        const confirm=action('Retirer définitivement ('+count+')',()=>{
          if(cancelConfirmation!==cancel||!panel.isConnected||busy||!mayEmpty())return;
          return emptyTrash({count,issued,stamp});
        });
        status(p,prompt);
        panel.append(explanation,back,confirm);
        bar.append(panel);
        back.focus?.({preventScroll:true});
        return;
      }
      if(result.stamp!==preview.stamp||![result.removed,result.skipped].every(n=>Number.isSafeInteger(n)&&n>=0)||
         result.removed+result.skipped!==preview.count)throw Error('CDQ_TRASH_UNAVAILABLE');
    }catch(e){
      if(!current())return;
      failure(e,false);
      if(preview&&!/SESSION_|ROLE_|ACCESS_|MEMBER_|CHANGED|CONFLICT/.test(e?.code||e?.message||''))
        status(p,'Retrait non confirmé. Actualisez la corbeille pour vérifier le résultat.',true);
      return;
    }finally{if(current())lock(false)}
    // Le reçu est acquis. Une actualisation en échec ne doit pas rejouer le retrait.
    const message='Éléments retirés · '+result.removed+'.'+(result.skipped?' Éléments modifiés et conservés · '+result.skipped+'.':'')+
      (result.retained?' Protégés ou à vérifier · '+result.retained+'.':'')+(result.more?' Autres éléments à vérifier.':'');
    window.cdqActivityStatusV2745?.announce?.(message,!result.skipped);
    if(await load(null)&&mayEmpty())status(p,message,!!result.skipped);
  }
  async function restore(item,committed=null){
    if(!current()||busy||!item.restore||calibrationIdentity().role!=='admin')return;
    lock(true);
    try{
      // Un ancien moteur ne distingue pas les PDF gérés des fichiers ordinaires.
      if(!item.folder&&/\.pdf$/i.test(item.name)&&typeof item.report!=='boolean')throw Error('CDQ_RESTORE_UPDATE_REQUIRED');
      status(p,committed?'Vérification du rapport…':'Restauration en cours…');
      const result=committed||await rpc('cdqTrashV3026',{action:'restore',owner,id:item.id,stamp:item.restore});
      if(result?.ok!==true||result.owner!==owner||result.restored!==item.id)throw Error('CDQ_TRASH_UNAVAILABLE');
      if(!same())return;
      const proof=result.restoreReceipt;
      let message=item.folder?'Dossier restauré.':'Fichier restauré.';
      if(item.report||proof){
        const hint=result.invalidate3039,engine=window.cdqReportEngineSelectorV2754;
        if(!item.report||item.folder||!proof||!hint?.clientId||!hint.restoredRef||
           proof.clientId!==hint.clientId||proof.fileId!==hint.restoredRef||proof.active!==true||
           proof.rowConfirmed!==true||proof.fileConfirmed!==true)throw Error('CDQ_RESTORE_INCOMPLETE');
        // Le serveur a répondu. Une reprise ne doit plus soumettre la mutation.
        committed=result;
        const service=await engine.client();
        if(!same())return;
        engine.invalidateOpen?.({reportId:proof.reportId});
        const record=await service.refreshRestoredV3053(proof,{owner,clientId:hint.clientId,fileId:hint.restoredRef});
        if(!same())return;
        if(record?.account!==owner||record.deleted||record.serverRevision!==proof.revision||
           record.context?.reportId!==proof.reportId||record.context?.fileId!==proof.fileId||record.context?.clientId!==proof.clientId)
          throw Error('CDQ_RESTORE_INCOMPLETE');
        message=record.pending&&proof.listPending?'Rapport réactivé. PDF et liste en mise à jour.':
          record.pending?'Rapport réactivé. PDF en mise à jour.':proof.listPending?'Rapport réactivé. Liste en mise à jour.':'Rapport restauré.';
      }
      window.cdqActivityStatusV2745?.announce?.(message,true);
      // The restore already committed. A refresh failure must not invite a second restore.
      try{
        const hint=result.invalidate3039;
        const client=typeof hint?.clientId==='string'&&/^[A-Za-z0-9_-]{8,256}$/.test(hint.clientId)?hint.clientId:companyId();
        for(const id of new Set([item.id,hint?.restoredRef])){
          if(typeof id==='string'&&id)window.dispatchEvent(new CustomEvent('cdq:file-restored-v2746',{detail:{owner,id,...(proof?{confirmed:true,clientId:proof.clientId,reportId:proof.reportId,reportRevision:proof.revision,fileId:proof.fileId}:{})}}));
        }
        driveCache.invalidate();
        if(client&&same()){
          // Retire reads started before restore, then accept the next server timestamp.
          if(typeof cdqFolderGenerationV20261115!=='undefined'){
            cdqFolderGenerationV20261115.set(client,(cdqFolderGenerationV20261115.get(client)||0)+1);
            if(typeof rafraichissementsEnCours!=='undefined')delete rafraichissementsEnCours[client];
            if(typeof cacheDerniereVerificationCompagnies!=='undefined')delete cacheDerniereVerificationCompagnies[client];
          }
          window.actualiserCompagnieEnArrierePlan?.(client);
        }
        if(item.folder&&same())window.chargerClients?.(true);
      }catch{console.warn('CDQ_RESTORE_REFRESH_UNAVAILABLE');}
    }catch(e){
      const code=e?.code||e?.message||'';
      const retry=item.report===true&&current()&&navigator.onLine!==false&&
        ![401,403].includes(e?.httpStatus)&&!/(SESSION_|ROLE_|ACCESS|MEMBER_REQUIRED|FORBIDDEN|CONFLICT|CHANGED|MISMATCH|AUTHORIZED)/.test(code)&&
        (committed||/CDQ_RESTORE_INCOMPLETE|CDQ_TRASH_UNAVAILABLE|timeout|délai|réseau/i.test(code));
      failure(retry&&committed?Error('CDQ_RESTORE_RECHECK'):e,true);
      // Si le fichier est déjà revenu, la nouvelle ligne de reprise porte
      // une autre empreinte. Relire la corbeille avant toute nouvelle écriture.
      if(retry)list.append(committed?action('Vérifier le rapport',()=>restore(item,committed)):action('Actualiser la corbeille',()=>load(null)));
      return;
    }
    finally{if(current())lock(false)}
    if(current())await load(null);
  }
  // Libellés de l’ancien import. Ne jamais reconstruire un chemin
  // à partir du libellé affiché ni interpréter les autres soulignements.
  const importedFolders=new Map([
    ['Rapports d_étalonnage','Rapports d’étalonnage'],
    ['Rapports d_étalonnages','Rapports d’étalonnages'],
    ['Rapports de service, d_étalonnage et fiches d_examen associés aux clients_',
     'Rapports de service, d’étalonnage et fiches d’examen associés aux clients']
  ]);
  let cancelConfirmation=null;
  function render(item){
    const row=make('article','cdq-workspace-row');
    row.style.flexWrap='wrap';
    const kind=driveFileKindV2699({kind:item.folder?'folder':'file',nom:item.name});
    const label=make('div','open');
    label.style.flex='1 1 155px';
    label.innerHTML=driveFileIconV2710(kind.key,kind.label);
    const date=new Date(item.deleted).toLocaleString('fr-CA',{dateStyle:'medium',timeStyle:'short'});
    const text=make('span');text.style.minWidth='0';
    const available=!!item.restore&&calibrationIdentity().role==='admin';
    const destination=typeof item.location==='string'?item.location:'';
    const title=make('strong','',item.name);
    title.style.whiteSpace='pre-wrap';
    text.append(title);
    const parts=destination.split('/');
    const known=parts.filter(part=>importedFolders.has(part));
    const readable=known.length&&new Set(known.map(part=>importedFolders.get(part))).size===known.length&&
      known.filter(part=>part.startsWith('Rapports d_')).length<=1
      ?known.map(part=>importedFolders.get(part)).join(' / '):'';
    if(available){
      const line=make('small','',destination?'Destination · '+destination:'Destination non précisée');
      line.style.whiteSpace='pre-wrap';
      text.append(line);
      if(readable)text.append(make('small','','Libellé habituel · '+readable));
    }else if(readable){
      text.append(make('small','','Libellé habituel · '+readable));
      text.append(make('small','',(parts.length===1?'Dossier actuel':'Chemin actuel')+' · '+destination));
    }else text.append(make('small','',destination));
    text.append(make('small','','Suppression le '+date));
    if(item.incomplete===true&&item.report===true)text.append(make('strong','','Restauration à terminer'));
    label.append(text);row.append(label);
    if(available){
      const controls=make('div');
      controls.style.cssText='display:flex;flex-wrap:wrap;gap:6px;margin-inline-start:auto';
      const verb=item.incomplete===true&&item.report===true?'Reprendre':'Restaurer';
      const target=item.name+(destination?' dans '+destination:'');
      const button=action(verb,()=>{
        if(busy||!current()||!row.isConnected)return;
        cancelConfirmation?.();
        const cancel=()=>{
          cancelConfirmation=null;
          controls.replaceChildren(button);
        };
        cancelConfirmation=cancel;
        const confirm=action('Confirmer',()=>{
          if(cancelConfirmation!==cancel||!row.isConnected||!current()||busy)return;
          cancelConfirmation=null;
          return restore(item);
        });
        confirm.setAttribute('aria-label','Confirmer la restauration de '+target);
        controls.replaceChildren(confirm,action('Annuler',()=>{
          if(cancelConfirmation!==cancel)return;
          cancel();
          button.focus?.({preventScroll:true});
        }));
        confirm.focus?.({preventScroll:true});
      });
      button.setAttribute('aria-label',verb+' '+target);
      controls.append(button);row.append(controls);
    }
    list.append(row);
  }
  async function load(cursor){
    if(!current()||busy)return;
    cancelConfirmation?.();
    if(cursor===null)list.replaceChildren();
    more.hidden=true;lock(true);
    status(p,'Chargement de la corbeille…');
    try{
      const result=await rpc('cdqTrashV3026',{action:'list',owner,cursor});
      if(!current())return;
      if(result?.ok!==true||result.owner!==owner||!Array.isArray(result.items)||result.items.length>40)
        throw Error('CDQ_TRASH_UNAVAILABLE');
      for(const item of result.items)render(item);
      next=result.cursor;
      setEmptyAvailable(result.canEmpty===true&&list.childElementCount>0);
      more.hidden=!next;
      const n=list.childElementCount;
      status(p,n?n+(n===1?' élément':' éléments'):next?'Passez à la page suivante.':'Aucun élément dans votre corbeille.');
      return true;
    }catch(e){failure(e,false)}
    finally{if(current())lock(false)}
  }
  void load(null);
}

function driveCacheKey(mode,id){return ownerKey()+'|'+mode+'|'+id;}
// Les filtres restent en mémoire, par session et par dossier. Ne conserver
// aucun document dans ces repères. Les droits sont revérifiés à la lecture.
const drivePositions=new Map();
const locationOwner=()=>JSON.stringify([ownerKey(),window.cdqAppSessionV2661?.id||'']);
const locationKey=(mode,id)=>JSON.stringify([locationOwner(),mode,id]);
const offset=value=>Number.isFinite(value)?Math.max(0,Math.min(value,1e7)):0;
let renderedDrive=null;
function captureDrivePosition(){
  const page=document.getElementById(pageByRoute.dossier);
  if(!page||page.hidden||!renderedDrive||renderedDrive.owner!==locationOwner()||!canRead())return null;
  const list=$('[data-drive-list]',page),body=$('.cdq-workspace-body',page);
  if(!list||!body||!list.getClientRects().length)return null;
  const {mode,id}=renderedDrive,key=locationKey(mode,id);
  if(!list.querySelector('[data-drive-id]') && renderedDrive.loading)return drivePositions.get(key)||null;
  const top=Math.max(page.getBoundingClientRect().top,body.getBoundingClientRect().top,list.getBoundingClientRect().top,0);
  const row=$$('[data-drive-id]',list).find(el=>el.getBoundingClientRect().bottom>top);
  const saved={mode,id,role:calibrationIdentity().role,page:page.scrollTop,body:body.scrollTop,list:list.scrollTop,
    anchor:row?.dataset.driveId||'',dy:row?row.getBoundingClientRect().top-top:0,
    query:$('[data-drive-search]',page)?.value||''};
  drivePositions.delete(key);drivePositions.set(key,saved);
  if(drivePositions.size>40)drivePositions.delete(drivePositions.keys().next().value);
  return saved;
}
function drivePosition(){
  if(active!=='dossier')return null;
  const saved=captureDrivePosition();
  if(!saved)return null;
  const {query,...position}=saved;
  return position;
}
function restoreDrivePosition(page){
  const {mode,id,query}=driveState;
  renderedDrive={mode,id,owner:locationOwner(),loading:driveState.loading};
  const saved=drivePositions.get(locationKey(mode,id));
  if(!saved||query!==saved.query)return;
  const body=$('.cdq-workspace-body',page),list=$('[data-drive-list]',page);
  page.scrollTop=offset(saved.page);body.scrollTop=offset(saved.body);list.scrollTop=offset(saved.list);
  const row=$$('[data-drive-id]',list).find(el=>el.dataset.driveId===saved.anchor);
  if(!row||!Number.isFinite(saved.dy))return;
  const top=Math.max(page.getBoundingClientRect().top,body.getBoundingClientRect().top,list.getBoundingClientRect().top,0);
  const scroll=[list,body,page].find(el=>el.scrollHeight>el.clientHeight&&/(auto|scroll)/.test(getComputedStyle(el).overflowY));
  if(scroll)scroll.scrollTop+=row.getBoundingClientRect().top-top-saved.dy;
}
function openDrive(mode, fromNavigation=false, saved=null){
  const p=drivePage();p.hidden=false;if(!canRead()){$('.cdq-workspace-body',p).innerHTML='<section class="cdq-workspace-card"><h3>Lecture seule</h3><p>Les dossiers et favoris restent masqués sans accès Drive.</p></section>';return;}
  if(mode==='favorites'&&driveState.mode==='drive')driveState.lastDriveId=driveState.id||GENERAL;
  if(fromNavigation && saved?.role===calibrationIdentity().role &&
     ((saved.mode==='drive' && typeof saved.id==='string' && /^[A-Za-z0-9_-]{1,240}$/.test(saved.id)) ||
      (saved.mode==='favorites' && saved.id===''))){
    mode=saved.mode;
    // La recherche ne quitte jamais la session locale par drivePosition().
    drivePositions.set(locationKey(mode,saved.id),{...saved,query:restoringPane3103?saved.query||'':''});
    if(mode==='drive')driveState.lastDriveId=saved.id;
  }else if(fromNavigation && driveState.mode==='favorites')mode='favorites';
  const id=mode==='favorites'?'':driveState.lastDriveId||GENERAL;
  driveState={...driveState,mode,id,query:drivePositions.get(locationKey(mode,id))?.query||''};
  loadDrive(false);
}
function driveReadError(error){
  const text=String(error?.message||error?.code||error||'').trim();
  if(text==='CDQ_MEMBER_REQUIRED')return 'Accès à CDQ Drive requis. Vérifiez le compte utilisé.';
  if(/^(?:Error:\s*)?(?:(?:RUNTIME_|SERVICE_)?UNAVAILABLE|(?:HTTP\s+)?503)$/i.test(text))
    return 'CDQ Drive est temporairement indisponible. Réessayez dans quelques instants.';
  return text||'Lecture impossible. Vérifiez votre connexion et réessayez.';
}
async function loadDrive(append=false,id=driveState.id,force=false){
  const p=drivePage(),mode=driveState.mode,key=driveCacheKey(mode,id),epoch=++driveEpoch,account=ownerKey();
  captureDrivePosition();
  if(!append&&(id!==driveState.id||mode!==renderedDrive?.mode)){
    driveState.query=drivePositions.get(locationKey(mode,id))?.query||'';
    p.scrollTop=0;
    $('.cdq-workspace-body',p).scrollTop=0;
    renderedDrive=null;
  }
  driveState.id=id;if(mode==='drive')driveState.lastDriveId=id;driveState.loading=true;
  const old=driveCache.peek(id,mode);if(!append){driveState.items=old?.items||[];driveState.crumbs=old?.crumbs||[];driveState.token=old?.nextPageToken||'';}driveState.loading=!old||append;renderDrive();status(p,old&&!append?driveState.items.length+' élément(s)':'Chargement…');
  try{const result=append?await rpc(mode==='favorites'?'obtenirFavorisGenerauxCDQV2521':'obtenirDossierGeneralCDQV2521',...(mode==='favorites'?[driveState.token]:[id,driveState.token])):await driveCache.request(id,mode,{force});if(epoch!==driveEpoch||account!==ownerKey()||!['dossier','favorites'].includes(active))return;
    const seen=new Set();driveState.items=(append?[...driveState.items,...(result.items||[])]:result.items||[]).filter(x=>!seen.has(x.id)&&seen.add(x.id));driveState.crumbs=result.crumbs||[];driveState.token=result.nextPageToken||'';driveState.loading=false;
    if(mode==='drive')driveCache.prefetch(driveState.items);renderDrive();status(p,driveState.items.length+' élément(s)'+(driveState.token?' · autres éléments disponibles':''));
  }catch(e){if(epoch===driveEpoch&&account===ownerKey()){driveState.loading=false;renderDrive();status(p,driveReadError(e),true);}}
}
function renderDrive(){
  captureDrivePosition();
  const previousControl=document.activeElement;
  const keepCommand=previousControl?.closest?.('#cdqDrivePageV2638') &&
    ['refresh','favorites','root','back'].find(key=>previousControl.matches('[data-drive-'+key+']'));

  const p=drivePage(),body=$('.cdq-workspace-body',p),mode=driveState.mode;const label=mode==='favorites'?'Favoris':'Dossiers',heading=$('.cdq-workspace-head h2',p);
  if(heading.textContent!==label){heading.textContent=label;p.setAttribute('aria-label',label);}
  const actionIcon=key=>'<span class="cdq-drive-action-icon" aria-hidden="true">'+(driveActionArt(key,iconTheme()))+'</span>';
  if(mode==='drive' && driveState.id!==GENERAL && driveState.crumbs.length &&
     driveState.crumbs[0].id!==GENERAL){
    driveState.crumbs=[{id:GENERAL,nom:'Drive'},...driveState.crumbs];
  }
  const oldCrumbs=$('.cdq-workspace-crumbs',p),oldPath=oldCrumbs?.dataset.path||'',oldScroll=oldCrumbs?.scrollTop||0;
  body.innerHTML='<div class="cdq-drive-search-row"><span class="cdq-drive-search-icon-v20261208" aria-hidden="true">'+driveActionArt('search',iconTheme())+'</span><input class="cdq-workspace-search" data-drive-search type="search" aria-label="Rechercher dans cette liste" placeholder="Rechercher dans cette liste" value="'+esc(driveState.query)+'"><button type="button" data-drive-refresh aria-label="Actualiser">'+actionIcon('refresh')+'</button></div><div class="cdq-workspace-actions cdq-drive-toolbar"><button type="button" data-drive-back>'+actionIcon('back')+'Retour</button><button type="button" data-drive-root>'+actionIcon('root')+'Racine</button><button type="button" data-drive-favorites aria-pressed="'+(mode==='favorites')+'">'+actionIcon('favorite')+'Favoris</button></div><nav class="cdq-workspace-crumbs" aria-label="Chemin du dossier"></nav><div class="cdq-workspace-list" data-drive-list></div><div class="cdq-workspace-actions"><button data-drive-more>Charger la suite</button></div><p data-workspace-status role="status" class="cdq-workspace-status"></p>';
  // WebView peut différer :active pendant un geste tactile.
  // Observer le contact sans déclencher le clic ni bloquer le défilement.
  for(const command of ['refresh','back','root','favorites']){
    const button=$('[data-drive-'+command+']',p);
    let contact=null;
    const clear=event=>{
      if(contact!==null && event.pointerId===contact){
        contact=null;
        delete button.dataset.driveContact;
      }
    };
    button.onpointerdown=event=>{
      if(button.disabled || !event.isPrimary || event.button!==0 ||
        (event.pointerType!=='touch' && event.pointerType!=='pen'))return;
      contact=event.pointerId;
      button.dataset.driveContact='';
    };
    button.onpointermove=event=>{
      if(contact!==event.pointerId)return;
      const r=button.getBoundingClientRect();
      if(event.clientX<r.left || event.clientX>=r.right ||
         event.clientY<r.top || event.clientY>=r.bottom)clear(event);
    };
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=button.onpointerleave=clear;
  }
  const readCopy=document.createElement('button');
  readCopy.type='button';
  readCopy.textContent='Rouvrir une copie XLSX';
  readCopy.dataset.localWorkbook='';
  readCopy.onclick=()=>{
    // Une notification Drive rafraîchit la liste en arrière-plan. Cette copie
    // locale n'en dépend pas. Garder les limites de compte, de dossier et de vue.
    const owner=ownerKey(),folder=driveState.id,view=driveState.mode;
    const current=()=>ownerKey()===owner&&folder===driveState.id&&view===driveState.mode&&canRead()&&!p.hidden&&p.isConnected;
    try{
      if (!openLocalWorkbook({current})) status(p,'Accès au lecteur local indisponible. Vérifie le compte et le dossier.',true);
    }catch{status(p,'Impossible d’ouvrir le lecteur local.',true);}
  };
  const actions=document.createElement('div');
  actions.className='cdq-sheet-actions-3065';
  const preview=document.createElement('button');
  preview.type='button';
  preview.textContent='Ouvrir un fichier local';
  preview.dataset.filePreview='';
  preview.onclick=async()=>{
    const owner=ownerKey(),folder=driveState.id,view=driveState.mode;
    const session=window.cdqAppSessionV2661?.id;
    const current=()=>ownerKey()===owner&&folder===driveState.id&&view===driveState.mode&&
      session===window.cdqAppSessionV2661?.id&&canRead()&&!p.hidden&&p.isConnected;
    if(!current()||preview.disabled)return;
    preview.disabled=true;
    try{
      const {openPreview}=await import('./file-preview-v3073.mjs');
      if(current()&&!openPreview({current}))status(p,'Vérifie le compte et le dossier avant de rouvrir un fichier.',true);
    }catch{if(current())status(p,'Aperçu local indisponible. Rouvre CDQ.',true);}
    finally{preview.disabled=false;}
  };
  actions.append(readCopy,preview);
  $('[data-drive-list]',p).before(actions);
  $('[data-drive-search]',p).oninput=e=>{driveState.query=e.target.value;renderDriveRows(p);};
  $('[data-drive-back]',p).disabled=mode!=='favorites'&&driveState.crumbs.length<2;$('[data-drive-back]',p).onclick=()=>mode==='favorites'?openDrive('drive'):loadDrive(false,driveState.crumbs.at(-2).id);
  $('[data-drive-favorites]',p).onclick=()=>openDrive('favorites');
  $('[data-drive-root]',p).onclick=()=>{driveState.mode='drive';active='dossier';document.documentElement.dataset.cdqWorkspace=active;syncNav();loadDrive(false,GENERAL);};$('[data-drive-refresh]',p).onclick=()=>loadDrive(false,driveState.id,true);
  const path=$('.cdq-workspace-crumbs',p),crumbs=mode==='favorites'?[]:driveState.crumbs;
  path.dataset.path=JSON.stringify(crumbs.map(crumb=>String(crumb.id)));
  // At the root, the title and Racine control already identify the only level.
  path.hidden=crumbs.length<2;
  for(const [index,crumb] of crumbs.entries()){
    const b=document.createElement('button');b.type='button';b.textContent=crumb.nom;b.title=crumb.nom;
    if(index===crumbs.length-1)b.setAttribute('aria-current','page');
    b.onclick=()=>loadDrive(false,crumb.id);path.append(b);
  }
  // Keep the current level visible on navigation, and preserve a user's scroll
  // position when refreshing the same path. Each button owns its full label.
  path.scrollTop=oldPath===path.dataset.path?oldScroll:path.scrollHeight;
  $('[data-drive-more]',p).hidden=!driveState.token;$('[data-drive-more]',p).disabled=driveState.loading;$('[data-drive-more]',p).onclick=()=>loadDrive(true);renderDriveRows(p);
  restoreDrivePosition(p);
  if(keepCommand){
    const next=$('[data-drive-'+keepCommand+']',p);
    (next.disabled?$('[data-drive-root]',p):next).focus({preventScroll:true});
  }
}
function renderDriveRows(p){
  const list=$('[data-drive-list]',p);list.replaceChildren();const q=driveState.query.toLocaleLowerCase('fr'),items=driveState.items.filter(x=>(x.nom+' '+(x.path||'')).toLocaleLowerCase('fr').includes(q));
  for(const item of items){const row=document.createElement('article');row.className='cdq-workspace-row';const kind=driveFileKindV2699(item),subtitle=item.path||workbookLabel(item)||(kind.key==='folder'?'':kind.label);row.dataset.driveKind=kind.key;row.innerHTML='<button type="button" class="open">'+driveFileIconV2710(kind.key,kind.label,true)+'<span><strong>'+esc(item.nom)+'</strong>'+(subtitle?'<small>'+esc(subtitle)+'</small>':'')+'</span></button><button type="button" class="pin" aria-label="'+esc(item.favori?'Retirer des favoris':'Ajouter aux favoris')+'" aria-pressed="'+!!item.favori+'">'+(item.favori?'★':'☆')+'</button>';
    if(item.kind==='folder')$('.open',row).onpointerenter=()=>driveCache.request(item.id).catch(()=>{});
    let lastFailure;
    $('.open',row).onclick=async()=>{if(item.kind==='folder'){driveState.mode='drive';active='dossier';document.documentElement.dataset.cdqWorkspace=active;syncNav();await loadDrive(false,item.id);return;}
      const owner=ownerKey(),epoch=driveEpoch;
      const current=()=>!p.hidden&&p.isConnected&&epoch===driveEpoch&&
        ownerKey()===owner&&canRead()&&driveState.items.some(next=>sameWorkbook(item,next));
      try{
        const opened=await window.cdqOpenDriveDocument3065(item,driveState.crumbs,current);
        if(opened!==false&&lastFailure&&current()&&$('[data-workspace-status].cdq-workspace-error',p)?.textContent===lastFailure)status(p,'');
      }catch(e){if(current()){lastFailure=driveReadError(e);status(p,lastFailure,true);}}
    };
    const pin=$('.pin',row);pin.onclick=async()=>{pin.disabled=true;try{const r=await rpc('definirFavoriGeneralCDQV2521',item.id,!item.favori);item.favori=r.favori;driveCache.invalidate();if(driveState.mode==='favorites')driveState.items=driveState.items.filter(x=>x.id!==item.id||item.favori);if(!p.hidden)renderDriveRows(p);}catch(e){status(p,e.message,true);}finally{pin.disabled=false;}};
    row.dataset.driveId=String(item.id);row.dataset.fileName=item.nom;if(item.inClientTree!==false)installDriveActionsV2699(row,item,{favorite:()=>pin.click(),rpc,canWrite});list.append(row);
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
    tab.onclick=()=>{
      const current=tabs.querySelector('[aria-selected=true]');
      if(!restoringPane3103&&current&&current!==tab){
        calcTabs3103.push(current.id);
        if(calcTabs3103.length>60)calcTabs3103.shift();
      }
      for(const [j,other] of panels.entries()){other.hidden=j!==i;tabs.children[j].setAttribute('aria-selected',String(j===i));tabs.children[j].tabIndex=j===i?0:-1;}};tabs.append(tab);
  });body.prepend(tabs);tabs.firstElementChild.click();
  tabs.onkeydown=e=>{const i=Array.from(tabs.children).indexOf(document.activeElement);if(i<0)return;let next;if(e.key==='ArrowRight'||e.key==='ArrowDown')next=(i+1)%panels.length;else if(e.key==='ArrowLeft'||e.key==='ArrowUp')next=(i+panels.length-1)%panels.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=panels.length-1;else return;e.preventDefault();tabs.children[next].click();tabs.children[next].focus();};
  for(const form of $$('[data-calcul-form]',p))bindCalculation3065(form);
}
function bindCalculation3065(form){
  const out=$('output',form),read=()=>Object.fromEntries(new FormData(form));
  const isDivisions=form.dataset.calculForm==='divisions';
  let displayed=null;
  form.oninput=form.onchange=()=>{
    if(displayed===null||displayed===JSON.stringify(read()))return;
    displayed=null;
    out.classList.remove('cdq-workspace-error');
    out.textContent=isDivisions?'Valeurs modifiées. Relancez le calcul.':'Valeurs modifiées. Relancez la conversion.';
  };
  form.onreset=()=>{displayed=null;out.textContent='';out.classList.remove('cdq-workspace-error');};
  form.onsubmit=event=>{
    event.preventDefault();
    const v=read();
    displayed=JSON.stringify(v);
    out.classList.remove('cdq-workspace-error');
    try{
      if(isDivisions){
        const r=divisions(v.capacity,v.increment,v.capacityUnit,v.incrementUnit);
        if(!Number.isFinite(r.count))throw Error('La capacité ou l’échelon dépasse la plage de calcul.');
        out.textContent=fmt(r.count)+' divisions · GRADS = '+fmt(r.count)+(r.whole?'':' · résultat non entier : vérifiez la capacité et l’échelon.');
      }else{
        const to=v.direction==='kg'?'lb':'kg',value=convertMass(v.value,v.direction,to);
        if(!Number.isFinite(value))throw Error('La valeur dépasse la plage de conversion.');
        out.textContent=value.toLocaleString('fr-CA',{maximumFractionDigits:5})+' '+to;
      }
    }catch(error){
      out.textContent=error.message;out.classList.add('cdq-workspace-error');
    }
  };
}
// Répertoire de la session courante. Un nom de prospect libre doit être
// voulu et un homonyme n'est jamais rattaché arbitrairement au premier site.
function opportunityClients(){
  const email=calibrationIdentity().email;
  if(!email||!canRead()||document.documentElement.dataset.cdqClientsOwnerV2658!==email||
     typeof toutesLesCompagnies==='undefined'||!Array.isArray(toutesLesCompagnies))return [];
  return toutesLesCompagnies.filter(c=>c&&typeof c.id==='string'&&c.id&&typeof c.nom==='string'&&c.nom.trim());
}
function opportunityAccount(form){
  const value=form.elements.clientNom.value.trim();
  if(!value)throw Error('Indiquez une compagnie ou un prospect.');
  const matching=opportunityClients().filter(c=>c.nom.trim().localeCompare(value,'fr-CA',{sensitivity:'accent'})===0);
  if(form.querySelector('[data-op-prospect]').checked){
    if(matching.length)throw Error('Cette compagnie existe déjà. Décochez « Nouveau prospect » et choisissez son dossier.');
    return {clientId:'',clientNom:value};
  }
  const chosen=matching.length===1?matching[0]:matching.find(c=>c.id===companyId()&&c.nom===companyName());
  if(!chosen)throw Error(matching.length?'Plusieurs sites portent ce nom. Sélectionnez le site dans Étalonnage.':
    'Choisissez une compagnie dans le répertoire ou cochez « Nouveau prospect ».');
  return {clientId:chosen.id,clientNom:chosen.nom};
}
function prepareOpportunityAccount(form){
  const list=form.querySelector('datalist'),input=form.elements.clientNom,flag=form.querySelector('[data-op-prospect]');
  const hits=form.querySelector('[data-op-hits]');
  const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr-CA');
  const repaint=(search=false,refreshOptions=true)=>{
    const directory=opportunityClients();
    hits.replaceChildren();hits.hidden=true;
    input.removeAttribute('list');
    input.placeholder=flag.checked?'Nom du nouveau prospect':'Rechercher dans le répertoire';
    if(refreshOptions||!directory.length)list.replaceChildren(...(flag.checked?[]:directory.map(c=>new Option(c.nom,c.nom))));
    if(flag.checked||!canWrite()||!search){if(!flag.checked)input.setAttribute('list',list.id);return;}
    const terms=fold(input.value.trim()).split(/\s+/);
    const rows=directory.filter(c=>{const name=fold(c.nom);return terms.every(t=>name.includes(t))});
    const info=document.createElement('small');
    info.textContent=rows.length?(rows.length>8?'Précisez le nom pour affiner la recherche.':'Sélectionnez la compagnie.'):
      'Aucune correspondance. Pour une nouvelle compagnie, cochez « Nouveau prospect ».';
    hits.append(info);hits.hidden=false;
    for(const c of rows.slice(0,8)){
      const pick=document.createElement('button');
      pick.type='button';pick.textContent=c.nom;pick.style.cssText='display:block;width:100%;margin-top:6px;overflow-wrap:anywhere';
      pick.onclick=()=>{
        if(!pick.isConnected||flag.checked||!canWrite()||!opportunityClients().some(x=>x.id===c.id&&x.nom===c.nom)){
          repaint();return;
        }
        input.value=c.nom;repaint();
        input.dispatchEvent(new Event('change',{bubbles:true}));
      };
      hits.append(pick);
    }
  };
  flag.onchange=()=>repaint();
  input.onfocus=()=>repaint(true);
  input.oninput=()=>repaint(true,false);
  input.onkeydown=e=>{if(e.key==='ArrowDown'&&!hits.hidden){e.preventDefault();hits.querySelector('button')?.focus()}};
  form.onreset=()=>queueMicrotask(()=>repaint());
  repaint();
}
function readableDay(value){
  if(!/^\d{4}-\d\d-\d\d$/.test(value||''))return value;
  const date=new Date(value+'T12:00:00Z');
  return isNaN(date.getTime())?value:date.toLocaleDateString('fr-CA',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
}
function openOpportunities(){
  const p=page(pageByRoute.opportunities,'Opportunités','Suivi commercial CDQ');p.hidden=false;if(!canRead()){$('.cdq-workspace-body',p).innerHTML='<section class="cdq-workspace-card"><h3>Lecture seule</h3><p>Les opportunités et les modifications restent masquées sans accès Drive.</p></section>';return;}
  if(!$('[data-op-form]',p)){
    $('.cdq-workspace-body',p).innerHTML=opportunityTabs('create')+'<section class="cdq-workspace-card"><h3>Nouvelle opportunité</h3><form data-op-form><div class="cdq-workspace-grid"><label class="wide cdq-op-required">Nom de l’opportunité<input name="titre" maxlength="180" required placeholder="Projet ou besoin du client"></label><label class="cdq-op-required">Compagnie ou site<input name="clientNom" maxlength="180" required placeholder="Rechercher dans le répertoire" autocomplete="off" value="'+esc(companyName())+'"><datalist id="cdqOpClients"></datalist></label><label><input type="checkbox" data-op-prospect style="width:1.2rem;height:1.2rem;min-height:0;vertical-align:middle"> Nouveau prospect (hors répertoire)</label><div class="wide" data-op-hits hidden></div><label>Contact<input name="contact" maxlength="180"></label><label class="cdq-op-required">Type de vente<select name="typeVente" required><option value="">Aucune</option>'+saleTypesV2699.map(t=>'<option>'+esc(t)+'</option>').join('')+'</select></label><label class="cdq-op-required">Date de réception<input name="dateReception" type="date" required></label><label class="cdq-op-required">Pipeline<select name="pipeline" required>'+pipelinesV2699.map(t=>'<option '+(t===pipelinesV2699[1]?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label><label class="cdq-op-required">Étape<select name="etape" required>'+stagesV2699.map(t=>'<option>'+esc(t)+'</option>').join('')+'</select></label><label>Date de clôture<input name="dateCloture" type="date"></label><label>Valeur estimée (CAD)<input name="montant" inputmode="decimal"></label><label>Prochain suivi<input name="suivi" type="date"></label><label>Responsable<input name="responsable" value="'+esc(typeof utilisateurCourantNomRapport!=='undefined'?utilisateurCourantNomRapport:'')+'" maxlength="120"></label><label class="wide">Notes<textarea name="notes" maxlength="1450"></textarea></label></div><div class="cdq-workspace-actions"><button class="primary" data-op-save>Créer l’opportunité</button></div></form></section><input type="search" class="cdq-workspace-search" data-op-search aria-label="Rechercher une opportunité" placeholder="Client, titre ou étape"><div data-op-list class="cdq-workspace-list"></div><p data-workspace-status role="status" class="cdq-workspace-status"></p>';
    $('[data-opportunity-view=manage]',p).onclick=()=>navigate('opportunityBoard');
    $('[data-opportunity-view=create]',p).onclick=()=>{};
    $('[data-op-search]',p).oninput=()=>renderOpportunities(p);
    $('[data-op-form]',p).onsubmit=async e=>{
      e.preventDefault();
      const form=e.target,b=$('[data-op-save]',p);
      if(b.disabled||!canWrite()||!canRead())return;
      const payload=Object.fromEntries(new FormData(form));
      try{Object.assign(payload,opportunityAccount(form))}
      catch(error){status(p,error.message,true);form.elements.clientNom.focus();return}
      b.disabled=true;
      payload.requestId=form.dataset.requestId||(form.dataset.requestId='op-'+crypto.randomUUID());try{const r=await rpc('cdqEnregistrerOpportuniteV2638',encodeOpportunityV2699(payload));if(!r?.ok||!r.item)throw Error('Enregistrement non confirmé.');opportunityEpoch++;opportunities=[decodeOpportunityV2699(r.item),...opportunities.filter(x=>x.id!==r.item.id)];form.reset();delete form.dataset.requestId;renderOpportunities(p);status(p,'Opportunité enregistrée.');}catch(e){status(p,e.message,true);}finally{b.disabled=!canWrite();}};
  }
  prepareOpportunityAccount($('[data-op-form]',p));
  $('[data-op-save]',p).disabled=!canWrite();for(const input of $$('[data-op-form] input,[data-op-form] select,[data-op-form] textarea',p))input.disabled=!canWrite();renderOpportunities(p);
  const epoch=++opportunityEpoch;status(p,'Actualisation…');rpc('cdqListerOpportunitesV2638').then(r=>{if(epoch!==opportunityEpoch)return;opportunities=(r.items||[]).map(decodeOpportunityV2699);if(!p.hidden){renderOpportunities(p);status(p,opportunities.length+' opportunité(s)');}}).catch(e=>{if(epoch===opportunityEpoch)status(p,e.message,true);});
}
function renderOpportunities(p){
  commercial.renderBoard();
  const list=$('[data-op-list]',p);if(!list)return;const query=$('[data-op-search]',p).value.toLocaleLowerCase('fr');list.replaceChildren();
  for(const item of opportunities.filter(x=>(x.titre+' '+x.clientNom+' '+x.etape).toLocaleLowerCase('fr').includes(query))){const card=document.createElement('article');card.className='cdq-workspace-card';card.innerHTML='<span class="cdq-opportunity-badge">'+esc(item.etape)+'</span><h3>'+esc(item.titre)+'</h3><p>'+esc(item.clientNom)+(item.contact?' · '+esc(item.contact):'')+'</p><p>'+esc(item.montant?fmt(item.montant)+' CAD':'Valeur à préciser')+(item.suivi?' · Suivi le '+esc(readableDay(item.suivi)):'')+'</p><p class="cdq-workspace-hint">'+esc(item.responsable)+'</p><p class="cdq-workspace-hint">'+esc([item.typeVente,item.pipeline,item.dateReception?'Reçue le '+readableDay(item.dateReception):'',item.dateCloture?'Clôture le '+readableDay(item.dateCloture):''].filter(Boolean).join(' · '))+'</p><p>'+esc(item.notes)+'</p><label>Étape<select data-op-stage>'+stagesV2699.map(t=>'<option '+(t===item.etape?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>';
    if(canWrite()&&canRead()&&window.cdqTerrainNav?.requestQuote){
      const ask=document.createElement('button');
      ask.type='button';ask.textContent='Demander une soumission';
      ask.onclick=()=>{
        if(!card.isConnected||!canRead()||!canWrite()||!opportunities.includes(item))return;
        if(!window.cdqTerrainNav?.requestQuote?.({client:item.clientId,company:item.clientNom,title:item.titre,contact:item.contact}))
          ask.textContent='Ouvre le mode Terrain ou Bureau pour continuer';
      };
      card.append(ask);
    }
    const select=$('[data-op-stage]',card);select.disabled=!canWrite();select.onchange=async()=>{select.disabled=true;try{const r=await rpc('cdqEnregistrerOpportuniteV2638',encodeOpportunityV2699({...item,etape:select.value,expectedRevision:item.revision,requestId:'op-'+crypto.randomUUID()},{existing:true}));if(!r?.ok||!r.item)throw Error('Enregistrement non confirmé.');opportunityEpoch++;Object.assign(item,decodeOpportunityV2699(r.item));commercial.renderBoard();$('.cdq-opportunity-badge',card).textContent=item.etape;status(p,'Étape enregistrée.');}catch(e){select.value=item.etape;status(p,e.message,true);}finally{select.disabled=!canWrite();}};list.append(card);
  }
  if(!list.children.length)list.innerHTML='<section class="cdq-workspace-card"><h3>Aucune opportunité</h3><p>Créez un suivi pour un besoin futur, une soumission ou un projet client.</p></section>';
}
// À la fermeture, le sélecteur et la barre doivent voir la même page.
// Une route « report » résiduelle bloquait la prochaine ouverture depuis le bon.
function resetWorkspaceRoute(){
  active='';
  document.documentElement.dataset.cdqWorkspace='';
  document.documentElement.classList.remove('cdq-workspace-open');
  syncNav();
}
function adoptPages(){
  if(!calibrationIdentity().email)return;
  for(const [route,id] of Object.entries(pageByRoute)){
    if(['drive','favorites','dossier','calcul','opportunities','catalog','opportunityBoard'].includes(route))continue;const p=$('#'+id);if(!p)continue;
    const shown=p instanceof HTMLDialogElement?p.open:!p.hidden&&(route!=='settings'||getComputedStyle(p).display!=='none');
    if(shown&&active!==route){navigate(route,{adopt:true});return;}
  }
  const p=$('#'+pageByRoute[active]);if(p&&(p instanceof HTMLDialogElement?!p.open:p.hidden||active==='settings'&&getComputedStyle(p).display==='none')){navigate('',{adopt:true});}
}
function restoreDossierControls(){const host=document.querySelector('.desktop-main')||document.body;for(const name of ['selectionBar','filesContainer','sendArea','message']){const el=document.getElementById(name);if(el&&el.closest('#cdqDossierPageV2638'))host.append(el);}}
function clearPrivate(){clearPanes3103();renderedDrive=null;drivePositions.clear();commercial.reset();document.getElementById(pageByRoute.trash)?.remove();pendingNavigation=null;homeAfterReader=false;homeReaderSource=null;driveEpoch++;opportunityEpoch++;driveCache.clear();opportunities=[];driveState={mode:'drive',id:GENERAL,lastDriveId:GENERAL,items:[],crumbs:[],token:'',query:'',loading:false};restoreDossierControls();for(const id of ['cdqDossierPageV2638','cdqDrivePageV2638','cdqOpportunitiesPageV2638'])$('#'+id)?.remove();hidePages();resetWorkspaceRoute();}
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
    const readerOpen=document.documentElement.classList.contains('cdq-workspace-reader-open');
    if(readerOpen&&observedOwner===ownerKey())return;
    if(records.some(workspaceMutationV2724))schedule();
  }).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeOldValue:true,attributeFilter:['hidden','open','class','data-workspace-route','data-cdq-current','data-cdq-palette','data-cdq-workspace']});
}
function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;if(observedOwner!==ownerKey()){observedOwner=ownerKey();clearPrivate();}syncNav();adoptPages();});}
function returnHome(){
  homeAfterReader=false;homeReaderSource=null;navigate('');
  try{deselectionnerCompagnie();if(typeof cdqDossierOuvertId!=='undefined')cdqDossierOuvertId=null;if(typeof cdqDossierOuvertNom!=='undefined')cdqDossierOuvertNom='';}catch{}
  syncNav();window.scrollTo({top:0,left:0,behavior:'auto'});
}
function readerClosed(){if(homeAfterReader)returnHome();else if(pendingNavigation){const target=pendingNavigation;pendingNavigation=null;navigate(target.route,{reselect:target.reselect});}}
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
function overlayBack(){
 const local=document.getElementById('cdq-file-preview-3073')||document.getElementById('cdq-local-workbook-3070');
 if(local?.open){local.dispatchEvent(new Event('cancel',{cancelable:true}));return true;}
 if(window.cdqOffline24?.closeSheetViewer?.())return true;
 if(window.cdqBackWithinPanel3103?.())return true;
 const overlay=[...document.querySelectorAll('dialog[open]:not(#cdqCalibrationDialogV2565,#deadline-panel)')].filter(el=>el.getClientRects().length).at(-1);
 if(overlay){
   const cancel=overlay.querySelector('.copy-cancel,button[data-cancel]');
   if(cancel)cancel.click();
   else if(overlay.dispatchEvent(new Event('cancel',{cancelable:true}))&&overlay.open)overlay.close();
   return true;
 }
 return window.cdqCloseVisibleModalV2602?.(true)===true;
}
function back(){
 if(overlayBack())return true;
 const page=active&&document.getElementById(pageByRoute[active]);
 if(active==='calcul'){
   const units=page?.querySelector('details[data-cdq-other-units][open]');
   if(units?.getClientRects().length){units.open=false;return true}
 }
 if(active==='calcul'&&calcTabs3103.length){
   const id=calcTabs3103.pop();
   restoringPane3103=true;
   try{document.getElementById(id)?.click()}finally{restoringPane3103=false}
   return true;
 }
 if(active==='report'){
   const previous=page?.querySelector('[data-report-back]:not([hidden])');
   if(previous){previous.click();return true}
 }
 if(active==='inventory'&&window.cdqInventoryModernV2592?.backWithin3103?.())return true;
 if(active==='invoices'&&window.cdqFacturesV2590?.backWithin3103?.())return true;
 const calibration=document.querySelector('#cdqCalibrationDialogV2565');
 if(active==='calibration'&&calibration?.open){
   const b=calibration.querySelector('[data-cal-back]');
   if(b)b.click();else if(!returnPane3103()){calibration.close();navigate('')}
   return true;
 }
 if(active==='dossier'){
   const search=page?.querySelector('[data-drive-search]');
   if(search?.value){search.value='';search.dispatchEvent(new Event('input',{bubbles:true}))}
   else if(driveState.mode==='favorites')openDrive('drive');
   else if(driveState.crumbs.length>1)loadDrive(false,driveState.crumbs.at(-2).id);
   else if(!returnPane3103())navigate('');
   return true;
 }
 if(active==='catalog'){
   const page=document.getElementById(pageByRoute.catalog);
   const filters=page?.querySelector('details[open]');
   if(filters){filters.open=false;return true;}
   const previous=page?.querySelector('[data-catalog-back]') ||
     (page?.querySelector('[data-catalog-results]') && page.querySelector('[data-catalog-manufacturers]')) ||
     (page?.querySelector('[data-catalog-brand],[data-catalog-results]') && page.querySelector('[data-catalog-home]'));
   if(previous){previous.click();return true;}
 }
 if(!active)return false;
 if(returnPane3103())return true;
 // Les écrans hérités ont encore leur propre commande de fermeture.
 return !['inventory','report','invoices','settings'].includes(active);
}
function start(){
  observedOwner=ownerKey();syncNav();window.ouvrirCorbeilleDrive=()=>navigate('trash',{userInitiated:true});
  // Capture before legacy handlers. Only the home command requests Étalonnage.
  window.addEventListener('click',e=>{const b=e.target.closest?.('.bottom-nav-item');if(!b)return;
    const leavingDeadline=deadlinePanel?.open && !b.hasAttribute('data-open-deadlines');
    if(leavingDeadline)deadlinePanel.dispatchEvent(new Event('cdq:leave-calendar'));
    const route=b.dataset.workspaceRoute||labels[$('small',b)?.textContent.trim()];if(!route)return;e.preventDefault();e.stopImmediatePropagation();if(route==='home'){requestHome();return;}navigate(route,{reselect:!leavingDeadline,userInitiated:true});},true);
  window.addEventListener('cdq:settings-opened',()=>{
    if(document.documentElement.classList.contains('cdq-workspace-reader-open')){
      const settings=document.getElementById(pageByRoute.settings);if(settings){settings.hidden=true;settings.style.display='none';}
      navigate('settings',{userInitiated:true});return;
    }
    if(active!=='settings')navigate('settings',{adopt:true});else syncNav();
  });
  window.addEventListener('message',e=>{if(!homeReaderSource||e.source!==homeReaderSource)return;if(e.data?.type==='CDQ_READER_CLOSE')readerClosed();if(e.data?.type==='CDQ_READER_CLOSE_CANCELLED_V2640')readerCancelled();});
  const choose=window.choisirCompagnie;if(typeof choose==='function')window.choisirCompagnie=function(...args){const r=choose.apply(this,args);if(canRead()){navigate('');window.cdqFastContextV2642?.warm(companyId());}schedule();return r;};
  if(window.cdqDriveV2521){window.cdqDriveV2521.open=()=>navigate('dossier');window.cdqDriveV2521.openFavorites=()=>navigate('favorites');window.cdqDriveV2521.close=()=>{if(['dossier','favorites'].includes(active))navigate('');};}
  window.addEventListener('resize',measure,{passive:true});window.visualViewport?.addEventListener('resize',measure,{passive:true});
  if(window.ResizeObserver){const ro=new ResizeObserver(measure);for(const el of [$('#appHeader'),$('.bottom-nav')])if(el)ro.observe(el);}
  const deadlinePanel=document.getElementById('deadline-panel');
  if(deadlinePanel)new MutationObserver(syncNav).observe(deadlinePanel,{attributes:true,attributeFilter:['open']});
  observeWorkspaceV2724();
  window.addEventListener('cdq:drive-ready-v2632',resumeWaitingCatalog);
  document.addEventListener('cdq:icons-changed',schedule);window.addEventListener('storage',schedule);window.addEventListener('cdq:access-ready',schedule);window.addEventListener('cdq:drive-cleared-v2632',clearPrivate);window.addEventListener('cdq:access-state-v2527',e=>{if(e.detail!=='ready')clearPrivate();});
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
window.cdqWorkspaceV2638={drivePosition,prepareNavigation:syncNav,navigate,back,overlayBack,driveCache,measure,readerClosed,readerCancelled,active:()=>active,version:'26.77'};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();



