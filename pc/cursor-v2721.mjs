const root=globalThis.document?.documentElement;
const owners=()=>{try{return String(utilisateurCourantEmail||'').toLowerCase();}catch{}try{return String(root?.dataset.cdqWorkspaceOwner?.split('|')[0]||localStorage.getItem('cdqLastUnlockEmailV2511')||'').toLowerCase();}catch{return '';}};
const key=()=> 'cdqCursorV2721:'+owners();
export const cursorChoices=Object.freeze([
 ['system','Souris système'],['gauntlet','Gantelet de fer'],['crosshair','Mire de précision']
]);

// Each overlapping plate follows the pointing finger, knuckles, palm or cuff.
const steelHand=`<defs>
 <linearGradient id="steel" x1="0" y1="0" x2=".72" y2="1"><stop stop-color="#fafafa"/><stop offset=".24" stop-color="#bfc3c5"/><stop offset=".46" stop-color="#747a7d"/><stop offset=".62" stop-color="#abaeb0"/><stop offset="1" stop-color="#393b3d"/></linearGradient>
 <linearGradient id="edge" x2="1" y2=".24"><stop stop-color="#454647"/><stop offset=".34" stop-color="#e5e4df"/><stop offset=".51" stop-color="#949599"/><stop offset="1" stop-color="#474747"/></linearGradient>
 <linearGradient id="leather" x2=".6" y2="1"><stop stop-color="#62554b"/><stop offset=".6" stop-color="#302b29"/><stop offset="1" stop-color="#171617"/></linearGradient>
 </defs>
 <g stroke="#242324" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">
 <path fill="url(#leather)" d="M6 5Q3 5 5 9l14 17 1 4-7-6q-5-3-6 1-1 3 2 6l8 10q6 7 14 10l12 10 16-13-9-11q2-5-3-11l-9-9q-4-3-7 0-4-6-9-2L12 7z"/>
 <g fill="url(#steel)">
 <path d="M5 6q2-2 6 1l5 4-5 5-5-6z"/><path d="m12 16 5-5 5 5-5 5z"/><path d="m18 22 5-6 6 6-6 6z"/>
 <path d="m22 16 4-2 5 3 5 7-6 5-7-8z"/><path d="m31 17 5-2 5 4 4 8-6 3-5-8z"/><path d="m39 21 4-2 4 4 3 8-5 3-4-7z"/>
 <path d="m9 25 4-1 7 5-3 5-6-3z"/><path d="m17 35 5-6 6 6-5 7z"/>
 <path d="m23 28 6-5 7 5 7-2 6 7-3 8-10 8-10-6-5-7z"/>
 <path fill="url(#edge)" d="m27 40 2-9 6 2 8-3 3 3-5 6-7 4z"/>
 <path d="m31 48 14-9 5 1 3 5-16 12-6-5z"/>
 <path fill="url(#edge)" d="m38 55 15-11 5 4-16 13-5-4z"/>
 </g>
 <g fill="none" stroke="#f5f3eb" stroke-width="1.15"><path d="m6.5 6.8 5.4 3.2m2.1 5 3-2.5m3.1 8 3-2.7m1.5-.9 3.7-.6m5.5 2.2 2.7-.6m5.6 3.8 2.4-.3M10 26.5l3.8 1m10.7 4.2 4.5-5.1m1.2 7.7 3.5.9 7.3-2.3m-7.1 17.1 10.8-7.4m-4.4 13 11.1-8.1"/></g>
 <g fill="#d4d2ca" stroke="#3c3b3d" stroke-width=".8"><circle cx="28" cy="38.5" r="1.15"/><circle cx="44" cy="34.7" r="1.1"/><circle cx="36" cy="50.6" r="1.05"/><circle cx="48.3" cy="42.9" r="1.05"/></g></g>`;
