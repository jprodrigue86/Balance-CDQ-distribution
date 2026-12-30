/* One authenticated set of destinations in the existing Selector menu.
   The workspace retains its real buttons, route checks and drag controller. */
(() => {
  'use strict';
  if (window.cdqTerrainNav) return;
  // Route, compact caption, native drawing, full desktop/accessibility label.
  const primary = [
    ['day', 'Ma journée', 'home'],
    ['plan', 'Horaire', 'history'],
    ['orders', 'Bons', 'select-all', 'Bons de travail']
  ];
  const shared = [
    ['quotes', 'Soumissions', 'price'],
    ['queue', 'Sauvegardes', 'offline']
  ];
  const office = [
    ['catalog', 'Pièces', 'etiquette', 'Pièces et services'],
    ['ops', 'Opérations', 'portal'],
    ['approvals', 'Approbations', 'protect'],
    ['invoices', 'Facturation', 'invoices', 'Facturation des bons']
  ];
  const sections = new Map([
    ['order', 'orders'], ['newOrder', 'orders'], ['lines', 'orders'],
    ['work', 'orders'], ['report', 'orders'], ['trips', 'orders'],
    ['dayEnd', 'orders'], ['appointment', 'plan'], ['client', 'calibration'], ['clients', 'calibration'],
    ['drive', 'orders'], ['hours', 'day'], ['time', 'day'], ['newItem', 'catalog'], ['inventory', 'catalog']
  ]);
  let systemStrip = null;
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
    const primaryKeys = ['team:day', 'team:plan', 'team:orders', 'home'];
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
    // Centrer la destination active sur mobile, sans déplacer son contenu
    // ni interrompre un glissement de la barre personnalisée.
    if (!desktop) {
      row.scrollLeft = current === 'day' ? 0 :
        row.scrollLeft + cell.left + cell.width / 2 - box.left - box.width / 2;
      return;
    }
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
  // La page d’équipe conserve sa propre cloche dans son en-tête.
  // Une seule commande est déplacée entre les en-têtes du sélecteur.
  let bell, bellFrame = 0, count = null, bellLastRun = 0, bellTrail = 0;
  const headers = '.cdq-settings-head-v2967,.deadline-head,.cdq-cal-head,.cdq-invoice-title,.cdq-im-top,.cdq-workspace-head,.cdq-home-head-v3044,#cdqPcHomeHeading';
  function positionBell() {
    bellFrame = 0;
    bellLastRun = Date.now();
    if (!row || !bell) return;
    const root = document.documentElement;
    if (root.matches('[data-terrain-view],.cdq-workspace-reader-open') ||
        document.body.classList.contains('selection-active')) {
      bell.remove();
      return;
    }
    const visible = el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
    // Patron d'en-tête approuvé : quand un en-tête de page est visible, la
    // cloche y descend à la place du X; la bannière ne la reçoit que sinon.
    const choices = [...document.querySelectorAll(headers)].filter(visible);
    // Ordre : dialogue ou Réglages ouverts, puis en-tête d'une page ouverte,
    // puis tout autre en-tête de page, puis l'en-tête d'accueil (Étalonnage),
    // puis l'en-tête d'accueil PC; la bannière ne reçoit la cloche que sinon.
    let target = choices.find(el=>el.closest('dialog[open],#cdqSettingsModalV2294')) ||
      choices.find(el=>el.closest('.cdq-workspace-page,dialog')) ||
      choices.find(el=>el.id!=='cdqPcHomeHeading' && !el.classList.contains('cdq-home-head-v3044')) ||
      choices.find(el=>el.classList.contains('cdq-home-head-v3044')) ||
      choices[0];
    if (!target) {
      target = document.getElementById('appHeader');
      if (target && !visible(target)) target = null;
    }
    if (!target) { bell.remove(); return; }
    // L'Inventaire moderne porte sa grille d'en-tête dans un enfant
    // (.cdq-im-head) : la cloche y descend pour prendre la colonne 3,
    // à la place de son X, comme dans les autres en-têtes au patron.
    const host = target.matches('[data-cdq-heading-layout-v2675]') ? target :
      target.querySelector('[data-cdq-heading-layout-v2675]') || target;
    if (bell.parentNode !== host) host.append(bell);
  }
  // Lot G-1 (30.45) — le placement de la cloche n'a pas à suivre chaque
  // mutation : sous une rafale (repeints de la liste, mesures du lecteur),
  // le balayage complet des en-têtes à chaque image sature le fil
  // principal. Au plus un balayage par 150 ms; la dernière mutation
  // obtient toujours son passage de rattrapage.
  function queueBell() {
    if (!bell || bellFrame) return;
    const wait = 150 - (Date.now() - bellLastRun);
    if (wait <= 0) { bellFrame = requestAnimationFrame(positionBell); return; }
    if (!bellTrail) bellTrail = setTimeout(() => {
      bellTrail = 0;
      if (bell && !bellFrame) bellFrame = requestAnimationFrame(positionBell);
    }, wait);
  }
  // Lot G-1b (30.45) — le resultat de positionBell ne depend que de
  // l'ensemble des en-tetes presents, de la banniere et des classes
  // d'etat (racine et corps). Les mutations d'attributs observees
  // gardent leur declenchement direct; pour le childList du corps,
  // seuls les noeuds qui portent un en-tete, la banniere ou la cloche
  // elle-meme peuvent changer le resultat : le reste du brassage du
  // corps (repeints, minuteurs, bulles) ne rearme plus le balayage.
  function queueBellOnChange(records) {
    for (const record of records) {
      if (record.type === 'attributes') { queueBell(); return; }
      for (const node of [...record.addedNodes, ...record.removedNodes]) {
        if (node.nodeType === 1 && (node === bell || node.id === 'appHeader' ||
            node.matches(headers) || !!node.querySelector(headers) ||
            !!node.querySelector('#appHeader'))) { queueBell(); return; }
      }
    }
  }
  const headerChanges = new MutationObserver(queueBellOnChange);
  // Le repère appartient au bouton Sauvegardes du profil courant. Il ne
  // représente ni la connexion réseau du PC, ni les tâches de CDQ Drive.
  function teamIndicator(state,label,alert) {
    const b=links.get('queue');
    if (!b) return;
    const mark=alert || ['blocked','conflict','denied'].includes(state) ? '!' :
      ['offline','retrying'].includes(state) ? '…' : '';
    const text='Sauvegardes · Équipe · '+label;
    if (b.getAttribute('aria-label') !== text) {
      b.title=text;
      b.setAttribute('aria-label',text);
    }
    if (mark) {
      if (b.dataset.teamSignal !== mark) b.dataset.teamSignal=mark;
    } else if (b.hasAttribute('data-team-signal')) delete b.dataset.teamSignal;
  }
  function noticeCount(n) {
    if (!bell || (n !== null && (!Number.isSafeInteger(n) || n < 0))) return;
    if (n !== count) {
      count = n;
      bell.querySelector('em').textContent = n ? String(n) : '';
      bell.setAttribute('aria-label',n === null ? 'Avis, nombre à vérifier' : 'Avis, ' + n + (n === 1 ? ' non lu' : ' non lus'));
    }
    queueBell();
  }
  function createBell() {
    bell = document.createElement('button');
    bell.type = 'button';
    bell.id = 'cdqNoticeBell';
    bell.setAttribute('aria-label','Avis, nombre à vérifier');
    bell.innerHTML = '<svg aria-hidden="true" width="28" height="28" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"><path d="M5 24c0-3 3-3 3-11a8 8 0 1 1 16 0c0 8 3 8 3 11ZM16 3v2M13 27a3.5 3.5 0 0 0 6 0"/></svg><em aria-hidden="true"></em>';
    bell.onclick = event => {
      if (event.currentTarget !== bell || !bell.isConnected || !actions) return;
      const panel = document.getElementById('cdqSettingsModalV2294');
      if (panel && !panel.hidden && getComputedStyle(panel).display!=='none') {
        panel.querySelector('#cdqSettingsCloseV2294')?.click();
        if (panel.isConnected && !panel.hidden && getComputedStyle(panel).display!=='none') return;
      }
      document.querySelector('#deadline-panel[open] [data-field="close"]')?.click();
      actions.go('alerts',undefined,undefined,true);
    };
    headerChanges.observe(document.documentElement,{attributes:true,attributeFilter:['class','data-terrain-view','data-cdq-workspace','data-cdq-pc-scene']});
    headerChanges.observe(document.body,{attributes:true,attributeFilter:['class'],childList:true});
    queueBell();
  }
  window.addEventListener('cdq:settings-opened',queueBell);
  document.addEventListener('close',queueBell,true);
  document.addEventListener('click',queueBell,true);
  // Interrupteur à gauche, hors du défilement et du réordonnancement.
  // La session et toutes les gardes de saisie restent celles du montage.
  let mobileToggle;
  function removeToggle() {
    mobileToggle?.remove();
    mobileToggle = null;
  }
  function updateToggle() {
    const host = window.cdqTerrainHost;
    const state = host?.modeState?.();
    if (!row?.isConnected || desktop || !state || state.role !== actions?.role ||
        host.navMode() !== state.role || !state.modes.includes('terrain') || !state.modes.includes('bureau'))
      return removeToggle();
    if (!mobileToggle) {
      const button = document.createElement('button');
      button.id = 'cdqMobileModeToggle';
      button.type = 'button';
      button.setAttribute('role','switch');
      button.setAttribute('aria-label','Mode Bureau ou Terrain');
      const track = document.createElement('span');
      track.setAttribute('aria-hidden','true');
      const label = document.createElement('span');
      button.append(track,label);
      button.addEventListener('click', () => {
        if (button !== mobileToggle || button.disabled || !button.isConnected ||
            host.navMode() !== actions?.role || !button.getClientRects().length) return;
        // Réglages reste une page sur Android. Utiliser sa commande protège
        // l’onglet ouvert et ses valeurs au lieu de revenir à Ma journée.
        const settings = document.querySelector('#cdqSettingsModalV2294 [data-mode-switch]');
        if (settings?.getClientRects().length) settings.click();
        else host.switchMode();
      });
      mobileToggle = button;
      row.before(button);
    }
    const terrain = state.role === 'terrain';
    const current = terrain ? 'Terrain' : 'Bureau';
    const next = terrain ? 'Bureau' : 'Terrain';
    const target = state.pending ? 'Vérification du profil '+next+'…' : 'Passer à CDQ '+next;
    if (mobileToggle.lastChild.textContent !== current) mobileToggle.lastChild.textContent = current;
    mobileToggle.disabled = state.pending;
    mobileToggle.setAttribute('aria-busy', String(state.pending));
    mobileToggle.setAttribute('aria-checked', String(terrain));
    mobileToggle.setAttribute('aria-description', 'Profil actuel, '+current+'. '+target);
    mobileToggle.title = target;
  }
  window.addEventListener('cdq:mode-state',updateToggle);
  function detach() {
    removeToggle();
    systemStrip?.remove();
    systemStrip = null;
    headerChanges.disconnect();
    cancelAnimationFrame(bellFrame);
    clearTimeout(bellTrail);
    bellFrame = 0; count = null;
    bellTrail = 0;
    bellLastRun = 0;
    bell?.remove();
    bell = null;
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
    if (row) delete row.dataset.cdqMenuRole;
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
    if (row === nav && home === original && callbacks.role === actions.role && callbacks.seals === actions.seals &&
        [...links.values()].every(b => b.parentElement === nav)) {
      actions = callbacks;
      return true;
    }
    detach();
    row = nav;
    actions = callbacks;
    desktop = nav.dataset.cdqPlatform === 'pc';
    if (!desktop) {
      systemStrip = document.createElement('div');
      systemStrip.id = 'cdqSystemStrip';
      systemStrip.setAttribute('aria-hidden','true');
      document.body.append(systemStrip);
    }
    bureau = callbacks.role === 'bureau';
    row.dataset.cdqMenuRole = callbacks.role;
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
    artwork.set(art, 'list');
    if (desktop) {
      titleObserver.observe(document.body, {childList:true, subtree:true});
      title();
    }
    const buttons = document.createDocumentFragment();
    const destinations = [...primary, ...shared, ...(bureau ? office : [])];
    if (bureau && callbacks.seals === true)
      destinations.splice(destinations.findIndex(([id])=>id==='ops')+1,0,['seals','Bris de sceau','report']);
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
    createBell();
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
      else actions.go(id,undefined,undefined,true);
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
  function requestQuote(info) {
    if (!actions || !links.has('quotes') || !info) return false;
    actions.go('quotes',undefined,info);
    return true;
  }
  window.cdqTerrainNav = Object.freeze({attach, update, detach, routes, order, noticeCount, teamIndicator, requestQuote, role:()=>actions?.role});
})();
