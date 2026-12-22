// Entrée exclusive de l'assemblage d'équipe. Aucune session de démonstration
// et aucun mécanisme de réception d'identifiants par URL ou postMessage.
(() => {
  'use strict';
  const embedded = window !== top;
  function authorizedHost() {
    if (location.protocol !== 'https:' || !window.isSecureContext) return null;
    if (embedded) {
      const frame = window.frameElement;
      if (parent !== top || parent.location.origin !== location.origin || !frame ||
          frame !== parent.document.querySelector('#cdq-one-layer > iframe') ||
          frame.contentWindow !== window ||
          parent.document.documentElement.dataset.oneShell !==
            new URLSearchParams(location.search).get('host')) return null;
    }
    const host = (embedded ? parent : window).CDQOneQualification;
    return host?.stage === 'qualification' && host.team === true &&
      typeof host.authorize === 'function' ? host : null;
  }

  function unavailable() {
    const box = document.createElement('section');
    box.className = 'card stack';
    const heading = document.createElement('h2');
    heading.textContent = 'Session d’équipe requise';
    const detail = document.createElement('p');
    detail.textContent = 'Reconnecte-toi dans Étalonnage avant de réessayer.';
    const retry = document.createElement('button');
    retry.className = 'btn primary';
    retry.textContent = 'Réessayer';
    retry.onclick = () => location.reload();
    box.append(heading,detail,retry);
    if (embedded) {
      const back = document.createElement('button');
      back.className = 'btn';
      back.textContent = 'Retour à Étalonnage';
      back.onclick = () => One.bridge('return');
      box.append(back);
    }
    document.querySelector('#content').replaceChildren(box);
    One.bridge('ready');
  }

  // Le sélecteur conserve l'iframe pour les saisies non terminées. À la
  // réouverture, vérifier son compte avant de rendre son contenu visible.
  function guardReopen() {
    const frame = window.frameElement;
    const panel = frame.parentElement;
    const launcher = parent.document.querySelector('#cdq-one-launcher');
    const wait = panel.querySelector('section');
    const status = wait.querySelector('[role=status]');
    let turn = 0;
    async function check() {
      if (!One.db() || panel.open || frame.contentWindow !== window) return;
      const ticket = ++turn;
      frame.style.visibility = 'hidden';
      wait.hidden = false;
      status.textContent = 'Vérification du compte…';
      try {
        const session = await One.sync.teamScope();
        const scope = One.remote().scope;
        // A synchronous provider may resolve during the capture phase, before
        // the launcher's own handler has called showModal().
        if (ticket !== turn) return;
        if (session.actor !== scope.actor || session.space !== scope.space ||
            session.role !== scope.role) throw Error('Compte différent');
        frame.style.visibility = '';
        wait.hidden = true;
        frame.focus();
        One.team.wake();
      } catch {
        if (ticket === turn) status.textContent =
          'Reviens au compte initial dans Étalonnage ou rouvre l’application avec le nouveau compte.';
      }
    }
    launcher.addEventListener('click',check,true);
    window.addEventListener('pagehide',() => launcher.removeEventListener('click',check,true),{once:true});
  }

  try {
    if (!embedded || !authorizedHost()) return unavailable();
    if (embedded) {
      // Resolve the parent again on each request so logout and rotation apply.
      Object.defineProperty(window,'CDQOneQualification',{value:Object.freeze({
        stage:'qualification',team:true,separateFiles:true,
        async dispatch(path,options) {
          const host = authorizedHost();
          if (!host) throw Object.assign(Error('Session d’équipe interrompue.'),{status:401});
          return host.dispatch(path,options);
        },
        async authorize() {
          const host = authorizedHost();
          if (!host) throw Object.assign(Error('Session d’équipe interrompue.'),{status:401});
          return host.authorize();
        }
      })});
      guardReopen();
    }
    if (!window.One?.team?.active) return unavailable();
  } catch {
    return unavailable();
  }
  window.One.init();
})();