export function cursorSvg(kind){
 let body=steelHand;
 if(kind==='crosshair'){
  const lines='<circle cx="32" cy="32" r="12"/><path d="M32 7v17m0 16v17M7 32h17m16 0h17"/>';
  body='<g fill="none" stroke-linecap="round"><g stroke="#fff" stroke-width="5">'+lines+'</g><g stroke="#111" stroke-width="3">'+lines+'</g></g><circle cx="32" cy="32" r="2" stroke="white" fill="black"/>';
 }else if(kind!=='gauntlet'){
  body='<path d="m12 5 0 45 12-11 9 18 7-3-9-18 16-1z" fill="white" stroke="#222" stroke-width="2.4"/>';
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 64 64">'+body+'</svg>';
}
function selection(){
 try{const value=localStorage.getItem(key());return cursorChoices.some(([id])=>id===value)?value:'system';}
 catch{return 'system';}
}
const uri=s=>'data:image/svg+xml,'+encodeURIComponent(s);
let style,last='';
function apply(){const v=selection(),kind=v,enabled=root.classList.contains('cdq-desktop-v2676')||matchMedia('(pointer:fine)').matches,signature=[owners(),v,enabled].join('|');if(signature===last)return;last=signature;if(!style){style=document.createElement('style');style.id='cdq-cursor-v2721';document.head.append(style);}root.dataset.cdqCursorV2721=v;
 if(!enabled||kind==='system'){style.textContent='';return;}
 const normal=uri(cursorSvg(kind)),pointer=normal,hot=kind==='crosshair'?'20 20':'3 4',pointerHot=hot;
 style.textContent='@layer pcModele5 {html,html *,html *::before,html *::after,html.cdq-desktop-v2676 body .bottom-nav,html.cdq-desktop-v2676 body .bottom-nav::before,html.cdq-desktop-v2676 body .bottom-nav::after{cursor:url("'+normal+'") '+hot+',auto!important}html.cdq-desktop-v2676[data-cdq-desktop-model="5"] body .bottom-nav > :is(.bottom-nav-item,#cdqPcSettingsNavV2871):not([hidden]),html.cdq-desktop-v2676 body .bottom-nav > *,button,a,summary,select,[role=button],.bottom-nav-item{cursor:url("'+pointer+'") '+pointerHot+',pointer!important}input,textarea,[contenteditable=true]{cursor:text!important}[disabled]{cursor:not-allowed!important}[draggable=true]{cursor:grab!important}[draggable=true]:active{cursor:grabbing!important}.cdq-gantt-bar{cursor:grab!important}.cdq-gantt-bar [data-gantt-resize]{cursor:ew-resize!important}}';
}
function organize(){const panel=document.getElementById('cdq-settings-panel-appearance');if(!panel||panel.querySelector('[data-cursor-options]'))return;const section=document.createElement('section');section.dataset.cursorOptions='';section.innerHTML='<h3>Curseur de souris — PC</h3><p>Votre préférence est conservée pour ce compte sur cet appareil.</p><div class="cdq-cursor-choices"></div><p role="status" data-cursor-status></p>';const choices=section.querySelector('.cdq-cursor-choices');for(const [kind,label]of cursorChoices){const b=document.createElement('button');b.type='button';b.dataset.cursorChoice=kind;b.innerHTML='<img alt="" width="40" height="40" src="'+uri(cursorSvg(kind))+'"><span>'+label+'</span>';b.setAttribute('aria-pressed',String(selection()===kind));b.onclick=()=>{try{localStorage.setItem(key(),kind);}catch{}apply();for(const x of choices.children)x.setAttribute('aria-pressed',String(x===b));section.querySelector('[data-cursor-status]').textContent='Curseur sélectionné : '+label;};choices.append(b);}panel.append(section);}
function sync(){apply();organize();for(const b of document.querySelectorAll('[data-cursor-choice]')){b.setAttribute('aria-pressed',String(selection()===b.dataset.cursorChoice));const img=b.querySelector('img');img.src=uri(cursorSvg(b.dataset.cursorChoice));}}
if(root){
const choicesStyle=document.createElement('style');choicesStyle.textContent='.cdq-cursor-choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}.cdq-cursor-choices button{display:flex;align-items:center;gap:8px;min-height:58px;text-align:left}.cdq-cursor-choices button[aria-pressed=true]{outline:2px solid var(--cdq-accent,#35c9ff);outline-offset:1px}';document.head.append(choicesStyle);
let queued=false;const schedule=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;sync();});};
new MutationObserver(records=>{
 // Cursor ownership/theme live on the root. PDF field changes and zoom labels
 // cannot change the cursor preference; never rescan for every such mutation.
 if(records.some(r=>r.type==='attributes'?r.target===root:
  [...r.addedNodes].some(n=>n.nodeType===1&&(n.id==='cdq-settings-panel-appearance'||n.querySelector?.('#cdq-settings-panel-appearance')))))schedule();
}).observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['class','data-cdq-icon-style','data-cdq-workspace-owner']});
for(const e of ['cdq:icons-changed','cdq:access-ready','cdq:access-state-v2527','storage'])window.addEventListener(e,schedule);document.addEventListener('cdq:icons-changed',schedule);sync();
}
