// Méthodes de calibration : chargées après connexion, rien d'embarqué.
import {calibrationMethodsV2566,calibrationReviewsV2566,calibrationIndicatorKeysV2566,calibrationReviewCheckedAtV2566} from './calibration-data-v3023.mjs';
const step=(title,text,display='',keys=[])=>({title,text,display,keys});
const method=(label,url,intro,steps,parameters=[])=>({revision:'',checkedAt:'',source:{label,url},intro,steps,parameters});
const methods=calibrationMethodsV2566;
export function applyCalibrationMethods(devices){
  for(const d of devices){const value=methods[d.manufacturer+'::'+d.model];if(value){d.method=value;d.verified=true;d.status='documented';}}
  for(const d of devices){const r=calibrationReviewsV2566[d.manufacturer+'::'+d.model];if(r&&!d.verified)d.review={label:r[0],reason:r[1],url:r[2],checkedAt:calibrationReviewCheckedAtV2566};}
  // Ces noms désignent des indicateurs même s'ils sont inscrits dans la section Balance d'un rapport.
  for(const d of devices)if(calibrationIndicatorKeysV2566.includes(d.manufacturer+'::'+d.model))d.category='indicator';
}
export {method,step,methods};
