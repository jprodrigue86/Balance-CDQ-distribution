/* CDQ 29.65: one image catalogue shared by Android and PC.
 * Existing V2963 entry points remain the compatibility API used by the app.
 * This module does not modify account, navigation, file or calibration handlers. */
(function () {
  'use strict';
  const root = document.documentElement;
  function installIconDetail() {
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('focusable','false');
    svg.style.cssText='position:absolute;width:0;height:0;pointer-events:none';
    const defs=document.createElementNS(ns,'defs');
    const filter=document.createElementNS(ns,'filter');
    filter.id='cdq-icon-detail-2972';
    filter.setAttribute('color-interpolation-filters','sRGB');
    const detail=document.createElementNS(ns,'feConvolveMatrix');
    detail.setAttribute('order','3');
    detail.setAttribute('kernelMatrix','0 -.085 0 -.085 1.34 -.085 0 -.085 0');
    detail.setAttribute('divisor','1');
    detail.setAttribute('preserveAlpha','true');
    detail.setAttribute('edgeMode','duplicate');
    filter.append(detail);
    defs.append(filter);
    svg.append(defs);
    document.body.append(svg);
  }
  if(document.body)installIconDetail();
  else document.addEventListener('DOMContentLoaded',installIconDetail,{once:true});
  const keys = ['home','deadline','folder','calibration','calcul','inventory','catalogue','invoices','opportunities','settings','trash','select-all','note','photo','rename','move','copy','favorite','send','protect','unlock','duplicate','offline','portal','newfolder','list','report','download','save','cancel','back','search','add','price','scanner','history','import','delete','share','diagnostic','users','zoom-in'];
  const allowed = new Set(keys);
  const aliases = {dossier:'folder',photos:'photo',fav:'favorite',favorites:'favorite',catalog:'catalogue',drive:'folder',root:'home',opportunityBoard:'opportunities'};
  const accent = '#2D68AF';
  const routes = [
    ['#deadline-panel','deadline'],['#cdqSettingsModalV2294','settings'],
    ['#cdqCatalogPageV2721','catalog'],['#cdqOpportunityBoardV2721,#cdqOpportunitiesPageV2638','opportunities'],
    ['#cdqTrashPageV2713','trash'],['#cdqCalibrationDialogV2565','calibration'],
    ['#cdqInventoryModernV2592','inventory'],['#cdqInvoicePageV2590','invoices'],
    ['#cdqReportOverlayV2578','report'],['#cdqCalculPageV2638','calcul'],['#cdqDrivePageV2638','dossier']
  ];
  const tones = new Set(['home','deadline','settings','catalog','opportunities','trash','calibration','inventory','invoices','report','calcul','dossier','favorites','drive']);
  const minorKeys = new Set(['refresh','print','minus','expand','collapse','login','logout','filter']);
  const canonical = key => aliases[key] || key;
  const currentTheme = () => root.dataset.cdqIconStyle || window.cdqIconThemesV2514?.getStyle?.() || 'current';
  const source = key => new URL('./assets/theme-blue-2965/' + key + '.webp', document.baseURI).href;

  window.cdqHdAssetV2963 = function (key, theme = 'metal-music') {
    key = canonical(key);
    return theme === 'metal-music' && allowed.has(key) ? source(key) : '';
  };
  // Keep native icon pixels/aspect ratios; contain them in the existing square.
  window.cdqHdGeometryV2964 = function () { return [0, 0, 512]; };
  window.cdqHdArtworkV2963 = function (key, theme = 'metal-music') {
    const url = window.cdqHdAssetV2963(key, theme);
    if (!url) return '';
    return '<svg data-hd-artwork-v2963="' + canonical(key) + '" data-action-icon="' + key + '" data-commercial-icon="' + key + '" data-icon-theme="metal-music" data-artwork-version="2965" viewBox="0 0 512 512" aria-hidden="true" focusable="false"><image x="0" y="0" width="512" height="512" preserveAspectRatio="xMidYMid meet" href="' + url + '"/></svg>';
  };
  window.cdqCloseToneV2963 = function (node) {
    for (const [selector, key] of routes) if (node?.closest?.(selector)) return key;
    const active = root.dataset.cdqWorkspace || 'home';
    return active === 'opportunityBoard' ? 'opportunities' : tones.has(active) ? active : 'home';
  };
  window.cdqCloseArtworkV2963 = function (tone = 'home') {
    if (!tones.has(tone)) tone = 'home';
    return '<svg data-close-artwork-v2963="" data-close-tone-v2963="' + tone + '" data-action-icon="finish" data-icon-theme="metal-music" data-artwork-version="2965" viewBox="0 0 512 512" aria-hidden="true" focusable="false"><image width="512" height="512" preserveAspectRatio="xMidYMid meet" href="' + source('close') + '"/></svg>';
  };
  window.cdqThemeBlueV2965 = Object.freeze({
    keys: Object.freeze(keys.slice()),
    accent: (fallback, theme = currentTheme()) => theme === 'metal-music' ? accent : fallback,
    decorateSettingsTitle: decorateSettingsTitle,
    minor: function (key, glyph, theme) {
      // The check glyph remains owned by the existing semantic status renderer.
      if (theme !== 'metal-music' || !minorKeys.has(key) || !glyph) return '';
      const fill = ['minus','filter'].includes(key) ? '#142B48' : 'none';
      return '<svg data-cdq-minor-v2965="' + key + '" data-action-icon="' + key + '" data-icon-theme="metal-music" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><g fill="' + fill + '" stroke="' + accent + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' + glyph + '</g></svg>';
    }
  });

  function decorateSettingsTitle(title) {
    if (!title) return;
    // The shared menu header now owns the separate 44 px icon column.
    if (title.closest('.cdq-settings-head-v2967')) {
      title.querySelector(':scope > .cdq-settings-heading-art-v2965')?.remove();
      return;
    }
    const theme = currentTheme();
    let art = title.querySelector(':scope > .cdq-settings-heading-art-v2965');
    if (theme !== 'metal-music') { art?.remove(); return; }
    if (art?.querySelector('image')) return;
    if (!art) {
      art = document.createElement('span');
      art.className = 'cdq-settings-heading-art-v2965';
      art.setAttribute('aria-hidden', 'true');
      title.prepend(art);
    }
    art.innerHTML = window.cdqHdArtworkV2963('settings', theme);
  }
})();
