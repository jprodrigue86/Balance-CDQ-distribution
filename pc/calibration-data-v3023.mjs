// Données de calibration : aucun contenu embarqué dans le client.
// Chargement authentifié après connexion : le RPC
// cdqObtenirDonneesCalibrationV1(révision) est intercepté par le pont
// embedded-rpc.js, qui appelle POST /v2/app/calibration-data avec le
// Bearer de session existant (contrat v2, révision = sha256 du paquet).
// Cache hors ligne chiffré AES-GCM (WebCrypto, clé non extractible en
// IndexedDB). Sans WebCrypto/IndexedDB : mémoire seulement, jamais de
// cache en clair. Voir CONTRAT-SERVEUR.md du patch.
import {calibrationIdentity,calibrationRpc} from './calibration-feedback-v2566.mjs';

export const calibrationDataState={status:'empty',source:null,revision:'',error:''};
export const calibrationNotes=[];
export let calibrationNotesSource='';
export const catalogueManufacturers={};
export const catalogueDevices={};
export const calibrationInventoryModelsV2784=[];
export const calibrationInventoryReviewV2784={label:'',reason:'',url:'',checkedAt:''};
export const calibrationMethodsV2566={};
export const calibrationReviewsV2566={};
export const calibrationIndicatorKeysV2566=[];
export let calibrationReviewCheckedAtV2566='';
export const calibrationMethodsV2784=new Map();
export const calibrationPendingV2784=new Map();
export let calibrationPendingLabelV2784='';
export let calibrationPendingCheckedAtV2784='';
export const calibrationProceduresV2668=new Map();
export const calibrationReasonsV2668={};
export let calibrationReviewLabelV2668='';
export let calibrationReviewUrlV2668='';
export let calibrationReviewCheckedAtV2668='';
export const calibrationSeedDevices=[];
export const calibrationFileIndexData={};
export const calibrationManufacturerGroups={};
export const calibrationManufacturerEquivalences={containsOrEquals:[],containsAll:[],equalsAny:[],containsAny:[],startsWith:[]};
export let calibrationMethodKeysV2784=Object.freeze([]);

const subscribers=new Set();
export function onCalibrationData(callback){subscribers.add(callback);return()=>subscribers.delete(callback);}

const isObject=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
function validPayload(p){
  return isObject(p)&&p.schemaVersion===1
    &&Array.isArray(p.notes)&&p.notes.length<=5000
    &&typeof p.notesSource==='string'
    &&isObject(p.catalogueManufacturers)&&isObject(p.catalogueDevices)
    &&Array.isArray(p.inventoryModels)&&p.inventoryModels.length<=10000
    &&Array.isArray(p.seedDevices)&&p.seedDevices.length<=5000
    &&isObject(p.fileIndex)&&isObject(p.manufacturerGroups)&&isObject(p.manufacturerEquivalences)
    &&isObject(p.methods2566)&&isObject(p.methods2566.methods)&&isObject(p.methods2566.reviews)
    &&Array.isArray(p.methods2566.indicatorKeys)
    &&isObject(p.methods2784)&&Array.isArray(p.methods2784.methods)&&Array.isArray(p.methods2784.pending)
    &&isObject(p.models2668)&&Array.isArray(p.models2668.procedures)&&isObject(p.models2668.reasons);
}
function fillArray(target,items){target.splice(0,target.length,...items);}
function fillObject(target,source){for(const key of Object.keys(target))delete target[key];Object.assign(target,source);}
function fillMap(target,entries){target.clear();for(const [key,value] of entries)target.set(key,value);}

