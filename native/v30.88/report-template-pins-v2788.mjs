import {modeleJumele} from './modeles-jumeles.mjs';
import {REPORT_TEMPLATES, bundledFamily, bundledTemplate} from './report-templates-v2636.mjs';

export function pinnedReportTemplateV2788(expected,{family=expected?.modeleId}={}) {
  const key = bundledFamily(family);
  const model = Object.hasOwn(REPORT_TEMPLATES,key) ? REPORT_TEMPLATES[key] : null;
  // L'identité du rapport est conservée pour les réponses et la sauvegarde.
  // Seuls les octets du modèle embarqué de cette plateforme sont admissibles.
  const sha256 = expected?.sha256;
  if (!model || expected?.modeleId !== key || expected.version !== 2754 ||
      (sha256 !== model.sha256 && modeleJumele(key,sha256) !== model.sha256)) {
    throw Object.assign(Error('Cette version du formulaire a été retirée. Créez un rapport avec le modèle actuel.'),{code:'CDQ_PIN_RETIRED'});
  }
  return Object.freeze({modeleId:key, version:2754, sha256, localSha256:model.sha256, taille:model.taille, path:model.path, url:new URL('./'+model.path,import.meta.url).href});
}

const verifiedTemplates3011 = new WeakMap();
export function verifiedTemplateSha3011(blob) {
  return verifiedTemplates3011.get(blob);
}
export async function authenticatePinnedReportBlobV2788(blob,expected,{family=expected?.modeleId,checkCurrent=()=>{}}={}) {
  const meta = pinnedReportTemplateV2788(expected,{family});
  checkCurrent();
  if (!(blob instanceof Blob) || blob.type !== 'application/pdf' || blob.size !== meta.taille) return null;
  const bytes = await Blob.prototype.arrayBuffer.call(blob);
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)), b=>b.toString(16).padStart(2,'0')).join('');
  checkCurrent();
  if (bytes.byteLength !== meta.taille || digest !== meta.localSha256 ||
      new TextDecoder().decode(bytes.slice(0,5)) !== '%PDF-') return null;
  if (Object.getPrototypeOf(blob) === Blob.prototype) verifiedTemplates3011.set(blob, digest);
  return blob;
}

export async function loadPinnedReportTemplateV2788(expected,{family=expected?.modeleId,checkCurrent=()=>{},fetchPdf=fetch,blob=null}={}) {
  const meta = pinnedReportTemplateV2788(expected,{family});
  const supplied = await authenticatePinnedReportBlobV2788(blob,expected,{family,checkCurrent});
  const result = supplied || (await bundledTemplate(meta.modeleId,{fetchPdf})).blob;
  checkCurrent();
  return Object.freeze({...meta,blob:result});
}
