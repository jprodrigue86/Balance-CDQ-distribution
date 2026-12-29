// Adaptateur de l'ancienne API de préchauffage pour une création neuve.
// Le catalogue du PC vérifie les OCTETS actifs (taille, SHA-256 et %PDF-).
// Ne jamais fournir ces octets pour une copie épinglée à un ancien SHA.
import {REPORT_TEMPLATES, bundledTemplate} from './report-templates-v2636.mjs';
export const meta = REPORT_TEMPLATES.plancher;
export function floorTemplate(){ return bundledTemplate('plancher'); }
