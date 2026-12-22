/* One authenticated set of destinations in the existing Selector menu.
   The workspace retains its real buttons, route checks and drag controller. */
(() => {
  'use strict';
  if (window.cdqTerrainNav) return;
  // Route, compact caption, native drawing, full desktop/accessibility label.
  const primary = [
    ['day', 'Ma journée', 'home'],
    ['plan', 'Horaire', 'deadline'],
    ['orders', 'Bons', 'select-all', 'Bons de travail'],
    ['hours', 'Mes heures', 'history']
  ];
  const shared = [
    ['clients', 'Clients', 'users', 'Clients des bons'],
    ['drive', 'Docs bons', 'folder', 'Dossiers des bons'],
    ['catalog', 'Pièces', 'catalogue', 'Pièces et services'],
    ['due', 'Éch. équipe', 'deadline', 'Échéances de l’équipe'],
    ['calc', 'Conversion', 'calcul', 'Conversion et GRADS'],
    ['quotes', 'Soumissions', 'price'],
    ['expenses', 'Dépenses', 'invoices', 'Reçus de dépenses'],
    ['alerts', 'Avis', 'etiquette'],
    ['queue', 'Sauvegardes', 'offline'],
    ['audit', 'Journal', 'history', 'Journal local'],
    ['feedback', 'Suggestions', 'note']
  ];
  const office = [
    ['ops', 'Opérations', 'portal'],
    ['approvals', 'Approbations', 'protect'],
    ['team', 'Équipe', 'users', 'Équipe et véhicules'],
    ['invoices', 'Facturation', 'invoices', 'Facturation des bons']
  ];
  const sections = new Map([
    ['order', 'orders'], ['newOrder', 'orders'], ['lines', 'orders'],
    ['work', 'orders'], ['report', 'orders'], ['trips', 'orders'],
    ['dayEnd', 'orders'], ['appointment', 'plan'], ['client', 'clients'],
    ['time', 'hours'], ['newItem', 'catalog']
  ]);
  let row = null, actions = null, current = null, scrollTask = 0, nativeClick = false;
  let desktop = false, bureau = false, home = null, saved = null;
  const links = new Map(), artwork = new Map();
  const routes = () => [...links.keys()];
  // Keep the original per-account storage keys. Only new destinations are
  // namespaced, so e.g. the two distinct catalogues can move independently.
  function order(native, stored) {
    if (!row) return native;
    const team = routes().map(id => 'team:' + id);
    const allowed = new Set([...team, ...native]);
    if (stored.includes('team:day')) {
      return [...new Set(['team:day', ...stored.filter(k => allowed.has(k)), ...allowed])];
    }
    // Migrate a previous layout in memory until the first explicit drag.
    // On Android the first six cells stay the same for either role.
    const primaryKeys = ['team:day', 'team:plan', 'team:orders', 'home', 'team:hours'];
    const others = native.filter(key => key !== 'home');
    if (bureau) {
      if (desktop) primaryKeys.splice(1, 0, 'team:ops');
      else others.splice(1, 0, 'team:ops');
    }
    return [...new Set([...primaryKeys, ...others, ...team])];
  }
  function paintIcons() {
    if (!row) return;
    const theme = window.cdqTerrainTheme?.read?.();
    const family = theme?.icons || 'metal-music';
    const palette = document.documentElement?.dataset.cdqPalette || 'dark';
    const stamp = [theme?.id, family, palette].join('/');
    for (const [holder, icon] of artwork) {
      if (holder.dataset.terrainArt === stamp) continue;
      holder.dataset.terrainArt = stamp;
      const original = () => {
        const image = document.createElement('img');
        image.alt = '';
        image.draggable = false;
        image.src = './cdq-one/assets/icons/' + icon + '.webp';
        const ice = window.cdqTerrainTheme?.winterIcon?.(icon);
        if (ice) image.style.setProperty('--module-ice-image',ice);
        holder.replaceChildren(image);
      };
      try {
        // Only the selector's built-in renderers may supply artwork.
        const bmw = theme?.id === 'bmw' && family === 'metal-music' &&
          ({home:'home', deadline:'calendar', calibration:'weight', calcul:'calc', folder:'folder', catalogue:'book', invoices:'receipt', users:'client', note:'note', offline:'offline', price:'chart'})[icon];
        const svgText = bmw ? window.CDQBMW?.icon(bmw,64) :
          family !== 'metal-music' && (window.cdqPersonalNavigationArt?.(icon,family) ||
            window.cdqActionArtworkV2657?.(icon,family,palette));
        if (!svgText) { original(); continue; }
        const fragment = document.createElement('template');
        fragment.innerHTML = svgText;
        const svg = fragment.content.firstElementChild;
        if (svg?.localName !== 'svg' || svg.querySelector('script,foreignObject')) {
          original();
          continue;
        }
        svg.setAttribute('aria-hidden','true');
        svg.setAttribute('focusable','false');
        for (const pic of svg.querySelectorAll('image')) {
          pic.addEventListener('error', () => {
            if (holder.firstElementChild === svg) original();
          }, {once:true});
        }
        holder.replaceChildren(svg);
      } catch { original(); }
    }
  }

  // workspace-v2638 refreshes aria-current on its own buttons. Keep its state
  // intact while advertising just the current destination to screen readers.
  function nativeCurrent() {
    if (!row) return;
    for (const b of row.querySelectorAll(':scope > .bottom-nav-item[data-cdq-current="true"]')) {
      const value = current === 'calibration' ? 'page' : 'false';
      if (b.getAttribute('aria-current') !== value) b.setAttribute('aria-current', value);
    }
  }
  const observer = new MutationObserver(nativeCurrent);
  function reveal() {
    scrollTask = 0;
    if (!row || document.body.classList.contains('selection-active')) return;
    const target = current === 'calibration' ? home : links.get(current);
    if (!target) return;
    const box = row.getBoundingClientRect(), cell = target.getBoundingClientRect();
    if (!box.width || !cell.width) return;
    // Only move the navigation itself. Preserve scroll when already in view.
    const axis = desktop ? 'scrollTop' : 'scrollLeft';
    const start = desktop ? 'top' : 'left', end = desktop ? 'bottom' : 'right';
    if (current === 'day') row[axis] = 0;
    else if (cell[start] < box[start]) row[axis] += cell[start] - box[start];
    else if (cell[end] > box[end]) row[axis] += cell[end] - box[end];
  }
  function update(name) {
    if (!row) return;
    const next = sections.get(name) || name;
    if (current === next) return;
    current = next;
    row.toggleAttribute('data-terrain-active', current !== 'calibration');
    for (const [id, b] of links) {
      const active = id === current;
      b.dataset.cdqCurrent = String(active);
      b.setAttribute('aria-current', active ? 'page' : 'false');
    }
    nativeCurrent();
    cancelAnimationFrame(scrollTask);
    if (!nativeClick) scrollTask = requestAnimationFrame(reveal);
  }

  // The desktop header may be created after authentication. Its icon is
  // copied from the home button by desktop-model2, as for the other themes.
  function title() {
    const h1 = document.querySelector('#cdqPcHomeHeading h1');
    if (!h1 || !saved) return;
    titleObserver.disconnect();
    if (h1.textContent.trim() === 'Accueil') {
      saved.heading = h1;
      h1.textContent = 'Étalonnage';
    }
  }
  const titleObserver = new MutationObserver(title);
  function detach() {
    cancelAnimationFrame(scrollTask);
    observer.disconnect();
    titleObserver.disconnect();
    if (row) {
      window.cdqInterfaceV2708?.finish?.(true);
      current = 'calibration';
      nativeCurrent();
      row.removeAttribute('data-terrain-active');
      for (const b of links.values()) b.remove();
      links.clear();
      artwork.clear();
      home.firstElementChild.replaceWith(saved.icon);
      home.querySelector('small').textContent = saved.caption;
      home.removeAttribute('data-cdq-etal');
      delete home.dataset.terrainIcon;
      for (const [key, value] of saved.attrs) {
        if (value === null) home.removeAttribute(key);
        else home.setAttribute(key, value);
      }
      if (saved.heading) saved.heading.textContent = 'Accueil';
      row.scrollLeft = row.scrollTop = 0;
    }
    row = actions = current = home = saved = null;
    desktop = bureau = false;
    window.cdqInterfaceV2708?.applyOrder?.();
  }
  function attach(callbacks) {
    const nav = document.querySelector('.bottom-nav[data-cdq-sliding-nav="true"]');
    const original = nav?.querySelector(':scope > .home-nav-button');
    if (!original?.firstElementChild || !original.querySelector('small') ||
        !['android', 'pc'].includes(nav.dataset.cdqPlatform) ||
        !['terrain', 'bureau'].includes(callbacks?.role) ||
        typeof callbacks.go !== 'function' || typeof callbacks.calibration !== 'function') {
      detach();
      return false;
    }
    if (row === nav && home === original && callbacks.role === actions.role &&
        [...links.values()].every(b => b.parentElement === nav)) {
      actions = callbacks;
      return true;
    }
    detach();
    row = nav;
    actions = callbacks;
    desktop = nav.dataset.cdqPlatform === 'pc';
    bureau = callbacks.role === 'bureau';
    home = original;
    const small = home.querySelector('small');
    saved = {icon: home.firstElementChild, caption: small.textContent,
      attrs: ['title', 'aria-label'].map(key => [key, home.getAttribute(key)])};
    home.dataset.workspaceRoute = 'home';
    home.setAttribute('data-cdq-etal', '');
    home.dataset.terrainIcon = 'calibration';
    home.setAttribute('aria-label', 'Étalonnage, choisir une compagnie');
    home.setAttribute('title', 'Étalonnage');
    small.textContent = 'Étalonnage';
    const art = document.createElement('span');
    art.className = 'cdq-etal-art';
    saved.icon.replaceWith(art);
    artwork.set(art, 'calibration');
    if (desktop) {
      titleObserver.observe(document.body, {childList:true, subtree:true});
      title();
    }
    const buttons = document.createDocumentFragment();
    const destinations = [...primary, ...shared, ...(bureau ? office : [])];
    for (const [id, compact, icon, label = compact] of destinations) {
      // Distinct from .bottom-nav-item, whose labels the workspace interprets
      // as legacy commands (including its own Dossier, Catalogue and Factures).
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cdq-terrain-link';
      b.dataset.terrainPage = id;
      b.dataset.terrainIcon = icon;
      b.setAttribute('aria-label', label);
      const holder = document.createElement('span');
      const caption = document.createElement('small');
      caption.textContent = desktop ? label : compact;
      b.append(holder, caption);
      buttons.append(b);
      links.set(id, b);
      artwork.set(holder, icon);
    }
    paintIcons();
    row.prepend(buttons);
    window.cdqInterfaceV2708?.applyOrder?.();
    observer.observe(row, {attributes:true, subtree:true, attributeFilter:['aria-current']});
    update('calibration');
    return true;
  }

  // Install before the deferred workspace module. A normal native command
  // continues exactly once, and only after leaving the new content safely.
  window.addEventListener('cdq:terrain-theme',paintIcons);
  window.addEventListener('click', event => {
    if (!row || event.defaultPrevented) return;
    const b = event.target.closest?.('button');
    if (b?.parentElement !== row || b.disabled) return;
    const id = b.dataset.terrainPage;
    if (links.get(id) === b || b === home) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (Date.now() < Number(row.dataset.suppressClickUntilV2708) ||
          document.body.classList.contains('selection-active')) return;
      // Mirror the native workspace switch, which closes the deadline panel
      // through its own button and never dismisses unrelated dialogs.
      document.querySelector('#deadline-panel[open] [data-field="close"]')?.click();
      // Never let the legacy requestHome action clear the chosen company.
      if (b === home) actions.calibration();
      else actions.go(id);
    } else if (current !== 'calibration' && (b.classList.contains('bottom-nav-item') ||
               b.id === 'cdqPcSettingsNavV2871')) {
      let accepted = false;
      nativeClick = true;
      try { accepted = actions.calibration() === true; }
      finally {
        nativeClick = false;
        if (!accepted) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      }
    }
  }, true);
  window.cdqTerrainNav = Object.freeze({attach, update, detach, routes, order});
})();
