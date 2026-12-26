/* Les deux Selector reconstruisent leurs onglets à chaque ouverture. */
;(() => {
  'use strict';
  if (window.cdqUnifiedSettings) return;
  const account = () => window.cdqPersonalAppearance?.account?.();
  const settings = () => document.getElementById('cdqSettingsModalV2294');
  const visible = modal => !!modal && !modal.hidden && getComputedStyle(modal).display !== 'none';
  let binding, mounted;
  const accessEpoch = () => typeof cdqDriveAccessEpochV2745 === 'number' ? cdqDriveAccessEpochV2745 : null;

  // Vérifier les deux espaces, même si la saisie en cours n’est plus visible.
  function logoutBlock(owner, epoch) {
    const changed = 'Le compte a changé. Rouvrez les réglages.';
    try {
      if (!owner || owner !== account() || epoch !== accessEpoch() || cdqAccessState !== 'ready') return changed;
      if (window.cdqTerrainHost?.sessionBusy?.()) {
        return 'Terminez votre saisie et vérifiez la synchronisation dans Sauvegardes avant de vous déconnecter.';
      }
      const invoice = document.getElementById('cdqInvoicePageV2590');
      if (invoice?.querySelector('[data-inv-clear]:enabled, [data-inv-take]:disabled') ||
          [...(invoice?.querySelectorAll('#cdqInvoiceAmountV2590,#cdqInvoiceDateV2590,#cdqInvoiceMerchantV2590') || [])]
            .some(input => input.value.trim())) {
        return 'Une facture est en cours de saisie. Retournez dans Factures pour la terminer.';
      }
      const jobs = window.cdqDriveBackgroundV2746.status();
      if (jobs.authorized && jobs.owner !== owner) return changed;
      if (jobs.running || jobs.activeCount || jobs.pendingCount || jobs.nativeActiveCount ||
          jobs.nativeQueuedCount || jobs.nativeError || window.cdqDriveWritesPendingV2746() ||
          window.cdqFieldWorkV2729?.state?.()?.active || window.cdqPendingSendRows2967?.().length ||
          window.cdqInvoiceTasks3011?.().length || document.documentElement.classList.contains('cdq-workspace-reader-open')) {
        return 'Une opération est en cours ou en attente. Vérifiez « Tâches en cours » avant de vous déconnecter.';
      }
      return '';
    } catch {
      return 'Impossible de vérifier les tâches en cours. Réessayez dans un instant.';
    }
  }

  function mountLogout(modal) {
    const files = modal.querySelector('#cdq-settings-panel-files');
    const logout = modal.querySelector('[data-cdq-account-logout]');
    if (!files || !logout || logout.closest('[data-cdq-session-actions]') ||
        typeof window.cdqAccountV2647?.logout !== 'function') return;
    const owner = account(), epoch = accessEpoch();
    const status = files.querySelector('#cdqDefaultGoogleStatusV2294')?.closest('section');
    const card = document.createElement('section');
    card.className = 'cdq-settings-card-v2294';
    card.dataset.cdqSessionActions = '';
    const actions = document.createElement('div');
    actions.className = 'cdq-settings-row-v2294';
    const confirmation = document.createElement('div');
    confirmation.hidden = true;
    confirmation.innerHTML = '<p role="alert"></p><div class="cdq-settings-row-v2294">' +
      '<button type="button">Annuler</button><button type="button" data-cdq-confirm-logout>Confirmer la déconnexion</button></div>';
    const [cancel, confirm] = confirmation.querySelectorAll('button');
    const message = confirmation.querySelector('p');
    let source;
    function check() {
      const warning = logoutBlock(owner, epoch);
      message.textContent = warning || 'Fermer la session CDQ sur cet appareil ? Les brouillons enregistrés resteront sur cet appareil.';
      confirm.disabled = !!warning;
      return !warning;
    }
    function ask(event) {
      source = event.currentTarget;
      if (!source.isConnected || logout.disabled || !visible(modal) || files.hidden) return;
      check();
      actions.hidden = true;
      confirmation.hidden = false;
      cancel.focus();
    }
    cancel.onclick = () => {
      confirmation.hidden = true;
      actions.hidden = false;
      source?.focus();
    };
    confirm.onclick = () => {
      if (!confirm.isConnected || confirm.disabled || confirmation.hidden ||
          logout.disabled || files.hidden || !visible(modal) || !check()) return;
      logout.disabled = confirm.disabled = cancel.disabled = true;
      window.cdqAccountV2647.logout();
    };
    const old = logout.parentElement;
    const change = modal.querySelector('#cdqChangeAccount3013');
    if (change) {
      // Le PC garde son dialogue natif et ses outils de transfert et de récupération.
      change.addEventListener('click', () => {
        const box = document.getElementById('cdqSwitch3013');
        const go = box?.querySelector('footer button:last-child');
        if (!go) return;
        go.addEventListener('click', event => {
          const warning = logoutBlock(owner, epoch);
          if (!warning) return;
          event.stopImmediatePropagation();
          const alert = box.querySelector('[role=alert]');
          alert.textContent = warning;
          alert.hidden = false;
        }, true);
      });
    }
    modal.querySelector('#cdq-settings-tab-files').textContent = 'Compte';
    const art = logout.querySelector('.cdq-settings-action-art-v2708');
    logout.textContent = 'Se déconnecter';
    if (art) logout.prepend(art);
    logout.onclick = ask;
    actions.append(logout);
    // Le bouton Android « Changer de compte » appelait directement la même déconnexion.
    if (!change && files.contains(old)) {
      const switchButton = old.querySelector('button');
      if (switchButton?.onclick === window.cdqAccountV2647.logout) {
        switchButton.onclick = ask;
        actions.append(switchButton);
      }
      if (!old.children.length) old.remove();
    }
    // La fiche d’identité est réutilisée à la prochaine ouverture. Garder les
    // commandes à côté pour que Selector les reconstruise avec le bon compte.
    card.append(actions, confirmation);
    if (status) status.after(card);
    else files.prepend(card);
  }

  function open() {
    if (!account() || document.documentElement.classList.contains('cdq-workspace-reader-open') ||
        document.getElementById('cdqPersonalEditor')?.open) return false;
    if (!visible(settings())) window.cdqOpenSettingsV2294?.();
    return visible(settings());
  }

  function unmount() {
    if (!mounted) return;
    const {tab, panel, tabs, onTab} = mounted;
    mounted = null;
    tabs.removeEventListener('click', onTab);
    if (tab.isConnected && !panel.hidden) tabs.querySelector('#cdq-settings-tab-sizes')?.click();
    tab.remove();
    panel.remove();
  }
  function detach() {
    binding = null;
    unmount();
  }
  function attach({role, show} = {}) {
    const owner = account();
    if (!owner || !['terrain', 'bureau'].includes(role) || typeof show !== 'function') {
      detach();
      return false;
    }
    if (binding?.role !== role || binding.owner !== owner) {
      detach();
      binding = {role, owner, show};
    } else binding.show = show;
    mount();
    return true;
  }

  function mount() {
    const modal = settings();
    if (!visible(modal)) return;
    mountLogout(modal);
    const session = binding;
    if (!session) return;
    if (session.owner !== account()) return detach();
    const container = modal.querySelector('.cdq-settings-v2294');
    const tabs = container?.querySelector('.cdq-settings-tabs');
    const appearance = tabs?.querySelector('#cdq-settings-tab-appearance');
    if (!appearance || mounted?.tabs === tabs) return;
    unmount();

    const tab = document.createElement('button');
    const panel = document.createElement('div');
    tab.type = 'button';
    tab.id = 'cdq-settings-tab-equipe';
    tab.dataset.settingsTab = 'equipe';
    tab.textContent = session.role === 'bureau' ? 'Administration' : 'Équipe';
    tab.tabIndex = -1;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', 'false');
    panel.id = 'cdq-settings-panel-equipe';
    panel.className = 'cdq-settings-panel';
    panel.hidden = true;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    tab.setAttribute('aria-controls', panel.id);

    // Les onglets d’origine ne connaissent que les panneaux créés par Selector.
    function onTab(event) {
      const target = event.target.closest('button');
      if (!target) return;
      panel.hidden = target !== tab;
      if (panel.hidden) return;
      for (const button of tabs.children) {
        button.setAttribute('aria-selected', String(button === tab));
        button.tabIndex = button === tab ? 0 : -1;
      }
      for (const item of container.querySelectorAll('.cdq-settings-panel')) item.hidden = item !== panel;
      panel.scrollTop = 0;
    }
    tab.onkeydown = event => {
      const buttons = [...tabs.children];
      const index = buttons.indexOf(tab);
      const next = { ArrowLeft: buttons.at(index - 1), ArrowRight: buttons[(index + 1) % buttons.length],
        Home: buttons[0], End: buttons.at(-1) }[event.key];
      if (!next) return;
      event.preventDefault();
      next.click();
      next.focus();
    };
    function shortcut(title, description, label, route) {
      const section = document.createElement('section');
      section.className = 'cdq-settings-card-v2294';
      const heading = document.createElement('h3');
      heading.textContent = title;
      const text = document.createElement('p');
      text.textContent = description;
      const row = document.createElement('div');
      row.className = 'cdq-settings-row-v2294';
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.dataset.cdqTeamRoute = route;
      button.onclick = () => {
        if (binding !== session || !button.isConnected || panel.hidden || !visible(modal)) return;
        if (session.owner !== account()) return detach();
        // Passer par le vrai bouton rétablit aussi la navigation du Selector.
        modal.querySelector('#cdqSettingsCloseV2294')?.click();
        if (binding === session && session.owner === account() && !visible(modal)) session.show(route);
      };
      row.append(button);
      section.append(heading, text, row);
      panel.append(section);
    }
    if (session.role === 'bureau') {
      shortcut('Préférences de l’équipe', 'Modifier la consigne, le contact du bureau et le rappel hebdomadaire des heures.',
        'Modifier les préférences', 'teamSettings');
      shortcut('Journal des activités', 'Consulter les actions de l’équipe, leur auteur et leur date.', 'Voir le journal', 'audit');
      shortcut('Suggestions de l’équipe', 'Lire les idées reçues et répondre aux techniciens.', 'Voir les suggestions', 'feedback');
    } else {
      shortcut('Sauvegardes', 'Vérifier les envois en attente et les dernières sauvegardes.', 'Voir les sauvegardes', 'queue');
      shortcut('Mon historique', 'Consulter les actions enregistrées à mon nom.', 'Voir mon historique', 'audit');
      shortcut('Mes suggestions', 'Proposer une amélioration et consulter les réponses du bureau.', 'Voir mes suggestions', 'feedback');
    }
    appearance.after(tab);
    container.append(panel);
    tabs.addEventListener('click', onTab);
    mounted = {tab, panel, tabs, onTab};
  }

  window.addEventListener('cdq:settings-opened', mount);
  window.addEventListener('cdq:access-state-v2527', event => {
    if (binding && (event.detail !== 'ready' || binding.owner !== account())) detach();
  });
  window.cdqUnifiedSettings = Object.freeze({open, attach, detach});
})();

