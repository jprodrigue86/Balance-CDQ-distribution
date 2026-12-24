// La réponse appartient à cette ouverture seulement. Aucun accès au rapport ni au stockage.
const styles = `
  :host { all:initial }
  * { box-sizing:border-box }
  dialog {
    --fond:#0b1626; --texte:#f5f9ff; --second:#bdcfe3; --accent:#78c9ff;
    --trait:#335375; --choix:#102e50; --bord:#418fd9; --survol:#194573;
    color-scheme:dark; position:fixed; inset:0; margin:auto; padding:0;
    width:min(470px,calc(100vw - 28px)); max-width:none;
    max-height:calc(100vh - 28px);
    max-height:calc(100dvh - 28px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    overflow:auto; overscroll-behavior:contain; overflow-wrap:anywhere;
    background:var(--fond); color:var(--texte); border:1px solid var(--trait);
    border-radius:18px; box-shadow:0 18px 70px #0006;
    font:16px/1.45 "Segoe UI",Arial,sans-serif;
  }
  :host([clair]) dialog {
    color-scheme:light; --fond:#fff; --texte:#102641; --second:#405976; --accent:#045da9;
    --trait:#c8d8ea; --choix:#eff7ff; --bord:#2775bd; --survol:#d9edff;
  }
  dialog::backdrop { background:rgba(3,10,22,.69) }
  /* Le masque d'attente reste sous la modale, sans changer l'état du lecteur. */
  :host([enregistrement]) dialog::backdrop { background:#060e1b }
  :host([enregistrement][clair]) dialog::backdrop { background:#e4edf6 }
  .entete { display:flex; align-items:center; gap:10px; padding:9px 12px 9px 22px;
    font-weight:600; font-size:15px; color:var(--accent); border-bottom:1px solid var(--trait) }
  svg { display:block; width:24px; height:24px; fill:none; stroke:currentColor;
    stroke-width:1.8; stroke-linejoin:round; stroke-linecap:round; flex:none }
  .corps { padding:24px 24px 12px }
  h2 { font-size:clamp(21px,5.9vw,24px); line-height:1.23; text-wrap:balance; margin:0; outline:none }
  p { margin:10px 0 22px; color:var(--second); text-wrap:pretty }
  .choix { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px }
  button { display:flex; align-items:center; justify-content:center; min-height:46px;
    padding:8px; border:1px solid transparent; border-radius:10px; background:transparent;
    font:inherit; font-weight:600; cursor:pointer; color:var(--accent); touch-action:manipulation }
  .choix button { min-height:52px; font-size:18px; color:var(--texte);
    border-color:var(--bord); background:var(--choix) }
  .fermer { margin-left:auto; min-width:46px; color:var(--second) }
  .retour { margin:10px auto 0; gap:8px; font-size:15px }
  .retour svg { width:19px; height:19px }
  @media (hover:hover) { button:hover,.choix button:hover { background:var(--survol) } }
  button:active,.choix button:active { background:var(--survol) }
  button:focus-visible { outline:3px solid var(--accent); outline-offset:2px }
  @media (max-width:430px) { h2 { max-width:17ch; text-wrap:wrap } p { text-wrap:balance } }
  @media (max-width:370px), (max-height:370px) {
    .entete { padding:4px 8px 4px 16px }
    .corps { padding:15px 16px 8px }
    p { margin:6px 0 15px }
    .retour { margin-top:6px }
  }
`;

export async function demanderBris3013({document, signal}) {
  // Une deuxième tentative ne peut pas réutiliser une réponse en cours.
  if (signal?.aborted || !document?.body || document.querySelector('[data-cdq-bris-question-3013]')) return 'retour';
  const fenetre = document.defaultView;
  const avant = document.activeElement;
  const hote = document.createElement('div');
  hote.setAttribute('data-cdq-bris-question-3013', '');
  const {readerTheme, cdqPalette} = document.documentElement.dataset;
  hote.toggleAttribute('clair', (readerTheme || cdqPalette) === 'light');
  hote.toggleAttribute('enregistrement', document.getElementById('savingMask')?.hidden === false);
  const racine = hote.attachShadow({mode:'open'});
  // Le HTML est fixe et isolé des styles et du remplacement d'icônes du lecteur.
  racine.innerHTML = `<style>${styles}</style>
    <dialog lang="fr-CA" aria-labelledby="question" aria-describedby="precision" aria-modal="true">
      <div class="entete">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h10l4 4v5M14 3v5h5M5 3v18h6M8 9h2m-2 4h4"/>
          <circle cx="17" cy="16" r="3.5"/><path d="m15 19-1 3 3-1 3 1-1-3"/></svg>
        Rapport d’intervention
        <button type="button" class="fermer" aria-label="Fermer" value="retour">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg>
        </button>
      </div>
      <div class="corps">
        <h2 id="question" tabindex="-1" autofocus>Est-ce qu’un sceau a été brisé ?</h2>
        <p id="precision">Répondez uniquement pour l’intervention en cours.</p>
        <div class="choix">
          <button type="button" value="oui">Oui</button>
          <button type="button" value="non">Non</button>
        </div>
        <button type="button" class="retour" value="retour">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg>
          Retour au rapport
        </button>
      </div>
    </dialog>`;
  const dialogue = racine.querySelector('dialog');
  if (typeof dialogue.showModal !== 'function') return 'retour';
  return new Promise(resolve => {
    let fini = false;
    const retour = () => terminer('retour');
    function terminer(reponse) {
      if (fini) return;
      fini = true;
      signal?.removeEventListener('abort', retour);
      fenetre?.removeEventListener('pagehide', retour);
      if (dialogue.open) dialogue.close();
      hote.remove();
      if (avant?.isConnected && !avant.disabled && !avant.closest('[inert]') && document.activeElement !== avant) {
        avant.focus?.({preventScroll:true});
      }
      resolve(reponse);
    }
    const boutons = [...dialogue.querySelectorAll('button')];
    for (const b of boutons) {
      const choix = b.value;
      b.addEventListener('click', () => terminer(choix));
    }
    dialogue.addEventListener('cancel', e => { e.preventDefault(); retour(); });
    dialogue.addEventListener('close', retour);
    dialogue.addEventListener('keydown', e => {
      // Empêche le lecteur sous-jacent de fermer ou d’enregistrer le rapport.
      e.stopPropagation();
      if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); retour(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') e.preventDefault();
      if (e.key === 'Enter' && (!boutons.includes(e.target) || e.repeat)) e.preventDefault();
      if (e.key === 'Tab') {
        const premier = boutons[0], dernier = boutons[boutons.length - 1];
        if (e.shiftKey && e.target === premier) { e.preventDefault(); dernier.focus(); }
        else if (!e.shiftKey && e.target === dernier) { e.preventDefault(); premier.focus(); }
      }
    });
    signal?.addEventListener('abort', retour, {once:true});
    fenetre?.addEventListener('pagehide', retour, {once:true});
    document.body.append(hote);
    try { dialogue.showModal(); } catch { retour(); }
  });
}
