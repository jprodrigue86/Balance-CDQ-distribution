import {reportFieldNameV2819} from './report-field-aliases-v2819.mjs';
import {calibrationIdentity,calibrationRpc} from './calibration-feedback-v2566.mjs';

const fields = ['client_adresse','client_ville','client_code_postal','client_province','client_telephone'];
const cache = new Map();
const pending = new Map();
const scope = (email, clientId) => JSON.stringify([email, String(clientId)]);
const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
function reset() { cache.clear(); pending.clear(); }
for (const event of ['cdq:access-ready','cdq:drive-cleared-v2632']) window.addEventListener(event, reset);
window.addEventListener('cdq:access-state-v2527', event => { if (event.detail !== 'ready') reset(); });
window.addEventListener('cdq:client-contact-saved-v2866', ({detail}) => {
  if (!detail) return;
  const key = scope(detail.email, detail.clientId);
  pending.delete(key);
  cache.delete(key);
});

async function readSources(clientId, guard) {
  const found = {};
  const files = await calibrationRpc('obtenirSourcesCoordonneesCDQV2638',clientId);
  guard();
  if (!files?.length) return {};
  await import('./vendor/pdf-lib-1.17.1.min.js');
  guard();
  for (const file of files) {
    try {
      const meta = await calibrationRpc('obtenirPdfLecteurCDQV2520',file.id,'');
      guard();
      if (Number(meta.taille||meta.size||0)>12*1024*1024) continue;
      const decode = value => Uint8Array.from(atob(value), ch => ch.charCodeAt(0));
      let bytes;
      if (meta.base64) bytes = decode(meta.base64);
      else {
        const parts = [];
        let total = 0;
        for (let i=0; i<meta.chunks; i++) {
          const part = await calibrationRpc('obtenirChunkDocumentPdfCDQ',file.id,meta.revision,i);
          guard();
          const data = decode(part.base64);
          total += data.length;
          if (total>12*1024*1024) throw Error('PDF trop volumineux pour lire les coordonnées.');
          parts.push(data);
        }
        bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
      }
      const lib = globalThis.PDFLib;
      const form = (await lib.PDFDocument.load(bytes,{updateMetadata:false})).getForm();
      guard();
      for (const field of fields) {
        const f = form.getFieldMaybe(reportFieldNameV2819(form,field));
        const value = f instanceof lib.PDFTextField ? f.getText() : f instanceof lib.PDFDropdown ? f.getSelected().join(', ') : '';
        if (value?.trim()) (found[field] ||= new Map()).set(normalize(value),value.trim());
      }
    } catch (error) {
      guard();
      if (/autorisation|autorisé|permission|droits/i.test(error.message||'')) throw error;
    }
  }
  return Object.fromEntries(fields.filter(field => found[field]?.size===1).map(field => [field,found[field].values().next().value]));
}

export async function completeClientContext(values,clientId) {
  const result = {...values};
  if (result.cdqContactLookupV2866 || result.cdqContactRevisionV2866 || result.client_adresse && result.client_code_postal) return result;
  const owner = calibrationIdentity().email;
  const guardAccess = () => {
    if (!owner || owner!==calibrationIdentity().email || !window.cdqDriveEntryV2632?.canRead()) throw Error('Le compte n’a plus l’autorisation.');
  };
  guardAccess();
  const key = scope(owner,clientId);
  const cached = cache.get(key);
  let contact;
  if (cached && Date.now()-cached.at<300000) contact = cached.values;
  else {
    let job = pending.get(key);
    if (!job) {
      const guard = () => {
        guardAccess();
        if (pending.get(key)!==job) throw Error('CONTACT_CONTEXT_CHANGED : les coordonnées ont changé.');
      };
      job = Promise.resolve().then(() => { guard(); return readSources(clientId,guard); }).then(data => {
        guard();
        if (Object.keys(data).length) {
          cache.set(key,{at:Date.now(),values:data});
          while (cache.size>12) cache.delete(cache.keys().next().value);
        }
        return data;
      }).finally(() => { if (pending.get(key)===job) pending.delete(key); });
      pending.set(key,job);
    }
    contact = await job;
    guardAccess();
  }
  for (const field of fields) if (!result[field] && contact[field]) result[field] = contact[field];
  if (!result.client_code_postal && result.client_adresse) {
    const code = result.client_adresse.toUpperCase().match(/\b[ABCEGHJKLMNPRSTVXY]\d[ABCEGHJKLMNPRSTVWXYZ]\s?\d[ABCEGHJKLMNPRSTVWXYZ]\d\b/);
    if (code) result.client_code_postal=code[0].replace(/\s/g,'').replace(/^(.{3})/,'$1 ');
  }
  return result;
}
