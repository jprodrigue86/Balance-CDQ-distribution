// Base de calibration : logique seulement, données chargées après
// connexion (calibration-data-v3023.mjs). Aucune constante embarquée.
import {applyCalibrationMethods} from './calibration-methods-v2566.mjs';
import {applyCalibrationModelsV2668} from './calibration-models-v2668.mjs';
import {applyCalibrationMethodsV2784} from './calibration-methods-v2784.mjs';
import {applyCalibrationInventoryV2784} from './calibration-inventory-v2784.mjs';
import {calibrationSeedDevices,calibrationFileIndexData,calibrationManufacturerGroups,calibrationManufacturerEquivalences,onCalibrationData} from './calibration-data-v3023.mjs';
const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
// Regroupe les variantes d'écriture sans changer les clés, méthodes ni liens de fichiers.
export function calibrationManufacturerGroup(value){
  const key=norm(value).replace(/\s+/g,'');
  return calibrationManufacturerGroups[key]||String(value??'').trim();
}
const modelNorm=value=>norm(String(value??'').replace(/\+/g,' plus sign '));
const slug=(manufacturer,model)=>norm(manufacturer).replace(/\s+/g,'-')+'::'+modelNorm(model).replace(/\s+/g,'-');
const detected=(category,manufacturer,model,aliases=[])=>({key:slug(manufacturer,model),category,manufacturer,model,aliases,verified:false,status:'detected',method:null});

const devices=[];
const fileIndex={};
const liveFileIndex=new Map();
let baseDeviceCount=0;
let clientItems=[];

function rebuild(){
  devices.splice(0,devices.length);
  for(const item of calibrationSeedDevices)devices.push(detected(item.category,item.manufacturer,item.model,[...(item.aliases||[])]));
  applyCalibrationInventoryV2784(devices);applyCalibrationMethods(devices);applyCalibrationModelsV2668(devices);applyCalibrationMethodsV2784(devices);
  baseDeviceCount=devices.length;
  for(const key of Object.keys(fileIndex))delete fileIndex[key];
  Object.assign(fileIndex,calibrationFileIndexData);
  const remembered=clientItems;clientItems=[];liveFileIndex.clear();
  if(remembered.length)addClientDevices(remembered);
}
onCalibrationData(rebuild);

function sameManufacturer(a,b){
  const x=norm(a),y=norm(b);
  if(!x||!y)return true;
  const eq=calibrationManufacturerEquivalences;
  for(const [contains,equals] of eq.containsOrEquals||[])if((x.includes(contains)||x===equals)&&(y.includes(contains)||y===equals))return true;
  for(const values of eq.containsAll||[])if(values.every(v=>x.includes(v))&&values.every(v=>y.includes(v)))return true;
  for(const values of eq.equalsAny||[])if(values.includes(x)&&values.includes(y))return true;
  for(const values of eq.containsAny||[])if(values.some(v=>x.includes(v))&&values.some(v=>y.includes(v)))return true;
  for(const prefix of eq.startsWith||[])if(x.startsWith(prefix)&&y.startsWith(prefix))return true;
  return x===y;
}
function sameModel(device,value){
  const wanted=modelNorm(value).replace(/\s+/g,'');
  if(!wanted)return false;
  return [device.model,...(device.aliases||[])].some(v=>modelNorm(v).replace(/\s+/g,'')===wanted);
}
function findCalibration(manufacturer,model){
  const matches=devices.filter(d=>sameModel(d,model)&&(!norm(manufacturer)||sameManufacturer(d.manufacturer,manufacturer)));
  return matches.length===1?matches[0]:null;
}
function byKey(key){return devices.find(d=>d.key===key)||null;}
function resetClientDevices(){devices.splice(baseDeviceCount);liveFileIndex.clear();clientItems=[];}
function forFile(fileId){return byKey(liveFileIndex.get(String(fileId||''))||fileIndex[String(fileId||'')]||'');}
function addClientDevices(items){for(const item of items||[]){
  if(!item.manufacturer||!item.model)continue;
  clientItems.push(item);
  let device=findCalibration(item.manufacturer,item.model);
  if(!device){device=detected(item.category==='bench'?'bench':'indicator',String(item.manufacturer).slice(0,120),String(item.model).slice(0,120));devices.push(device);applyCalibrationMethods([device]);applyCalibrationModelsV2668([device]);applyCalibrationMethodsV2784([device]);}
  if(item.fileId)liveFileIndex.set(String(item.fileId),device.key);
}}
function categories(){return [
  {id:'indicator',label:'Indicateur',count:devices.filter(d=>d.category==='indicator').length},
  {id:'bench',label:'Balances',count:devices.filter(d=>d.category==='bench').length}
];}
function manufacturers(category){
  return [...new Set(devices.filter(d=>d.category===category).map(d=>calibrationManufacturerGroup(d.manufacturer)))].sort((a,b)=>a.localeCompare(b,'fr',{sensitivity:'base'}));
}
export {devices,fileIndex,norm,slug,findCalibration,byKey,forFile,categories,manufacturers,addClientDevices,resetClientDevices};

// Ne jamais emprunter la procédure d'un modèle voisin.
export function findVerifiedCalibration(manufacturer,model){const d=findCalibration(manufacturer,model);return d?.verified&&d.method?d:null;}
export function pendingCalibration(manufacturer,model,category='indicator'){return detected(category==='bench'?'bench':'indicator',String(manufacturer||'').trim().slice(0,120),String(model||'').trim().slice(0,120));}
