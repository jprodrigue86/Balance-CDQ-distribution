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
  const CLE_V2 = 'cdq_auth_device_token_v2';
  const CLE_V3 = 'cdq_auth_device_token_v3';
  const BD = 'cdq-coffre-v3045', MAGASIN = 'cles', ID_CLE = 'appareil-v1';
  let valeur = null, pret = false, degrade = false, promesseCle = null;
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} },
    del(k) { try { localStorage.removeItem(k); } catch (_) {} }
  };
  function b64depuis(buf) { let s = ''; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
  function b64versBuf(txt) { const s = atob(txt); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b.buffer; }
  function ouvrirBD() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(BD, 1);
      r.onupgradeneeded = () => { try { r.result.createObjectStore(MAGASIN); } catch (_) {} };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function transaction(mode, action) {
    const bd = await ouvrirBD();
    try {
      return await new Promise((res, rej) => {
        const tx = bd.transaction(MAGASIN, mode);
        const rq = action(tx.objectStore(MAGASIN));
        tx.oncomplete = () => res(rq ? rq.result : undefined);
        tx.onerror = () => rej(tx.error);
        tx.onabort = () => rej(tx.error);
      });
    } finally { try { bd.close(); } catch (_) {} }
  }
  function obtenirCle() {
    if (!promesseCle) promesseCle = (async () => {
      const existante = await transaction('readonly', st => st.get(ID_CLE));
      if (existante) return existante;
      const cle = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      await transaction('readwrite', st => st.put(cle, ID_CLE));
      return cle;
    })();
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
  async function sauver(jeton) {
    const t = String(jeton || '');
    if (!t) { valeur = null; ls.del(CLE_V3); ls.del(CLE_V2); return true; }
    valeur = t;
    try {
      const emballe = await chiffrer(t);
      ls.set(CLE_V3, emballe);
      ls.del(CLE_V2); // la copie en clair ne survit jamais à l'enveloppement
      return true;
    } catch (_) { degrade = true; return false; }
  }
  async function hydrater() {
    try {
      if (!window.isSecureContext || !crypto?.subtle || !window.indexedDB) throw Error('coffre indisponible');
      let brut = ls.get(CLE_V3);
      const ancien = ls.get(CLE_V2);
      if (!brut && ancien) { await sauver(ancien); brut = ls.get(CLE_V3); }
      if (brut) valeur = await dechiffrer(brut);
    } catch (_) { degrade = true; }
    pret = true;
    try { window.dispatchEvent(new Event('cdq:coffre-pret-v3045')); } catch (_) {}
    return valeur;
  }
  const ready = hydrater();
  window.cdqCoffreV3045 = {
    ready,
    valeur: () => valeur,
    pret: () => pret,
    modeDegrade: () => degrade,
    present: () => { try { return !!(localStorage.getItem(CLE_V3) || localStorage.getItem(CLE_V2)); } catch (_) { return false; } },
    sauver,
    effacer: () => sauver('')
  };
})();