export function applyCalibrationPayload(payload,source){
  if(!validPayload(payload))throw Error('Données de calibration invalides');
  fillArray(calibrationNotes,payload.notes);
  calibrationNotesSource=payload.notesSource;
  fillObject(catalogueManufacturers,payload.catalogueManufacturers);
  fillObject(catalogueDevices,payload.catalogueDevices);
  fillArray(calibrationInventoryModelsV2784,payload.inventoryModels);
  Object.assign(calibrationInventoryReviewV2784,isObject(payload.inventoryReview)?payload.inventoryReview:{});
  fillArray(calibrationSeedDevices,payload.seedDevices);
  fillObject(calibrationFileIndexData,payload.fileIndex);
  fillObject(calibrationManufacturerGroups,payload.manufacturerGroups);
  for(const key of Object.keys(calibrationManufacturerEquivalences)){
    calibrationManufacturerEquivalences[key]=Array.isArray(payload.manufacturerEquivalences[key])?payload.manufacturerEquivalences[key]:[];
  }
  fillObject(calibrationMethodsV2566,payload.methods2566.methods);
  fillObject(calibrationReviewsV2566,payload.methods2566.reviews);
  fillArray(calibrationIndicatorKeysV2566,payload.methods2566.indicatorKeys);
  calibrationReviewCheckedAtV2566=String(payload.methods2566.reviewCheckedAt||'');
  fillMap(calibrationMethodsV2784,payload.methods2784.methods);
  fillMap(calibrationPendingV2784,payload.methods2784.pending);
  calibrationPendingLabelV2784=String(payload.methods2784.pendingLabel||'');
  calibrationPendingCheckedAtV2784=String(payload.methods2784.pendingCheckedAt||'');
  calibrationMethodKeysV2784=Object.freeze([...calibrationMethodsV2784.keys()]);
  fillMap(calibrationProceduresV2668,payload.models2668.procedures);
  fillObject(calibrationReasonsV2668,payload.models2668.reasons);
  calibrationReviewLabelV2668=String(payload.models2668.reviewLabel||'');
  calibrationReviewUrlV2668=String(payload.models2668.reviewUrl||'');
  calibrationReviewCheckedAtV2668=String(payload.models2668.reviewCheckedAt||'');
  calibrationDataState.status='ready';
  calibrationDataState.source=source;
  calibrationDataState.revision=String(payload.revision||'');
  calibrationDataState.error='';
  for(const callback of subscribers){try{callback(source);}catch{}}
  try{window.dispatchEvent(new CustomEvent('cdq:calibration-data-ready',{detail:{source,revision:calibrationDataState.revision}}));}catch{}
  try{window.cdqCalibrationV2565?.refresh?.();}catch{}
}

