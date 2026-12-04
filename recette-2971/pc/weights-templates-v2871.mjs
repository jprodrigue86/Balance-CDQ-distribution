import {WORKING as WORKING_TEMPLATES} from './working-templates-v2911.mjs';
import {weightRowsV2871} from './weights-creation-v2871.mjs';
export const WEIGHTS_TEMPLATES_V2871=Object.freeze(Object.fromEntries(Array.from({length:14},(_,i)=>[i+1,Object.freeze({...WORKING_TEMPLATES.poids,weightRowsV2871:i+1})])));
export function weightTemplateV2871(count=14){return WEIGHTS_TEMPLATES_V2871[weightRowsV2871(count)];}
