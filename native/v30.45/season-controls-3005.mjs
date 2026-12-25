// Observe actual framed controls, including newly opened dialogs and list rows.
const root = document.documentElement;
const reader = location.pathname.endsWith('/reader-v2525.html');
const chrome = '#readerTop,#formNav,#more,#closeDialog';
const candidates = 'button,input,select,textarea,fieldset,article,section,dialog,details,summary,li,a,label,div,aside,nav,td,[role=button]';
const skip = '#appHeader,.cdq-landscape-3000,.cdq-weather-3000,.cdq-silk-network,.bottom-nav,.cdq-lower-3000,.annotationLayer,#viewer,[contenteditable=true],#cdqNoticeBell';
const approved = '#companyButton,#cdqCreateClientV2640,#cdqTopActionsV2204>button,#cdqClientActionsV2640>button,#cdqSendPendingOpenV20261112,[data-quick-stop],[data-cdq-season-ticker],.cdq-workspace-card,.cdq-cal-card,.cdq-invoice-panel,.cdq-settings-card,.cdq-im-card,.cdq-workspace-row';
const visible = new IntersectionObserver(entries => {
  for (const {target:el,isIntersecting} of entries) if (isIntersecting) decorate(el);
});
function eligible(el) {
  return el instanceof HTMLElement && !el.closest(skip) && (!reader || !!el.closest(chrome));
}
function decorate(el) {
  if (!root.dataset.cdqSeason || !eligible(el)) return;
  const s = getComputedStyle(el);
  const framed = ['Top','Right','Bottom','Left'].every(side => parseFloat(s['border'+side+'Width']) > 0);
  if (!framed || Math.min(el.offsetWidth,el.offsetHeight)<18 || (el.matches(approved) && root.dataset.cdqSeason==='christmas')) {
    el.removeAttribute('data-season-edge'); return;
  }
  if (!el.hasAttribute('data-season-edge')) {
    const replace = el.matches('input,select,textarea');
    const free = ['before','after'].find(side => ['none','normal'].includes(getComputedStyle(el,'::'+side).content));
    if (replace || !free) {
      if (s.backgroundImage==='none') el.dataset.seasonEdge='corners';
    } else {
      el.dataset.seasonEdge=free;
      if (s.position==='static') el.dataset.seasonPosition='';
    }
  }
}
function track(el) {
  if (!eligible(el)) return;
  if(el.matches(candidates)) visible.observe(el);
  for(const item of el.querySelectorAll(candidates)) if(eligible(item)) visible.observe(item);
}
const additions = new MutationObserver(records => {
  for(const r of records) {
    if(r.type==='attributes') {
      if(eligible(r.target) && r.target.matches(candidates)) {
        visible.unobserve(r.target); visible.observe(r.target);
      }
    } else {
      for(const el of r.removedNodes) if(el instanceof HTMLElement && !el.isConnected) {
        visible.unobserve(el);
        for(const child of el.querySelectorAll(candidates)) visible.unobserve(child);
      }
      for(const el of r.addedNodes) track(el);
    }
  }
});
function refresh() {
  additions.disconnect();visible.disconnect();
  for(const el of document.querySelectorAll('[data-season-edge],[data-season-position]')) {
    el.removeAttribute('data-season-edge');el.removeAttribute('data-season-position');
  }
  if(!root.dataset.cdqSeason || root.dataset.cdqSeason==='halloween' || !document.body) return;
  const areas=reader?[...document.querySelectorAll(chrome)]:[document.body];
  for(const area of areas) {
    track(area);
    additions.observe(area,{childList:true,subtree:true,attributes:true,attributeFilter:['class','open','hidden']});
  }
}
new MutationObserver(refresh).observe(root,{attributes:true,attributeFilter:['data-cdq-season']});
if(document.body) refresh();else document.addEventListener('DOMContentLoaded',refresh,{once:true});