// ---- Cache hors ligne chiffré (IndexedDB + WebCrypto AES-GCM) ----
const DB_NAME='cdq-calibration-cache-v1',STORE='cache',RECORD='payload',KEY_RECORD='key';
function idb(){
  return new Promise((resolve,reject)=>{
    if(typeof indexedDB==='undefined')return reject(Error('IndexedDB absent'));
    const request=indexedDB.open(DB_NAME,1);
    request.onupgradeneeded=()=>request.result.createObjectStore(STORE);
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
async function idbGet(key){
  const db=await idb();
  return new Promise((resolve,reject)=>{
    const request=db.transaction(STORE,'readonly').objectStore(STORE).get(key);
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
    db.close();
  });
}
async function idbPut(key,value){
  const db=await idb();
  return new Promise((resolve,reject)=>{
    const transaction=db.transaction(STORE,'readwrite');
    transaction.objectStore(STORE).put(value,key);
    transaction.oncomplete=()=>resolve();
    transaction.onabort=transaction.onerror=()=>reject(transaction.error);
    db.close();
  });
}
async function idbDelete(key){
  const db=await idb();
  return new Promise((resolve,reject)=>{
    const transaction=db.transaction(STORE,'readwrite');
    transaction.objectStore(STORE).delete(key);
    transaction.oncomplete=()=>resolve();
    transaction.onabort=transaction.onerror=()=>reject(transaction.error);
    db.close();
  });
}
const subtle=()=>globalThis.crypto?.subtle||null;
async function ownerHash(email){
  const digest=await subtle().digest('SHA-256',new TextEncoder().encode(email));
  return [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
async function cacheKey(create){
  let key=await idbGet(KEY_RECORD);
  if(!key&&create){
    key=await subtle().generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    await idbPut(KEY_RECORD,key);
  }
  return key||null;
}
async function saveCache(email,payload){
  if(!subtle())return false;
  const key=await cacheKey(true);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const cipher=await subtle().encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(payload)));
  await idbPut(RECORD,{owner:await ownerHash(email),iv,cipher,revision:String(payload.revision||''),savedAt:new Date().toISOString()});
  return true;
}
async function loadCache(email){
  if(!subtle())return null;
  const record=await idbGet(RECORD);
  if(!record)return null;
  if(record.owner!==await ownerHash(email)){await idbDelete(RECORD);return null;}
  const key=await cacheKey(false);
  if(!key)return null;
  const plain=await subtle().decrypt({name:'AES-GCM',iv:record.iv},key,record.cipher);
  return JSON.parse(new TextDecoder().decode(plain));
}
export async function purgeCalibrationCache(){
  try{await idbDelete(RECORD);}catch{}
}

// Accès CDQ puis cache privé du titulaire. Toute réponse de l'ancienne session est ignorée.
let owner='',flight=null,epoch=0;
function forget(denied=false){
  ++epoch;
  flight=null;
  owner='';
  for(const list of [calibrationNotes,calibrationInventoryModelsV2784,calibrationIndicatorKeysV2566,calibrationSeedDevices])list.length=0;
  for(const map of [calibrationMethodsV2784,calibrationPendingV2784,calibrationProceduresV2668])map.clear();
  for(const obj of [catalogueManufacturers,catalogueDevices,calibrationMethodsV2566,calibrationReviewsV2566,calibrationReasonsV2668,calibrationFileIndexData,calibrationManufacturerGroups])fillObject(obj,{});
  for(const key of Object.keys(calibrationManufacturerEquivalences))calibrationManufacturerEquivalences[key]=[];
  fillObject(calibrationInventoryReviewV2784,{label:'',reason:'',url:'',checkedAt:''});
  calibrationNotesSource=calibrationReviewCheckedAtV2566=calibrationPendingLabelV2784=calibrationPendingCheckedAtV2784='';
  calibrationReviewLabelV2668=calibrationReviewUrlV2668=calibrationReviewCheckedAtV2668='';
  calibrationMethodKeysV2784=Object.freeze([]);
  Object.assign(calibrationDataState,{status:'empty',source:null,revision:'',error:''});
  for(const fn of subscribers){try{fn('reset');}catch{}}
  window.dispatchEvent(new CustomEvent('cdq:calibration-reset',{detail:{denied}}));
}

export function ensureCalibrationData(){
  const {email}=calibrationIdentity();
  if(owner&&owner!==email)forget();
  if(!email)return Promise.resolve(calibrationDataState);
  if(flight)return flight;
  owner=email;
  const generation=epoch, current=()=>generation===epoch&&calibrationIdentity().email===email;
  flight=(async()=>{
    try{
      if(calibrationDataState.status!=='ready'){
        Object.assign(calibrationDataState,{status:'loading',error:''});
        const cached=await loadCache(email).catch(()=>null);
        if(!current())return calibrationDataState;
        if(cached&&validPayload(cached)&&/^[a-f0-9]{64}$/.test(cached.revision||''))applyCalibrationPayload(cached,'cache');
      }
      if(navigator.onLine===false||window.cdqOfflineProvisionalV3025){
        if(calibrationDataState.status!=='ready')Object.assign(calibrationDataState,{status:'empty',error:'OFFLINE'});
        return calibrationDataState;
      }
      const revision=calibrationDataState.status==='ready'?calibrationDataState.revision:'';
      const result=await calibrationRpc('cdqObtenirDonneesCalibrationV1',revision);
      if(!current())return calibrationDataState;
      if(result?.ok===true&&result.unchanged===true&&revision){calibrationDataState.error='';return calibrationDataState;}
      if(result?.ok!==true||!/^[a-f0-9]{64}$/.test(result.payload?.revision||''))throw Error('CALIBRATION_DATA_INVALID');
      applyCalibrationPayload(result.payload,'network');
      if(current())await saveCache(email,result.payload).catch(()=>false);
    }catch(error){
      if(!current())return calibrationDataState;
      const code=String(error?.code||error?.message||'');
      if(['ROLE_FORBIDDEN','SESSION_EXPIRED','SESSION_REQUIRED'].includes(code)){
        forget(true);
        calibrationDataState.error=code;
        if(code==='ROLE_FORBIDDEN')await purgeCalibrationCache();
      }else{
        calibrationDataState.error=code;
        if(calibrationDataState.status!=='ready')calibrationDataState.status='empty';
      }
    }
    return calibrationDataState;
  })().finally(()=>{if(generation===epoch)flight=null;});
  return flight;
}
if(typeof window!=='undefined'){
  window.addEventListener('cdq:access-state-v2527',event=>{if(event.detail!=='ready'&&owner)forget();});
  window.addEventListener('cdq:access-ready',()=>{void ensureCalibrationData();});
  window.addEventListener('online',()=>{if(!window.cdqOfflineProvisionalV3025)void ensureCalibrationData();});
  if(calibrationIdentity().email)void ensureCalibrationData();
}
