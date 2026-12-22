// Méthodes de calibration : chargées après connexion, rien d'embarqué.
import {calibrationMethodsV2784,calibrationPendingV2784,calibrationPendingLabelV2784,calibrationPendingCheckedAtV2784} from './calibration-data-v3023.mjs';
export {calibrationMethodKeysV2784} from './calibration-data-v3023.mjs';
export function applyCalibrationMethodsV2784(devices){
 for(const d of devices||[]){
  const key=d.manufacturer+'::'+d.model,value=calibrationMethodsV2784.get(key);
  if(value){d.method=value;d.verified=true;d.status='documented';delete d.review;}
  else if(!d.method&&calibrationPendingV2784.has(key)){d.review={label:calibrationPendingLabelV2784,...calibrationPendingV2784.get(key),checkedAt:calibrationPendingCheckedAtV2784};}
 }
}
