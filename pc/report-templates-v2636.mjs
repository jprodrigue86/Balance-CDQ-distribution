import {WORKING as WORKING_TEMPLATES} from './working-templates-v2911.mjs';
import {weightRowsV2871} from './weights-creation-v2871.mjs';

const definitions = {"camion":{"modeleId":"camion","modifieLe":1793565900000,"name":"Balance de camion.pdf","readerPreparedVersion":2730,"sourceId":"1b7hbZhpOMzocffDLlE9Zt_ScCn57CCZ1"},"chariot":{"modeleId":"chariot","modifieLe":1793565900000,"name":"Balance chariot élévateur.pdf","readerPreparedVersion":2730,"sourceId":"1NBJHF88eVI7OvKifBdtyW8fodHLbddTN"},"convoyeur":{"modeleId":"convoyeur","modifieLe":1793565900000,"name":"Balance convoyeur.pdf","readerPreparedVersion":2730,"sourceId":"1D288ulofhnRoA4-bNefxD_6XArW__48n"},"cuve4":{"modeleId":"cuve4","modifieLe":1793565900000,"name":"Balance à cuve.pdf","readerPreparedVersion":2730,"sourceId":"1CmepO33oCLcI1Fb68zHOhmNwJcuLkmMC"},"multitete":{"modeleId":"multitete","modifieLe":1793565900000,"name":"Balance multi-têtes 14 points.pdf","readerPreparedVersion":2730,"sourceId":"1gFrKsSmQd_V-J0_PuW6SmKOt0PQcjtKU"},"plancher":{"modeleId":"plancher","modifieLe":1793565900000,"name":"Balance de plancher.pdf","sourceId":"1JO4ZPGPOvvQlMp0HuEnesZQ92EUnx820"},"poids":{"modeleId":"poids","name":"Certificat Poids étalons.pdf","readerPreparedVersion":2730,"sourceId":"","storageProtocol":"editable-pdf","weightRowsV2871":14},"precision":{"modeleId":"precision","modifieLe":1793565900000,"name":"Balance de précision.pdf","readerPreparedVersion":2730,"sourceId":"1sqh-ziHpOQt0pbmTNOkynPcqkSAzOhFW"},"suspendue":{"modeleId":"suspendue","modifieLe":1793565900000,"name":"Balance suspendue.pdf","readerPreparedVersion":2730,"sourceId":"1rcKieQJKgPrn4jxYuszgwKaUhJOeNeZo"},"table":{"modeleId":"table","modifieLe":1793565900000,"name":"Balance de table.pdf","readerPreparedVersion":2730,"sourceId":"11r43Krp9fADODB8DqGDMNzDhiTihPgEl"},"trackscale":{"modeleId":"trackscale","modifieLe":1793565900000,"name":"Balance Track scale.pdf","readerPreparedVersion":2730,"sourceId":"1yEfNIGWZrCyr5_E_tuIXqIR_kMuH-dgx"},"train":{"modeleId":"train","modifieLe":1793565900000,"name":"Balance à train.pdf","readerPreparedVersion":2730,"sourceId":"1R9-7e-D8ki-LQA2n279U2YfAQ-Dn10Zb"},"tremie4":{"modeleId":"tremie4","modifieLe":1793565900000,"name":"Balance trémie.pdf","readerPreparedVersion":2730,"sourceId":"1RKnctj0TvkDVRXotN_VWLLyYfnNWxS9s"}};
export const REPORT_TEMPLATES = Object.freeze(Object.fromEntries(Object.entries(definitions).map(([family, definition]) => {
  const active = WORKING_TEMPLATES[family];
  return [family, Object.freeze({...definition, ...active, templateId: 'cdq-bundled-current-' + family + '-' + active.sha256.slice(0,16)})];
})));
export const REPORT_NAMES = Object.freeze(Object.fromEntries(Object.entries(REPORT_TEMPLATES).map(([family, item]) => [family, item.name.slice(0,-4)])));

export function bundledFamily(key) {
  return key === 'cuve3' ? 'cuve4' : key === 'tremie3' ? 'tremie4' : key;
}

const pending = new Map();
async function checkedBlob(meta, fetchPdf) {
  const response = await fetchPdf(new URL('./' + meta.path, import.meta.url));
  if (!response.ok) throw Error('Le modèle ' + meta.name + ' est indisponible.');
  const bytes = await response.arrayBuffer();
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), byte => byte.toString(16).padStart(2,'0')).join('');
  if (hash !== meta.sha256 || bytes.byteLength !== meta.taille || new TextDecoder().decode(bytes.slice(0,5)) !== '%PDF-') throw Error('Le modèle PDF reçu est incomplet.');
  return new Blob([bytes], {type:'application/pdf'});
}

export async function bundledTemplate(key, {fetchPdf=fetch, weightRowsV2871:rows=14} = {}) {
  const family = bundledFamily(key);
  if (!Object.hasOwn(REPORT_TEMPLATES, family)) throw Error('Type de rapport inconnu.');
  const meta = REPORT_TEMPLATES[family];
  if (!pending.has(family)) pending.set(family, checkedBlob(meta, fetchPdf).catch(error => {pending.delete(family); throw error;}));
  return Object.freeze({...meta, modeleId:key, bundled:true, blob:await pending.get(family), ...(family === 'poids' ? {weightRowsV2871:weightRowsV2871(rows)} : {})});
}

export async function bundledCreationTemplate(meta, {fetchPdf=fetch} = {}) {
  const active = Object.values(REPORT_TEMPLATES).find(item => item.path === meta?.path && item.sha256 === meta.sha256 && item.taille === meta.taille);
  if (!active) throw Error('Cette version du formulaire a été retirée. Créez un rapport avec le modèle actuel.');
  return (await bundledTemplate(active.modeleId,{fetchPdf})).blob;
}
