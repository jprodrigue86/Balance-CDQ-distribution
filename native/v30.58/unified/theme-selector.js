/* Étalonnage remains the sole owner of the per-account appearance settings. */
(() => {
  'use strict';
  if (window.cdqTerrainTheme) return;
  const root = document.documentElement;
  // The navigation and isolated workspace use the same local winter artwork.
  // These are the only drawings with an ice variant. Keep the PDF untouched.
  const winterKeys = new Set(('add annuler-lecteur back calcul calibration cancel catalogue close copy ' +
    'deadline delete diagnostic download duplicate essence etiquette favorite folder history home import ' +
    'inventory invoices list move newfolder note offline opportunities photo portal price protect ' +
    'refaire-lecteur refresh rename report save scanner search select-all send settings share trash ' +
    'unlock users zoom-in zoom-out').split(' '));
  function winterIcon(key) {
    if (!winterKeys.has(key)) return '';
    // Relative custom-property URLs would resolve against nav.css in
    // /unified/ on one surface and Selector.html on the other.
    const file = new URL('./assets/cdq-hiver/ice-' + key + '.webp',document.baseURI);
    return 'url("' + file.href + '")';
  }
  const legacyColors = {
    page: 'page', ink: 'ink', line: 'line', accent: 'accent', mark: 'accent',
    menu: 'ink', label: 'ink', company: 'ink', caption: 'ink',
    'header-ink': 'ink', 'title-ink': 'ink', 'nav-ink': 'ink',
    'nav-line': 'line', 'control-line': 'line', 'header-line': 'line',
    panel: 'surface', header: 'surface', topbar: 'surface', row: 'surface',
    nav: 'surface', tile: 'raised', control: 'raised', search: 'raised',
    chooser: 'raised', reader: 'surface', task: 'raised', active: 'selected',
    select: 'selected', current: 'selected', muted: 'muted'
  };
  const legacyOverrides = {
    page:['background'],ink:['text'],line:['frame'],label:['button','text'],
    menu:['menu','text'],caption:['caption','text'],company:['company','text'],
    'header-ink':['heading','text'],'title-ink':['heading','text'],'nav-ink':['caption','text'],
    'nav-line':['nav','frame'],'control-line':['controls','actions','frame'],
    'header-line':['banner','frame']
  };
  function decoration(choice, value) {
    if (!choice || choice === 'current') return 'none';
    // Resolve only the bundled backgrounds and this origin's personal blob.
    const match = /^url\(\s*["']?([^"'()\s]+)["']?\s*\)$/i.exec(value);
    if (!match) return 'none';
    try {
      const url = new URL(match[1], document.baseURI);
      if (url.origin !== location.origin) return 'none';
      if (choice === 'personal') {
        if (url.protocol !== 'blob:') return 'none';
      } else if (url.protocol !== location.protocol || !url.pathname.includes('/assets/')) {
        return 'none';
      }
      return 'url("' + url.href + '")';
    } catch { return 'none'; }
  }
  function read() {
    const theme = window.cdqPersonalAppearance?.terrainPalette?.();
    if (!theme) return null;
    const css = getComputedStyle(root);
    const get = key => css.getPropertyValue(key).trim();
    const {id,label,icons,values,light,decor} = theme;
    const season = root.dataset.cdqSeason || root.dataset.cdqPcScene || '';
    const vars = {};
    const semantic = light
      ? {muted:'#435c76',good:'#006644',warn:'#834100',bad:'#aa142c'}
      : {muted:'#a4bcd9',good:'#52e4b4',warn:'#ffbe77',bad:'#ff9199'};
    for (const [key,value] of Object.entries({...values,...semantic})) {
      const name = '--skin-' + key;
      let legacy='';
      if (id.startsWith('legacy-') && legacyColors[key]) {
        const keys=legacyOverrides[key] || [key==='topbar'?'headerFill':key+'Fill','fill'];
        if (!keys.some(k=>theme.overrideKeys.includes(k))) legacy=get('--cdq-' + legacyColors[key]);
      }
      vars[name] = get(name) || legacy || value;
    }
    vars['--skin-decor'] = decoration(decor, get('--cdq-bg-v2793'));
    vars['--skin-decor-fit'] = get('--cdq-personal-fit') === 'contain' ? 'contain' : 'cover';
    return Object.freeze({id,label,icons,light,season,vars:Object.freeze(vars),
      // Seasonal decoration must leave the selected Android layout in place.
      isDefaultGradient:theme.isDefaultGradient});
  }
  function open() {
    if (!window.cdqPersonalAppearance?.account?.() ||
        typeof window.cdqOpenSettingsV2294 !== 'function' ||
        root.classList.contains('cdq-workspace-reader-open') ||
        document.getElementById('cdqPersonalEditor')?.open) return false;
    let modal = document.getElementById('cdqSettingsModalV2294');
    if (!modal || modal.hidden || getComputedStyle(modal).display === 'none') {
      // Both native workspaces adopt this exact panel on cdq:settings-opened.
      window.cdqOpenSettingsV2294();
      modal = document.getElementById('cdqSettingsModalV2294');
    }
    if (!modal || modal.hidden || getComputedStyle(modal).display === 'none') return false;
    const tab = document.getElementById('cdq-settings-tab-appearance');
    if (!tab || tab.disabled || !modal.contains(tab)) return false;
    tab.click();
    tab.focus({preventScroll:true});
    const panel = document.getElementById('cdq-settings-panel-appearance');
    return !!panel && !panel.hidden && modal.contains(panel) &&
      !!panel.querySelector('[data-personal-entry]') && tab.getAttribute('aria-selected') === 'true';
  }
  let pending=false, previous='';
  function refresh() {
    if (pending) return;
    pending=true;
    queueMicrotask(() => {
      pending=false;
      const detail = read();
      const signature = JSON.stringify(detail);
      if (signature === previous) return;
      previous=signature;
      window.dispatchEvent(new CustomEvent('cdq:terrain-theme',{detail}));
    });
  }
  window.cdqTerrainTheme=Object.freeze({read,open,winterIcon});
  window.addEventListener('cdq:appearance-rendered',refresh);
  window.addEventListener('cdq:personal-image',refresh);
  window.addEventListener('pageshow',refresh);
  new MutationObserver(refresh).observe(root,{attributes:true,attributeFilter:[
    'data-cdq-season','data-cdq-pc-scene','data-cdq-background-v2793','data-cdq-icon-style','data-cdq-palette'
  ]});
  // A personal image can finish loading after the rest of the theme.
  let lastImage='';
  new MutationObserver(() => {
    const stamp=root.style.getPropertyValue('--cdq-personal-image') +
      root.style.getPropertyValue('--cdq-personal-fit');
    if (stamp !== lastImage) { lastImage=stamp; refresh(); }
  }).observe(root,{attributes:true,attributeFilter:['style']});
  refresh();
})();
