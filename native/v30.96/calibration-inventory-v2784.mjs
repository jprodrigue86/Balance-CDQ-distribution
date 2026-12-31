// Inventaire calibration : chargé après connexion, rien d'embarqué.
import {calibrationInventoryModelsV2784,calibrationInventoryReviewV2784} from './calibration-data-v3023.mjs';
export {calibrationInventoryModelsV2784};
const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const compact=value=>norm(value).replace(/\s+/g,'');
const modelNorm=value=>norm(String(value??'').replace(/\+/g,' plus sign '));
const modelCompact=value=>modelNorm(value).replace(/\s+/g,'');
export function applyCalibrationInventoryV2784(devices){
 const present=new Set(devices.flatMap(d=>[d.model,...(d.aliases||[])].map(model=>compact(d.manufacturer)+'::'+modelCompact(model))));
 for(const item of calibrationInventoryModelsV2784){const id=compact(item.manufacturer)+'::'+modelCompact(item.model);if(present.has(id))continue;present.add(id);
  devices.push({...item,key:norm(item.manufacturer).replace(/\s+/g,'-')+'::'+modelNorm(item.model).replace(/\s+/g,'-'),aliases:[],verified:false,status:'detected',method:null,
   review:{...calibrationInventoryReviewV2784}});
 }
 return devices;
}
