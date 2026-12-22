/* CDQ • lecture ponctuelle de Selector. Toutes les longueurs sont en pixels CSS.
 * Pas de texte, de valeur métier, d'identifiant ni de position de défilement.
 * Les boîtes mesurent la mise en page, pas les pixels opaques des images. */
(() => {
  'use strict';
  const root = document.documentElement;
  const script = document.currentScript;
  const build = [script?.dataset.cdqPerfVersion, root.dataset.cdqPcVersion]
    .find(s => /^\d{1,3}\.\d{1,3}$/.test(s)) ?? null;
  const sides = ['top', 'right', 'bottom', 'left'];
  // Les variables env() d'une iframe ne représentent pas l'écran de l'hôte.
  // Quatre propriétés locales sur un script invisible, sans ajouter de nœuds.
  const shell = shellWindow();
  const probe = shell ? shell.document.querySelector('script[data-cdq-viewport="shell"]') :
    window === parent ? script : null;
  for (const side of sides) {
    probe?.style.setProperty('--cdq-perf-' + side, 'env(safe-area-inset-' + side + ', -1px)');
  }

  const num = n => Number.isFinite(n) ? Math.round(n * 1000) / 1000 : null;
  const pick = (s, allowed) => allowed.includes(s) ? s : null;
  const byId = id => document.getElementById(id);
  const px = s => /^\d+(?:\.\d+)?px$/.test(s.trim()) ? num(parseFloat(s)) : null;
  const range = id => {
    // Le getter historique du réglage général peut écrire dans le stockage.
    // Lire uniquement les trois curseurs CDQ quand ils sont disponibles.
    const el = byId(id);
    const n = el?.type === 'range' ? el.valueAsNumber : null;
    return Number.isInteger(n) && n >= 0 && n <= 100 ? n : null;
  };
  function system() {
    const s = navigator.userAgentData?.platform || navigator.platform;
    if (root.classList.contains('android') || s === 'Android') return 'android';
    if (/^Win/i.test(s)) return 'windows';
    if (/^i(Pad|Phone|Pod|OS)/i.test(s)) return 'ios';
    if (/^Mac/i.test(s)) return 'macos';
    if (/^Linux/i.test(s)) return 'linux';
    return null;
  }
  function shellWindow() {
    try {
      if (window !== parent && parent.document.documentElement) return parent;
    } catch (_) { /* Origine différente, ne pas sonder la fenêtre hôte. */ }
    return null;
  }
  const viewport = w => ({width:num(w.innerWidth), height:num(w.innerHeight)});
  const visible = v => ({width:num(v?.width), height:num(v?.height), scale:num(v?.scale)});
  function insets() {
    // Le conteneur natif peut déjà avoir déduit les barres système.
    // Un zéro CSS du cadre ne mesure pas la hauteur de ces barres.
    const browser = shell?.document.documentElement.dataset.cdqBrowserSafe === '1';
    const native = !browser && root.dataset.cdqSafeFrame === '1';
    const useProbe = !native && probe?.isConnected;
    const style = useProbe ? (shell || window).getComputedStyle(probe) :
      browser ? shell.getComputedStyle(shell.document.documentElement) : null;
    const safeArea = {};
    for (const side of sides) {
      const key = (useProbe ? '--cdq-perf-' : '--cdq-window-') + side;
      safeArea[side] = style ? px(style.getPropertyValue(key)) : null;
    }
    const measured = sides.some(side => safeArea[side] !== null);
    return {safeArea, safeAreaSource: native ? 'native' : measured ? (shell ? 'shell' : 'css') : null};
  }
  function rect(el) {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0)) return null;
    if (el.checkVisibility ? !el.checkVisibility({opacityProperty:true, visibilityProperty:true}) :
      getComputedStyle(el).visibility === 'hidden') return null;
    return r;
  }
  function box(el) {
    const r = rect(el);
    return r ? {x:num(r.x), y:num(r.y), width:num(r.width), height:num(r.height)} : null;
  }
  const font = el => el ? px(getComputedStyle(el).fontSize) : null;
  function overflow(el) {
    if (!el) return null;
    const style = getComputedStyle(el);
    const allows = mode => /^(auto|overlay|scroll)$/.test(mode) ||
      (mode === 'visible' && el === document.scrollingElement);
    return {x:Number(allows(style.overflowX) && el.scrollWidth > el.clientWidth + 1),
      y:Number(allows(style.overflowY) && el.scrollHeight > el.clientHeight + 1)};
  }
  function pcBanner() {
    const scenes = document.getElementsByClassName('cdq-pc-season-scene');
    for (let i = Math.min(scenes.length, 12)-1; i >= 0; i--) {
      const scene = box(scenes[i]);
      if (scene) return scene;
    }
    return box(byId('cdqPcHomeHeading'));
  }

  const mean = a => a.length ? num(a.reduce((sum, n) => sum+n, 0) / a.length) : null;
  const spread = a => a.length ? num(Math.max(...a) - Math.min(...a)) : null;
  const diffs = (a, f) => a.slice(1).map((item, i) => f(item, a[i]));
  function summarize(line, axis) {
    const dim = axis === 'x' ? 'width' : 'height';
    const mid = r => r[axis] + r[dim] / 2;
    line.sort((a,b) => mid(a.btn) - mid(b.btn));
    const gap = diffs(line, (a,b) => a.btn[axis] - b.btn[axis] - b.btn[dim]);
    const icons = line.map(item => item.icon).filter(Boolean);
    const steps = icons.length === line.length ? diffs(icons, (a,b) => mid(a) - mid(b)) : [];
    const widths = icons.map(i => i.width);
    const heights = icons.map(i => i.height);
    const fonts = line.map(item => item.labelSize).filter(Number.isFinite);
    return {
      axis, count:line.length, iconCount:icons.length,
      buttonWidth:mean(line.map(item => item.btn.width)), buttonHeight:mean(line.map(item => item.btn.height)),
      iconWidth:mean(widths), iconHeight:mean(heights),
      widthVariation:spread(widths), heightVariation:spread(heights),
      fontSize:mean(fonts), fontVariation:spread(fonts),
      gap:mean(gap), gapVariation:spread(gap), step:mean(steps), stepVariation:spread(steps)
    };
  }
  function rows(groups, axis) {
    const lines = [];
    const cross = axis === 'x' ? 'y' : 'x';
    for (const group of groups) {
      if (!group) continue;
      for (let i=0; i < Math.min(group.children.length, 24); i++) {
        const el = group.children[i];
        if (el.tagName !== 'BUTTON') continue;
        const btn = rect(el);
        if (!btn) continue;
        // Les dessins du thème peuvent se trouver dans un pseudo-élément du premier span.
        const icon = el.firstElementChild?.getBoundingClientRect();
        const item = {btn, icon:icon?.width && icon.height ? icon : null,
          labelSize:font(el.children.length > 1 ? el.lastElementChild : el)};
        const line = lines.find(l => Math.abs(l[0].btn[cross] - btn[cross]) < 1);
        if (line) line.push(item);
        else lines.push([item]);
      }
    }
    lines.sort((a,b) => a[0].btn[cross] - b[0].btn[cross]);
    return lines.map(line => summarize(line, axis));
  }
  window.cdqPerfGeometry = function cdqPerfGeometry() {
    const desktop = root.classList.contains('cdq-desktop-v2676');
    const os = system();
    const platform = desktop || root.hasAttribute('data-cdq-pc-version') ? 'pc' : os === 'android' ? 'android' : null;
    const menuNode = document.querySelector('.bottom-nav');
    const menu = box(menuNode);
    const listNode = byId('filesContainer');
    const list = box(listNode);
    const companyNode = byId('companyButton');
    const company = box(companyNode);
    const searchNode = [byId('companySearch'),byId('cdqPcFileSearch')].find(rect);
    const banner = desktop ? pcBanner() : box(byId('appHeader'));
    return {
      platform, system:os, version:build,
      season:pick(root.dataset.cdqSeason || 'none',
        ['none','christmas','new-year','halloween','easter','valentine','quebec','canada','birthday']),
      skin:pick(root.dataset.cdqSkin || 'cdq', ['cdq','light','cobalt','neon','graphite','sapphire','edition','bmw']),
      settings:{general:range('cdqGeneralScaleRange'), text:range('cdqTextScaleRange'), icon:range('cdqIconScaleRange')},
      screen:{width:num(screen.width), height:num(screen.height), availableWidth:num(screen.availWidth), availableHeight:num(screen.availHeight)},
      viewport:viewport(window), visual:visible(window.visualViewport),
      shell:shell ? {viewport:viewport(shell), visual:visible(shell.visualViewport)} : null,
      // Le DPR peut inclure le zoom du navigateur. Aucune inférence sur les réglages de l'OS.
      dpr:num(window.devicePixelRatio), osScale:null, browserZoom:null, physicalScreen:null,
      ...insets(),
      banner, menu, company, search:box(searchNode), list,
      text:{root:font(root), company:company ? font(companyNode) : null, search:font(searchNode)},
      navigation:rows([menuNode],desktop ? 'y' : 'x'),
      actions:rows([byId('cdqTopActionsV2204'), byId('cdqClientActionsV2640')],'x'),
      scroll:{menu:overflow(menu && menuNode), list:overflow(list && listNode), page:overflow(document.scrollingElement)}
    };
  };
})();
