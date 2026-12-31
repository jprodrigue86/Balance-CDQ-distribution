/* Les deux Selector reconstruisent leurs onglets à chaque ouverture. */
;(() => {
  'use strict';
  if (window.cdqUnifiedSettings) return;
  const account = () => window.cdqPersonalAppearance?.account?.();
  const settings = () => document.getElementById('cdqSettingsModalV2294');
  const visible = modal => !!modal && !modal.hidden && getComputedStyle(modal).display !== 'none';
  let binding, mounted;
  const accessEpoch = () => typeof cdqDriveAccessEpochV2745 === 'number' ? cdqDriveAccessEpochV2745 : null;

  // Le compteur est une projection. Une ligne locale du compte reste à protéger
  // même si le dossier n’est plus sélectionné ou si le compteur est déjà revenu à zéro.
  function listWaits(owner) {
    return (window.cdqBalanceListV2638?.listTasks?.() || []).filter(row => row.owner === owner);
  }
  const selectedClient = () => typeof compagnieSelectionnee === 'undefined' ? '' : String(compagnieSelectionnee || '');
  const allClients = () => typeof window.cdqPendingTasksV20261112?.openHistory === 'function';

  // Vérifier les deux espaces, même si la saisie en cours n’est plus visible.
  function logoutBlock(owner, epoch, reading, scope) {
    scope.hideTasks = false;
    const changed = 'Le compte a changé. Rouvrez les réglages.';
    try {
      if (!owner || owner !== account() || epoch !== accessEpoch() || cdqAccessState !== 'ready') return changed;
      if (window.cdqTerrainHost?.sessionBusy?.()) {
        return 'Terminez votre saisie ou vérifiez la synchronisation dans Ma journée avant de vous déconnecter.';
      }
      const invoice = document.getElementById('cdqInvoicePageV2590');
      if (invoice?.querySelector('[data-inv-clear]:enabled, [data-inv-take]:disabled') ||
          [...(invoice?.querySelectorAll('#cdqInvoiceAmountV2590,#cdqInvoiceDateV2590,#cdqInvoiceMerchantV2590') || [])]
            .some(input => input.value.trim())) {
        return 'Une facture est en cours de saisie. Retournez dans Factures pour la terminer.';
      }
      const jobs = window.cdqDriveBackgroundV2746.status();
      if (jobs.authorized && jobs.owner !== owner) return changed;
      if (document.documentElement.classList.contains('cdq-workspace-reader-open')) {
        return 'Un rapport est ouvert. Enregistrez-le ou quittez le lecteur avant de vous déconnecter.';
      }
      if (window.cdqFieldWorkV2729?.state?.()?.active) {
        return 'Un travail est actif dans Étalonnage. Revenez au dossier ouvert pour le terminer.';
      }
      const invoices = window.cdqInvoiceTasks3011?.().length || 0;
      const sends = window.cdqPendingSendRows2967?.().length || 0;
      const pending = [];
      if (jobs.nativeError === 'local_read' && reading) {
        reading();
        return 'Vérification des copies locales sur cet appareil…';
      }
      if (jobs.nativeError) {
        const reason = {
          authorization:'La connexion à Drive doit être vérifiée.',
          conflict:'Le PDF a changé dans Drive. Vérifiez les deux versions.',
          denied:'Drive a refusé la sauvegarde. Vérifiez les droits du compte.',
          network:'Le réseau est indisponible. Reconnectez cet appareil.',
          interrupted:'Un transfert a été interrompu. Vérifiez la reprise.',
          local_read:'Impossible de vérifier la file locale de cet appareil. Réessayez la vérification.',
          legacy_review:'Une ancienne copie locale est à vérifier avant la sortie.'
        }[jobs.nativeError];
        pending.push(reason || 'Erreur de transfert sur cet appareil.');
      }
      if (jobs.running || jobs.activeCount || jobs.nativeActiveCount || (!jobs.pendingCount && window.cdqDriveWritesPendingV2746())) {
        pending.push('Enregistrement ou transfert en cours dans CDQ Drive.');
      }
      const lists = listWaits(owner);
      const count = jobs.pendingCount ? window.cdqDriveBackgroundV2746.pendingFor?.('balance-list') || 0 : 0;
      const onlyLists = !pending.length && !jobs.nativeQueuedCount && !sends && !invoices && jobs.pendingCount === count;
      if (jobs.pendingCount) {
        const scopes = [['report-engine','Rapports d’étalonnage'],['copies','Copies PDF'],['outbox','Sauvegardes'],['balance-list','Listes de balances'],
          ['deletion','Suppressions'],['server-sends','Envois au serveur'],['send-requests-2967','Demandes d’envoi'],
          ['send-notification-receipts','Avis de transfert à confirmer sur cet appareil']];
        const breakdown = scopes.map(([key,label]) => [label,window.cdqDriveBackgroundV2746.pendingFor?.(key)])
          .filter(([,count]) => count > 0).map(([label,count]) => label+' · '+count);
        pending.push((breakdown.length ? breakdown.join(', ') : 'Opérations Drive en attente · ' + jobs.pendingCount)+'.');
      }
      if (lists.length) {
        // Sur PC le panneau est limité au dossier courant. Donner le nom du
        // bon client sans basculer de dossier ni ouvrir un panneau vide.
        const active = selectedClient();
        const row = lists.find(item => String(item.clientId) === active) || lists[0];
        const known = row.clientId && typeof toutesLesCompagnies !== 'undefined' && Array.isArray(toutesLesCompagnies)
          ? toutesLesCompagnies.find(item => String(item?.id) === String(row.clientId)) : null;
        const name = row.clientName || known?.nom || known?.name;
        pending.push((name ? 'Liste à vérifier chez ' + name : 'Liste de balances à vérifier') + '. ' + (row.phaseLabel || row.phase || ''));
        if (!allClients() && row.clientId && String(row.clientId) !== active) {
          scope.hideTasks = onlyLists;
          pending.push('Dans Étalonnage, choisissez le client concerné puis ouvrez Tâches en cours.');
        }
      } else if (count) {
        scope.hideTasks = onlyLists;
        pending.push('Le compteur indique une attente sans tâche de liste visible. Utilisez « Revérifier » pour relire les reçus locaux.');
      }
      if (jobs.nativeQueuedCount) pending.push('En attente sur cet appareil · ' + jobs.nativeQueuedCount + '.');
      if (sends) pending.push('Envois en attente · ' + sends + '.');
      if (invoices) pending.push('Factures en attente · ' + invoices + '.');
      if (pending.length) return pending.join(' ') + ' La session reste ouverte pour protéger vos données.';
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
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'Revérifier';
    const tasks = document.createElement('button');
    tasks.type = 'button';
    tasks.textContent = 'Voir les tâches en cours';
    const sameSession = () => !!owner && owner === account() && epoch === accessEpoch() && cdqAccessState === 'ready';
    const scope = {};
    const warningForSession = reading => logoutBlock(owner, epoch, reading, scope);
    const canShowTasks = () => !scope.hideTasks && sameSession() && typeof window.cdqPendingTasksV20261112?.open === 'function' &&
      (!!selectedClient() || allClients());
    function help(warning) {
      retry.hidden = !warning;
      tasks.hidden = !warning || !canShowTasks() || !warning.includes('La session reste ouverte');
      if (!scope.hideTasks && warning && tasks.hidden && warning.includes('La session reste ouverte')) {
        return warning + ' Dans Étalonnage, choisissez le client puis ouvrez Tâches en cours.';
      }
      return warning;
    }
    confirm.parentNode.append(tasks,retry);
    // Une vérification ne déconnecte jamais et ne relance aucun transfert.
    async function reviewLists() {
      if (!sameSession()) return false;
      const lists = window.cdqBalanceListV2638;
      const drive = window.cdqDriveBackgroundV2746;
      let timer;
      try {
        const checks = [];
        if (drive?.pendingFor?.('copies') || drive?.pendingFor?.('outbox')) {
          checks.push(window.cdqOffline24?.reviewPending3095?.(owner,epoch));
        }
        if (drive?.pendingFor?.('balance-list') || listWaits(owner).length) {
          checks.push(lists?.recheckBackground3088?.());
        }
        if (!checks.length) return true;
        return await Promise.race([Promise.all(checks).then(results => results.every(ok => ok === true)),
          new Promise(done => { timer = setTimeout(() => done(false), 4500); })]) === true;
      } catch { return false; } finally { clearTimeout(timer); }
    }
    const incomplete = 'Vérification incomplète. La session reste ouverte. Réessayez dans un instant.';
    let readingTimer, generation = 0;
    function resetCheck() {
      clearTimeout(readingTimer);
      generation++;
    }
    retry.onclick = async () => {
      if (retry.disabled) return;
      resetCheck();
      if (!sameSession()) { check(); return; }
      const attempt = generation;
      retry.disabled = true;
      tasks.hidden = confirm.disabled = true;
      message.textContent = 'Vérification des reçus enregistrés sur cet appareil…';
      const verified = await reviewLists();
      if (attempt !== generation) return;
      retry.disabled = false;
      if (!source?.isConnected || confirmation.hidden || !visible(modal) || files.hidden) return;
      if (!sameSession()) { check(); return; }
      if (!verified) {
        confirm.hidden = confirm.disabled = true;
        const reason = warningForSession();
        message.textContent = reason ? 'Vérification incomplète. ' + help(reason) : incomplete;
        return;
      }
      if (check()) confirm.focus();
    };
    tasks.onclick = () => {
      if (retry.disabled || check() || tasks.hidden || !canShowTasks()) return;
      window.cdqPendingTasksV20261112.open();
    };
    function check(remaining = 8) {
      // Le pont Android relit l’ancienne file en arrière-plan après 5 s de repos.
      // Attendre uniquement sa réponse transitoire, jamais un envoi ou une erreur de droits.
      clearTimeout(readingTimer);
      const attempt = generation;
      let reading = false;
      const warning = warningForSession(remaining ? () => { reading = true; } : null);
      if (reading) {
        retry.hidden = tasks.hidden = true;
        confirm.hidden = confirm.disabled = true;
        message.textContent = warning;
        readingTimer = setTimeout(() => {
          if (generation !== attempt || confirmation.hidden || !source?.isConnected ||
              !visible(modal) || files.hidden) return;
          check(remaining - 1);
        },120);
        return false;
      }
      message.textContent = help(warning) || 'Fermer la session CDQ sur cet appareil ? Les brouillons enregistrés resteront sur cet appareil.';
      confirm.hidden = confirm.disabled = !!warning;
      return !warning;
    }
    function ask(event) {
      source = event.currentTarget;
      if (!source.isConnected || logout.disabled || !visible(modal) || files.hidden) return;
      resetCheck();
      retry.disabled = false;
      check();
      actions.hidden = true;
      confirmation.hidden = false;
      cancel.focus();
    }
    cancel.onclick = () => {
      resetCheck();
      confirmation.hidden = true;
      actions.hidden = false;
      source?.focus();
    };
    confirm.onclick = () => {
      if (!confirm.isConnected || confirm.disabled || confirmation.hidden ||
          logout.disabled || files.hidden || !visible(modal) || !check()) return;
      logout.disabled = confirm.disabled = cancel.disabled = true;
      const recover = () => {
        if (!confirm.isConnected || !sameSession() || !visible(modal)) return;
        logout.disabled = cancel.disabled = false;
        if (check()) message.textContent = 'La session est toujours ouverte. Réessayez la déconnexion.';
      };
      try {
        const leaving = window.cdqAccountV2647.logout();
        Promise.resolve(leaving).then(() => setTimeout(recover, 2500), recover);
      } catch { recover(); }
    };
    const old = logout.parentElement;
    const change = modal.querySelector('#cdqChangeAccount3013');
    if (change) {
      // Le PC garde son dialogue natif et ses outils de transfert et de récupération.
      change.addEventListener('click', () => {
        const box = document.getElementById('cdqSwitch3013');
        if (!box?.open || !box.cdqSessionReview3088) return;
        const controls = {
          warning: () => help(warningForSession()),
          reviewLists, incomplete,
          canShowTasks,
          showTasks: () => {
            if (logout.disabled || !warningForSession().includes('La session reste ouverte') || !canShowTasks()) {
              box.cdqSessionReview3088(controls);
              return;
            }
            window.cdqPendingTasksV20261112.open();
            // Le panneau PC est dans la page. Un dialogue modal au-dessus
            // intercepterait ses clics. Ne fermer que si le panneau a été créé.
            const panel = document.getElementById('cdqSendPendingOverlayV20261112');
            if (panel) {
              box.close();
              panel.querySelector('button')?.focus();
            }
          }
        };
        box.cdqSessionReview3088(controls);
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
    tab.textContent = session.role === 'bureau' || window.cdqTerrainAccounts?.available() ? 'Administration' : 'Outils';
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
      // Un responsable de répartition sans compte administrateur conserve
      // ses fiches de planning, sans ouvrir le répertoire des accès.
      if (!window.cdqTerrainAccounts?.available()) {
        shortcut('Ressources de répartition', 'Consulter les affectations et gérer les véhicules.',
          'Ouvrir les ressources', 'team');
      }
      shortcut('Préférences de l’équipe', 'Modifier la consigne, le contact du bureau et le rappel hebdomadaire des heures.',
        'Modifier les préférences', 'teamSettings');
      shortcut('Journal des activités', 'Consulter les actions de l’équipe, leur auteur et leur date.', 'Voir le journal', 'audit');
      shortcut('Suggestions de l’équipe', 'Lire les idées reçues et répondre aux techniciens.', 'Voir les suggestions', 'feedback');
    } else {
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
    both: ['Terrain et Bureau', ['bureau', 'terrain']]};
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
  function officeReady() {
    return available() && window.cdqTerrainHost?.modeState?.()?.role === 'bureau';
  }
  function resources(modal, actor) {
    if (!officeReady() || !visible(modal)) return;
    const account = owner(), generation = epoch();
    modal.querySelector('.cdq-admin-close')?.click();
    if (visible(modal) || !officeReady() || owner() !== account || generation !== epoch()) return;
    window.cdqTerrainHost.openResources(actor);
  }
  function rosterShortcut(modal) {
    const area = modal.querySelector('[data-admin-panel="users"]');
    if (!area) return;
    let bar = area.querySelector('[data-cdq-resources]');
    const state = window.cdqTerrainHost?.modeState?.();
    const desk = officeReady();
    if (!desk && !state?.modes?.includes('bureau')) { bar?.remove(); return; }
    if (!bar) {
      bar = document.createElement('div');
      bar.dataset.cdqResources = '';
      bar.className = 'cdq-user-actions';
      bar.style.marginBottom = '14px';
      bar.innerHTML = '<button type="button">Véhicules et affectations</button><small>Passez en mode Bureau pour gérer les véhicules et les affectations.</small>';
      bar.querySelector('button').onclick = () => {
        if (bar.isConnected && !area.hidden) resources(modal);
      };
      area.prepend(bar);
    }
    bar.querySelector('button').hidden = !desk;
    bar.querySelector('small').hidden = desk;
  }
  function profileActor(users, email) {
    const record = users.find(u => emailKey(u?.email) === emailKey(email));
    // Pour un compte double, privilégier sa fiche Terrain sans inventer
    // un lien si le serveur ne renvoie pas cet identifiant.
    const role = record?.modes?.includes('terrain') ? 'terrain' : 'bureau';
    const id = record?.acteurs?.[role];
    if (!record?.modes?.includes(role) || typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id)) return;
    if (users.filter(u => u?.acteurs?.terrain === id || u?.acteurs?.bureau === id).length !== 1 ||
        record.acteurs.bureau === record.acteurs.terrain) return;
    return {id,role};
  }
  function addModes(modal, list, row) {
    const body = row.querySelector('.cdq-user-edit');
    const email = row.dataset.email?.trim();
    if (!email || !body || body.querySelector('[data-cdq-user-modes]')) return;
    const display = row.querySelector('.cdq-user-identity strong')?.textContent.trim();
    const name = display && emailKey(display) !== emailKey(email) ? display : undefined;
    const account = owner(), generation = epoch();
    if (!account) return;
    const self = emailKey(account) === emailKey(email);
    const readOnly = () => body.querySelector('select.admin-role')?.value === 'lecture';
    const box = document.createElement('section');
    box.dataset.cdqUserModes = '';
    box.style.cssText = 'grid-column:1/-1;display:grid;min-width:0;gap:8px';
    box.innerHTML = '<strong>Accès à CDQ One</strong>' +
      '<div class="cdq-user-actions"><button type="button">Actualiser les accès</button>' +
      '<button type="button">Modifier l’accès</button></div>' +
      '<span role="status" hidden></span>' +
      '<div class="cdq-user-actions" hidden><select aria-label="Mode autorisé"></select>' +
      '<button type="button" disabled>Enregistrer l’accès</button><button type="button">Annuler</button></div>';
    const [actions, editor] = box.querySelectorAll('.cdq-user-actions');
    const [read, edit, save, cancel] = box.querySelectorAll('button');
    const status = box.querySelector('[role=status]'), choice = box.querySelector('select');
    const truck = document.createElement('button');
    truck.type = 'button';
    truck.textContent = 'Véhicule et inventaire';
    truck.hidden = true;
    actions.append(truck);
    edit.hidden = self || readOnly();
    if (self) {
      const hint = document.createElement('small');
      hint.textContent = 'Un autre administrateur peut modifier tes accès.';
      box.append(hint);
    }
    choice.add(new Option('Choisir un mode…', ''));
    choice.options[0].disabled = true;
    for (const [key, [label]] of Object.entries(modes)) choice.add(new Option(label,key));
    const current = () => available() && account === owner() && generation === epoch() &&
      visible(modal) && list.contains(row) && row.contains(box) && row.dataset.email?.trim() === email;
    const active = () => current() && row.open && !row.hidden && !list.closest('[hidden]');
    let busy = false, revision, previous, actor;
    truck.onclick = () => {
      if (!active() || busy || !actor || truck.hidden || readOnly() || !officeReady()) return;
      resources(modal, actor);
    };
    function message(text) { status.hidden = false; status.textContent = text; }
    function reset() {
      busy = false;
      actions.hidden = read.disabled = edit.disabled = false;
      edit.hidden = self || readOnly();
      editor.hidden = save.disabled = true;
      choice.disabled = cancel.disabled = false;
      choice.value = '';
      revision = undefined;
    }
    async function load(change) {
      if (!active() || busy || !editor.hidden || change && (self || readOnly())) return;
      truck.hidden = true;
      actor = undefined;
      if (readOnly()) { edit.hidden = true; message('Lecture seule. Aucun mode de travail à attribuer.'); return; }
      busy = read.disabled = edit.disabled = true;
      message('Lecture des accès…');
      try {
        const result = await window.cdqTerrainHost.listAccess();
        if (!current()) return;
        if (result?.ok !== true || !Array.isArray(result.users) || !result.revision || typeof result.revision !== 'string') throw Error();
        previous = modeOf(result.users, email);
        reset();
        actor = profileActor(result.users,email);
        truck.hidden = !(actor && officeReady() && !readOnly());
        message(previous ? 'Accès actuel — ' + modes[previous][0] : 'Aucun mode attribué.');
        if (!change || !active()) return;
        revision = result.revision;
        choice.value = previous;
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
      if (!active() || self || readOnly() || busy || editor.hidden || revision === undefined || !Object.hasOwn(modes,key) ||
          key === previous || save.disabled) return;
      busy = save.disabled = cancel.disabled = choice.disabled = true;
      message('Enregistrement…');
      try {
        const result = await window.cdqTerrainHost.setAccess(email, [...modes[key][1]], revision, name);
        if (!current()) return;
        if (result?.ok !== true) throw Error();
        actor = undefined;
        truck.hidden = true;
        reset();
        if (active()) await load(false);
        else message('Accès enregistré — ' + modes[key][0]);
        return;
      } catch (error) {
        if (!current()) return;
        actor = undefined;
        truck.hidden = true;
        message(error?.status === 409 ?
          'Accès non modifié. Actualisez les accès et vérifiez les visites à terminer dans Répartition.' :
          'Modification non confirmée. Vérifiez les modes avant de réessayer.');
      }
      reset();
      if (active()) edit.focus();
    };
    body.append(box);
    const onOpen = () => { if (row.open) load(false); };
    row.addEventListener('toggle',onOpen);
    box.removeModes = () => { row.removeEventListener('toggle',onOpen); box.remove(); };
    onOpen();
  }
  let directory;
  function clearModes() {
    directory?.querySelectorAll('[data-cdq-user-modes]').forEach(node => node.removeModes());
    document.querySelector('#adminModalOverlay [data-cdq-resources]')?.remove();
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
    rosterShortcut(modal);
    for (const row of list.querySelectorAll('details.cdq-user-card[data-email]')) addModes(modal, list, row);
  }
  const modeObserver = new MutationObserver(updateModes);

  let extra, card, observed, nativeCard;
  // Conserver le bouton natif et son contrôle d’autorisation, sans
  // afficher la même commande une deuxième fois dans Avancé.
  function nativeEntry(node) {
    if (node === nativeCard) return;
    if (nativeCard) nativeCard.hidden = false;
    nativeCard = node;
    if (node) node.hidden = true;
  }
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
    tab.textContent = 'Administration';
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
    nativeEntry(null);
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
    if (teamTab && teamTab.textContent !== 'Administration') teamTab.textContent = 'Administration';
    const original = modal.querySelector('#cdq-settings-panel-advanced #cdqAdminSettingsButton');
    const parent = original?.closest('section');
    nativeEntry(parent?.querySelectorAll('button').length === 1 ? parent : original);
    if (card?.parentNode === panel) return;
    card?.remove();
    const section = document.createElement('section');
    section.className = 'cdq-settings-card-v2294';
    section.dataset.cdqManageUsers = '';
    section.innerHTML = '<h3>Utilisateurs et véhicules</h3>' +
      '<p>Accès Terrain et Bureau, codes d’activation, véhicules et inventaire.</p>' +
      '<div class="cdq-settings-row-v2294"><button type="button">Gestion des utilisateurs</button></div>';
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
  window.addEventListener('cdq:mode-state', updateModes);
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