/* Ce raccourci délègue l'affichage et les opérations à Gestion des utilisateurs.
   Un rôle de planification n'est jamais utilisé pour accorder l'administration. */
;(() => {
  'use strict';
  if (window.cdqTerrainAccounts) return;
  const settings = () => document.getElementById('cdqSettingsModalV2294');
  const visible = node => !!node?.isConnected && !node.hidden && getComputedStyle(node).display !== 'none';
  function available() {
    try {
      return window.cdqDriveEntryV2632?.isSessionAdmin?.() === true &&
        !window.cdqOfflineProvisionalV3025 && typeof window.ouvrirGestionUtilisateurs === 'function';
    } catch { return false; }
  }
  function open() {
    if (!available() || document.documentElement.classList.contains('cdq-workspace-reader-open') ||
        document.getElementById('cdqPersonalEditor')?.open) return false;
    const users = document.getElementById('adminModalOverlay');
    if (!users || visible(users)) return !!users;
    const modal = settings();
    if (visible(modal)) {
      // Le clic natif ferme Réglages avant d'ouvrir le dialogue administratif.
      window.cdqDriveEntryV2632.refreshAdminSettings?.();
      const original = modal.querySelector('#cdqAdminSettingsButton');
      if (original) {
        if (original.disabled || !available()) return false;
        modal.querySelector('#cdq-settings-tab-advanced')?.click();
        if (original.isConnected && available()) original.click();
        return visible(users);
      }
      modal.querySelector('#cdqSettingsCloseV2294')?.click();
      if (visible(modal)) return false;
    }
    if (!available()) return false;
    window.ouvrirGestionUtilisateurs();
    return visible(users);
  }

  // Seules les fiches fournies par le répertoire CDQ peuvent être ciblées.
  // La liste de l'équipe sert à lire les droits, jamais à créer des fiches.
  const modes = {terrain: ['Terrain', ['terrain']], bureau: ['Bureau', ['bureau']],
    both: ['Les deux', ['bureau', 'terrain']]};
  const emailKey = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
  const epoch = () => typeof cdqDriveAccessEpochV2745 === 'number' ? cdqDriveAccessEpochV2745 : null;
  const owner = () => typeof utilisateurCourantEmail === 'string' ? utilisateurCourantEmail :
    window.cdqPersonalAppearance?.account?.();
  function modeOf(users, email) {
    const matches = users.filter(u => emailKey(u?.email) === emailKey(email));
    if (!matches.length) return '';
    const value = matches[0].modes;
    if (matches.length !== 1 || !Array.isArray(value)) throw Error();
    if (!value.length) return '';
    const key = Object.keys(modes).find(k => modes[k][1].length === value.length &&
      modes[k][1].every(item => value.includes(item)));
    if (!key) throw Error();
    return key;
  }
  function addModes(modal, list, row) {
    const body = row.querySelector('.cdq-user-edit');
    const email = row.dataset.email?.trim();
    if (!email || !body || body.querySelector('[data-cdq-user-modes]')) return;
    const display = row.querySelector('.cdq-user-identity strong')?.textContent.trim();
    const name = display && emailKey(display) !== emailKey(email) ? display : undefined;
    const account = owner(), generation = epoch();
    if (!account) return;
    const box = document.createElement('section');
    box.dataset.cdqUserModes = '';
    box.style.cssText = 'grid-column:1/-1;display:grid;min-width:0;gap:8px';
    box.innerHTML = '<strong>Modes de l’équipe</strong>' +
      '<div class="cdq-user-actions"><button type="button">Voir les modes</button>' +
      '<button type="button">Modifier les modes</button></div>' +
      '<span role="status" hidden></span>' +
      '<div class="cdq-user-actions" hidden><select aria-label="Modes de l’équipe"></select>' +
      '<button type="button" disabled>Enregistrer les modes</button><button type="button">Annuler</button></div>';
    const [actions, editor] = box.querySelectorAll('.cdq-user-actions');
    const [read, edit, save, cancel] = box.querySelectorAll('button');
    const status = box.querySelector('[role=status]'), choice = box.querySelector('select');
    choice.add(new Option('Choisir un mode…', ''));
    choice.options[0].disabled = true;
    for (const [key, [label]] of Object.entries(modes)) choice.add(new Option(label,key));
    const current = () => available() && account === owner() && generation === epoch() &&
      visible(modal) && list.contains(row) && row.contains(box) && row.dataset.email?.trim() === email;
    const active = () => current() && row.open && !row.hidden && !list.closest('[hidden]');
    let busy = false, revision, previous;
    function message(text) { status.hidden = false; status.textContent = text; }
    function reset() {
      busy = false;
      actions.hidden = read.disabled = edit.disabled = false;
      editor.hidden = save.disabled = true;
      choice.disabled = cancel.disabled = false;
      choice.value = '';
      revision = undefined;
    }
    async function load(change) {
      if (!active() || busy || !editor.hidden) return;
      busy = read.disabled = edit.disabled = true;
      message('Lecture des accès…');
      try {
        const result = await window.cdqTerrainHost.listAccess();
        if (!current()) return;
        if (result?.ok !== true || !Array.isArray(result.users) || typeof result.revision !== 'string') throw Error();
        previous = modeOf(result.users, email);
        reset();
        message(previous ? 'Accès actuel — ' + modes[previous][0] : 'Aucun mode attribué.');
        if (!change || !active()) return;
        revision = result.revision;
        actions.hidden = true;
        editor.hidden = false;
        choice.focus();
      } catch {
        if (!current()) return;
        reset();
        message('Impossible de lire les accès. Réessayez.');
      }
    }
    read.onclick = () => load(false);
    edit.onclick = () => load(true);
    choice.onchange = () => { save.disabled = busy || !choice.value || choice.value === previous; };
    cancel.onclick = () => { if (!busy) { reset(); edit.focus(); } };
    save.onclick = async () => {
      const key = choice.value;
      if (!active() || busy || editor.hidden || revision === undefined || !Object.hasOwn(modes,key) ||
          key === previous || save.disabled) return;
      busy = save.disabled = cancel.disabled = choice.disabled = true;
      message('Enregistrement…');
      try {
        const result = await window.cdqTerrainHost.setAccess(email, [...modes[key][1]], revision, name);
        if (!current()) return;
        if (result?.ok !== true) throw Error();
        message('Accès enregistré — ' + modes[key][0]);
      } catch {
        if (!current()) return;
        message('Modification non confirmée. Vérifiez les modes avant de réessayer.');
      }
      reset();
      if (active()) edit.focus();
    };
    body.append(box);
  }
  let directory;
  function clearModes() {
    directory?.querySelectorAll('[data-cdq-user-modes]').forEach(node => node.remove());
  }
  function updateModes() {
    const modal = document.getElementById('adminModalOverlay');
    const list = modal?.querySelector('#adminUserList');
    if (list !== directory) {
      modeObserver.disconnect();
      clearModes();
      directory = list;
      if (!list) return;
      modeObserver.observe(modal, {attributes:true, attributeFilter:['style','hidden']});
      modeObserver.observe(list, {childList:true});
    }
    if (!list || !available() || !visible(modal)) { clearModes(); return; }
    for (const row of list.querySelectorAll('details.cdq-user-card[data-email]')) addModes(modal, list, row);
  }
  const modeObserver = new MutationObserver(updateModes);

  let extra, card, observed;
  // Un administrateur CDQ sans accès à l'équipe doit pouvoir gérer les comptes.
  // Si l'équipe arrive plus tard, lui rendre l'onglet sans perdre la sélection.
  function removeExtra(replacement) {
    if (!extra) return;
    const {tabs, tab, panel, select} = extra;
    const selected = tab.isConnected && !panel.hidden;
    const focused = tab.contains(document.activeElement) || panel.contains(document.activeElement);
    extra = null;
    tabs.removeEventListener('click', select);
    tab.remove();
    panel.remove();
    if (selected) {
      const next = replacement || tabs.querySelector('#cdq-settings-tab-sizes');
      next?.click();
      if (focused) next?.focus();
    }
  }
  function createExtra(container, tabs, appearance) {
    const tab = document.createElement('button');
    const panel = document.createElement('div');
    tab.id = 'cdq-settings-tab-equipe';
    tab.type = 'button';
    tab.dataset.settingsTab = 'equipe';
    tab.dataset.cdqAccountsOnly = '';
    tab.setAttribute('role','tab');
    tab.tabIndex = -1;
    tab.textContent = 'Équipe';
    tab.setAttribute('aria-selected','false');
    panel.id = 'cdq-settings-panel-equipe';
    panel.dataset.cdqAccountsOnly = '';
    panel.className = 'cdq-settings-panel';
    panel.setAttribute('role','tabpanel');
    panel.hidden = true;
    panel.setAttribute('aria-labelledby', tab.id);
    tab.setAttribute('aria-controls', panel.id);
    function select(event) {
      const button = event.target.closest('button');
      if (!button) return;
      panel.hidden = button !== tab || !available();
      if (panel.hidden) return;
      for (const el of tabs.children) {
        el.setAttribute('aria-selected', String(el === tab));
        el.tabIndex = el === tab ? 0 : -1;
      }
      for (const item of container.querySelectorAll('.cdq-settings-panel')) item.hidden = item !== panel;
      panel.scrollTop = 0;
    }
    tab.onkeydown = e => {
      const nodes = [...tabs.children], index = nodes.indexOf(tab);
      const next = {ArrowLeft: nodes.at(index-1), ArrowRight: nodes[(index+1)%nodes.length],
        Home: nodes[0], End: nodes.at(-1)}[e.key];
      if (next) { e.preventDefault(); next.click(); next.focus(); }
    };
    appearance.after(tab);
    container.append(panel);
    tabs.addEventListener('click', select);
    extra = {tab, panel, tabs, select};
    return panel;
  }
  function cleanup() {
    clearModes();
    card?.remove();
    card = null;
    removeExtra();
  }
  function reconcile() {
    const modal = settings();
    if (!available()) { cleanup(); return; }
    if (!visible(modal)) return;
    const container = modal.querySelector('.cdq-settings-v2294');
    const tabs = container?.querySelector('.cdq-settings-tabs');
    const appearance = tabs?.querySelector('#cdq-settings-tab-appearance');
    if (!appearance) return;
    const teamTab = tabs.querySelector('#cdq-settings-tab-equipe:not([data-cdq-accounts-only])');
    const teamPanel = container.querySelector('#cdq-settings-panel-equipe:not([data-cdq-accounts-only])');
    if (extra && (extra.tabs !== tabs || !extra.tab.isConnected || !extra.panel.isConnected || teamPanel)) {
      removeExtra(teamTab);
    }
    if (teamTab && !teamPanel) return;
    const panel = teamPanel || extra?.panel || createExtra(container, tabs, appearance);
    if (card?.parentNode === panel) return;
    card?.remove();
    const section = document.createElement('section');
    section.className = 'cdq-settings-card-v2294';
    section.dataset.cdqManageUsers = '';
    section.innerHTML = '<h3>Accès à l’application</h3>' +
      '<p>Autoriser une adresse courriel et obtenir un code d’activation à six chiffres.</p>' +
      '<div class="cdq-settings-row-v2294"><button type="button">Gérer les utilisateurs</button></div>';
    section.querySelector('button').onclick = () => {
      if (card !== section || !section.isConnected || !visible(modal) || panel.hidden) return;
      if (!available()) { cleanup(); return; }
      open();
    };
    card = section;
    panel.prepend(card);
  }
  // L'observation reste locale aux réglages. Selector reconstruit ses onglets
  // à chaque ouverture et la session de l'équipe peut se terminer séparément.
  const observer = new MutationObserver(reconcile);
  function watch() {
    updateModes();
    const modal = settings();
    if (observed !== modal) {
      observer.disconnect();
      observed = modal;
      if (modal) observer.observe(modal, {childList:true, subtree:true});
    }
    reconcile();
  }
  window.cdqTerrainAccounts = Object.freeze({available,open});
  window.addEventListener('cdq:settings-opened', watch);
  window.addEventListener('cdq:access-state-v2527', e => {
    if (e.detail !== 'ready') cleanup();
    else watch();
  });
  for (const event of ['cdq:drive-ready-v2632','cdq:drive-settled-v2927','cdq:drive-cleared-v2632']) {
    window.addEventListener(event, watch);
  }
  watch();
})();
