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
  let generation = 0, dernierPaquet = null;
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
  async function transaction(mode, action) {
    const bd = await ouvrirBD();
    try {
      return await new Promise((res, rej) => {
        const tx = bd.transaction(MAGASIN, mode);
        const rq = action(tx.objectStore(MAGASIN));
        tx.oncomplete = () => res(rq ? rq.result : undefined);
        tx.onerror = e => rej(e.target?.error || tx.error);
        tx.onabort = () => rej(tx.error);
      });
    } finally { try { bd.close(); } catch (_) {} }
  }
  function obtenirCle() {
    if (!promesseCle) promesseCle = (async () => {
      const existante = await transaction('readonly', st => st.get(ID_CLE));
      if (existante) return existante;
      const cle = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      // add ne peut pas écraser une clé créée en parallèle par une autre WebView.
      try { await transaction('readwrite', st => st.add(cle, ID_CLE)); }
      catch (erreur) { if (erreur?.name !== 'ConstraintError') throw erreur; }
      const enregistree = await transaction('readonly', st => st.get(ID_CLE));
      if (!enregistree) throw Error('Clé du coffre indisponible');
      return enregistree;
    })().catch(erreur => { promesseCle = null; throw erreur; });
    return promesseCle;
  }
  async function chiffrer(texte) {
    const cle = await obtenirCle();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cle, new TextEncoder().encode(texte));
    return JSON.stringify({ v: 3, iv: b64depuis(iv), ct: b64depuis(ct) });
  }
  async function dechiffrer(brut) {
    const o = JSON.parse(brut);
    if (!o || o.v !== 3) throw Error('format de coffre inconnu');
    const cle = await obtenirCle();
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
    if (ancien && lire(CLE_V2) === ancien && !retirer(CLE_V2)) return false;
    return true;
  }
  function effacer() {
    generation++;
    dernierPaquet = null;
    valeur = null;
    const v2 = retirer(CLE_V2), v3 = retirer(CLE_V3);
    degrade = !(v2 && v3);
    return !degrade;
  }
  async function sauver(jeton) {
    const t = String(jeton || '');
    if (!t) return false; // Seul effacer() peut oublier un appareil.
    const tour = ++generation;
    valeur = t;
    let ok = false;
    try { ok = await envelopper(t, tour, lire(CLE_V3), lire(CLE_V2)); }
    catch (_) {}
    if (tour === generation) degrade = !ok;
    return ok && tour === generation;
  }
  async function hydrater() {
    const tour = generation;
    try {
      const brut = lire(CLE_V3), ancien = lire(CLE_V2);
      if (!brut && !ancien) return null;
      if (!brut) valeur = ancien;
      if (!window.isSecureContext || !window.crypto?.subtle || !window.indexedDB) throw Error('Coffre indisponible');
      if (brut) {
        const t = await dechiffrer(brut);
        if (tour !== generation || lire(CLE_V3) !== brut) return null;
        if (!t) throw Error('Jeton absent');
        valeur = t;
        dernierPaquet = brut;
        if (ancien && lire(CLE_V2) === ancien) degrade = !retirer(CLE_V2);
      } else {
        const ok = await envelopper(ancien, tour, null, ancien);
        if (tour === generation) degrade = !ok;
      }
    } catch (_) { if (tour === generation) degrade = true; }
    finally {
      pret = true;
      try { window.dispatchEvent(new Event('cdq:coffre-pret-v3045')); } catch (_) {}
    }
    return valeur;
  }
  const ready = hydrater();
  window.cdqCoffreV3045 = Object.freeze({
    ready,
    valeur: () => valeur,
    pret: () => pret,
    modeDegrade: () => degrade,
    present: () => { try { return !!(lire(CLE_V3) || lire(CLE_V2)); } catch (_) { return false; } },
    sauver, effacer, changementInterne
  });
})();
