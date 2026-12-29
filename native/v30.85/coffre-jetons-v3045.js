/* Lot 18 (30.45) — Coffre des jetons.
   Le jeton d'appareil (A-2) n'est plus stocké en clair dans localStorage :
   il est chiffré (AES-GCM) avec une clé non extractible conservée dans
   IndexedDB, puis enveloppé sous la clé « cdq_auth_device_token_v3 ».
   Migration automatique : un ancien jeton en clair (v2) est enveloppé,
   vérifié, puis la copie en clair est effacée.
   Mode dégradé (pas de WebCrypto/IndexedDB — contexte non sûr) : le jeton
   ne vit qu'en mémoire; rien n'est écrit en clair. La session courante
   fonctionne, la reconnexion automatique après redémarrage non. */
(() => {
  'use strict';
  if (window.cdqCoffreV3045) return;
  // La page et son sélecteur partagent le même coffre sur la même origine.
  // Une reprise dans une deuxième WebView garde sa propre instance.
  try {
    if (window.parent !== window && window.parent.location.origin === location.origin &&
        window.parent.cdqCoffreV3045) {
      window.cdqCoffreV3045 = window.parent.cdqCoffreV3045;
      return;
    }
  } catch (_) {}
  const CLE_V2 = 'cdq_auth_device_token_v2';
  const CLE_V3 = 'cdq_auth_device_token_v3';
  const BD = 'cdq-coffre-v3045', MAGASIN = 'cles', ID_CLE = 'appareil-v1';
  let valeur = null, pret = false, degrade = false, promesseCle = null;
  let generation = 0, dernierPaquet = null, indisponible = false, relecture = null;
  // Les événements de stockage de l'hôte parviennent au sélecteur. Une
  // migration locale ne doit pas suspendre la délégation du même compte.
  function changementInterne(e) {
    if (!dernierPaquet) return false;
    if (e.key === CLE_V3) return e.newValue === dernierPaquet;
    return e.key === CLE_V2 && e.newValue === null && lire(CLE_V3) === dernierPaquet;
  }
  const lire = k => localStorage.getItem(k);
  function retirer(k) {
    try { localStorage.removeItem(k); return lire(k) === null; }
    catch (_) { return false; }
  }
  // Journal local distinct des jetons. Seules les catégories ci-dessous
  // peuvent survivre à une fermeture ou entrer dans le diagnostic.
  const JOURNAL = 'cdq_diag_coffre_v1', MAX = 16;
  const operations = ['lecture','sauvegarde','effacement','retrait-v2','lecture-cle','creation-cle','verification-cle'];
  const resultats = ['debut','vide','ok','memoire','indisponible','interrompu','echec','delai'];
  const motifs = ['','migration','refus-appareil','deconnexion','autre'];
  const attente = [];
  let differe;
  function diagnostic() {
    let historique = [];
    try {
      const texte = lire(JOURNAL);
      const rows = texte && texte.length <= 4096 && JSON.parse(texte);
      if (Array.isArray(rows)) for (const row of rows.slice(-MAX)) {
        if (!row) continue;
        const {operation,resultat,motif,v2,v3} = row;
        if (operations.includes(operation) && resultats.includes(resultat) && motifs.includes(motif) &&
            [v2,v3].every(x => x === null || typeof x === 'boolean'))
          historique.push({operation,resultat,motif,v2,v3});
      }
    } catch (_) {}
    return historique.concat(attente).slice(-MAX).map(row => ({...row}));
  }
  function enregistrerDiagnostic() {
    clearTimeout(differe);differe = null;
    if (!attente.length) return;
    try {
      // Relire avant de compléter le journal partagé avec les autres onglets.
      localStorage.setItem(JOURNAL, JSON.stringify(diagnostic()));
      attente.length = 0;
    } catch (_) {} // Le diagnostic ne doit jamais empêcher l'ouverture du coffre.
  }
  function noter(operation, resultat, motif = '') {
    const presence = cle => { try { return !!lire(cle); } catch (_) { return null; } };
    attente.push({operation,resultat,motif:motifs.includes(motif)?motif:'autre',
                  v2:presence(CLE_V2),v3:presence(CLE_V3)});
    if (attente.length > MAX) attente.shift();
    // Ne pas réserver d'espace sur un profil vierge avant le premier jeton.
    if (window.document && !differe && resultat !== 'debut' && resultat !== 'vide')
      differe = setTimeout(enregistrerDiagnostic,200);
  }
  window.addEventListener('pagehide', enregistrerDiagnostic);
  function retirerAncien() {
    noter('retrait-v2','debut','migration');
    const ok = retirer(CLE_V2);
    noter('retrait-v2',ok?'ok':'echec','migration');
    return ok;
  }
  function b64depuis(buf) { let s = ''; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
  function b64versBuf(txt) { const s = atob(txt); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b.buffer; }
  function ouvrirBD() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(BD, 1);
      r.onupgradeneeded = () => { try { r.result.createObjectStore(MAGASIN); } catch (_) {} };
      let fini = false;
      const limite = setTimeout(() => { fini = true; rej(Error('Coffre indisponible')); }, 8000);
      r.onsuccess = () => { clearTimeout(limite); if (fini) r.result.close(); else res(r.result); };
      r.onerror = () => { clearTimeout(limite); rej(r.error); };
    });
  }
  async function transaction(mode, action, etape) {
    const bd = await ouvrirBD();
    try {
      return await new Promise((res, rej) => {
        const tx = bd.transaction(MAGASIN, mode);
        const rq = action(tx.objectStore(MAGASIN));
        // La base peut être ouverte sans que la fin de la première écriture
        // soit signalée. N'attendre ni cet événement ni sa confirmation indéfiniment.
        let limite, fini = false;
        function terminer(fn, valeur) {
          if (fini) return;
          fini = true;
          clearTimeout(limite);
          fn(valeur);
        }
        tx.oncomplete = () => { if (!fini) terminer(res, rq?.result); };
        tx.onerror = e => terminer(rej, e.target?.error || tx.error);
        tx.onabort = () => terminer(rej, tx.error);
        if (etape) limite = setTimeout(() => {
          terminer(rej, Object.assign(Error('Confirmation du coffre indisponible'), { delaiCoffre: true }));
          try { tx.abort(); } catch (_) {}
          noter(etape,'delai');
        }, 8000);
      });
    } finally { try { bd.close(); } catch (_) {} }
  }
  function obtenirCle(ecriture = false) {
    if (!promesseCle) promesseCle = (async () => {
      const existante = await transaction('readonly', st => st.get(ID_CLE), ecriture?'lecture-cle':null);
      if (existante) return existante;
      const cle = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      // add ne peut pas écraser une clé créée en parallèle par une autre WebView.
      try { await transaction('readwrite', st => st.add(cle, ID_CLE), 'creation-cle'); }
      catch (erreur) {
        // Un autre cadre a pu créer la clé ou la confirmation arriver en retard.
        // N'utiliser que la clé relue dans une nouvelle transaction.
        if (erreur?.name !== 'ConstraintError' && !erreur?.delaiCoffre) throw erreur;
      }
      const enregistree = await transaction('readonly', st => st.get(ID_CLE), 'verification-cle');
      if (!enregistree) throw Error('Clé du coffre indisponible');
      return enregistree;
    })().catch(erreur => { promesseCle = null; throw erreur; });
    return promesseCle;
  }
  async function chiffrer(texte) {
    const cle = await obtenirCle(true);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cle, new TextEncoder().encode(texte));
    return JSON.stringify({ v: 3, iv: b64depuis(iv), ct: b64depuis(ct) });
  }
  async function dechiffrer(brut) {
    const o = JSON.parse(brut);
    if (!o || o.v !== 3) throw Error('format de coffre inconnu');
    const cle = await obtenirCle().catch(() => null);
    if (!cle) throw Object.assign(Error('Coffre indisponible'), { stockageIndisponible: true });
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(b64versBuf(o.iv)) }, cle, b64versBuf(o.ct));
    return new TextDecoder().decode(pt);
  }
  // Une écriture tardive ne doit pas rétablir un appareil oublié ou remplacé.
  async function envelopper(t, tour, avant, ancien) {
    const paquet = await chiffrer(t);
    if (tour !== generation || lire(CLE_V3) !== avant || lire(CLE_V2) !== ancien) return false;
    localStorage.setItem(CLE_V3, paquet);
    dernierPaquet = paquet;
    if (lire(CLE_V3) !== paquet || await dechiffrer(paquet) !== t ||
        tour !== generation || lire(CLE_V3) !== paquet) return false;
    if (ancien && lire(CLE_V2) === ancien && !retirerAncien()) return false;
    return true;
  }
  function effacer(motif = 'autre') {
    noter('effacement','debut',motif);
    generation++;
    indisponible = false;
    dernierPaquet = null;
    valeur = null;
    const v2 = retirer(CLE_V2), v3 = retirer(CLE_V3);
    degrade = !(v2 && v3);
    noter('effacement',degrade?'echec':'ok',motif);
    return !degrade;
  }
  async function sauver(jeton) {
    const t = String(jeton || '');
    if (!t) return false; // Seul effacer() peut oublier un appareil.
    noter('sauvegarde','debut');
    const tour = ++generation;
    indisponible = false;
    valeur = t;
    let ok = false;
    try { ok = await envelopper(t, tour, lire(CLE_V3), lire(CLE_V2)); }
    catch (_) {}
    if (tour === generation) degrade = !ok;
    noter('sauvegarde',tour !== generation?'interrompu':ok?'ok':'memoire');
    return ok && tour === generation;
  }
  async function hydrater() {
    noter('lecture','debut');
    const tour = generation;
    degrade = false;
    try {
      const brut = lire(CLE_V3), ancien = lire(CLE_V2);
      if (!brut && !ancien) return null;
      if (brut) {
        let t;
        try { t = await dechiffrer(brut); }
        catch (erreur) {
          // Une migration interrompue peut avoir laissé les deux copies.
          // Ne jamais utiliser ce repli à la suite d'un refus du serveur.
          if (!ancien || erreur.stockageIndisponible) throw erreur;
        }
        if (tour !== generation) return null;
        if (lire(CLE_V3) !== brut) throw Error('Connexion modifiée');
        if (t) {
          valeur = t;
          dernierPaquet = brut;
          if (ancien && lire(CLE_V2) === ancien) degrade = !retirerAncien();
          return valeur;
        }
        if (!ancien || lire(CLE_V2) !== ancien) throw Error('Jeton absent');
      }
      valeur = ancien;
      if (!window.isSecureContext || !window.crypto?.subtle || !window.indexedDB) throw Error('Coffre indisponible');
      const ok = await envelopper(ancien, tour, brut, ancien);
      if (tour === generation) degrade = !ok;
    } catch (_) { if (tour === generation) degrade = true; }
    finally {
      if (tour === generation) indisponible = degrade && !valeur;
      noter('lecture',tour !== generation?'interrompu':indisponible?'indisponible':
        !valeur?'vide':degrade?'memoire':'ok');
      pret = true;
      try { window.dispatchEvent(new Event('cdq:coffre-pret-v3045')); } catch (_) {}
    }
    return valeur;
  }
  // Un seul nouvel essai même si les deux cadres demandent la réouverture.
  function relire() {
    if (!indisponible) return Promise.resolve(valeur);
    if (!relecture) {
      promesseCle = null;
      relecture = hydrater().finally(() => { relecture = null; });
    }
    return relecture;
  }
  const ready = hydrater();
  window.cdqCoffreV3045 = Object.freeze({
    ready, relire, lectureImpossible: () => indisponible,
    valeur: () => valeur,
    pret: () => pret,
    modeDegrade: () => degrade,
    present: () => { try { return !!(lire(CLE_V3) || lire(CLE_V2)); } catch (_) { return false; } },
    sauver, effacer, changementInterne, diagnostic
  });
})();
