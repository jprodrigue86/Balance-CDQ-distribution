// Each account keeps two optional images on this device.
const dbName='cdq-personal-images', slots=['startup','background'];
const urls=new Map(), versions=new Map();
let connection;
function db(){
 if(!connection)connection=new Promise((resolve,reject)=>{
  const request=indexedDB.open(dbName,1);
  request.onupgradeneeded=()=>request.result.createObjectStore('images');
  request.onsuccess=()=>{const database=request.result;database.onversionchange=()=>{database.close();connection=null;};resolve(database);};
  request.onerror=()=>{connection=null;reject(request.error);};
 });
 return connection;
}
async function record(key,change){
 const database=await db(),tx=database.transaction('images',change===undefined?'readonly':'readwrite');
 const store=tx.objectStore('images');
 const req=change===undefined?store.get(key):change===null?store.delete(key):store.put(change,key);
 return new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve(req.result);tx.onabort=tx.onerror=()=>reject(tx.error||Error('Stockage indisponible'));});
}
function keyFor(owner,slot){return dbName+':'+slot+':'+owner;}
function clear(slot){
 const previous=urls.get(slot);
 if(slot==='startup'){
  const el=document.querySelector('#loading .music-wall-image');
  for(const name of ['background-image','background-position','background-size'])el?.style.removeProperty(name);
 } else {
  const style=document.documentElement.style;
  for(const key of ['--cdq-personal-image','--cdq-personal-fit'])style.removeProperty(key);
 }
 if(previous){URL.revokeObjectURL(previous.url);urls.delete(slot);}
}
export async function displayImage(owner,slot){
 const key=selectedImageKey(owner,slot),version=(versions.get(slot)||0)+1;versions.set(slot,version);
 if(slot==='startup'){
  stopWall();
  if(!wallOwnerActive(owner)){clear(slot);return;}
  if(document.querySelector('#loading .music-wall-image')){
   const settings=wallSettings(owner),choice=wallChoice(settings);
   if(settings.mode&&choice!=='photo'){
    clear(slot);
    if(choice)launchWall(owner,settings,choice,version);
    return;
   }
  }
 }
 if(urls.get(slot)?.key===key)return;
 clear(slot);
 if(!owner)return;
 try{
  if(!key||key===keyFor(owner,slot)&&!localStorage.getItem(key))return;
  const saved=await record(key);
  if(slot==="startup"&&!wallOwnerActive(owner)||versions.get(slot)!==version||!(saved?.blob instanceof Blob))return;
  const url=URL.createObjectURL(saved.blob),image='url("'+url+'")',fit=saved.fit==='contain'?'contain':'cover';
  urls.set(slot,{key,url});
  if(slot==='startup'){
   const el=document.querySelector('#loading .music-wall-image');if(!el)return;
   el.style.setProperty('background-image',image,'important');el.style.setProperty('background-size',fit,'important');el.style.setProperty('background-position','center','important');
  }else{
   const style=document.documentElement.style;style.setProperty('--cdq-personal-fit',fit);
   style.setProperty('--cdq-personal-image','linear-gradient(#10131955,#10131955),'+image);
  }
 }catch{}
}
async function prepare(file){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choisissez une image JPEG, PNG ou WebP.');
 const bitmap=await createImageBitmap(file);
 try{
  const ratio=Math.min(1,2048/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Image illisible.')),'image/webp',0.85));
 }finally{bitmap.close();}
}
function element(tag,text){
 const node=document.createElement(tag);
 if(text)node.textContent=text;
 return node;
}
function imageControl(slot,user,owner,selectBackground){
 const title=slot==='startup'?'Écran de démarrage':'Fond de l’application';
 const group=element('fieldset'),preview=element('img'),input=element('input');
 const choose=element('button','Choisir une image'),fit=element('select'),save=element('button','Appliquer');
 const reset=element('button',slot==='startup'?'Rétablir le mur de musique':'Retirer ma photo');
 const status=element('span'),actions=element('div'),fitLabel=element('label','Cadrage ');
 for(const button of [choose,save,reset])button.type='button';
 actions.className='personal-actions';preview.alt='Aperçu · '+title;preview.hidden=true;
 input.type='file';input.accept='image/jpeg,image/png,image/webp';input.hidden=true;input.setAttribute('aria-label',title);
 for(const [value,label] of [['cover','Remplir et centrer'],['contain','Image entière']])fit.add(new Option(label,value));
 fitLabel.append(fit);actions.append(save,reset);status.setAttribute('role','status');
 group.append(element('legend',title),preview,choose,input,status,fitLabel,actions);
 const key=keyFor(user,slot),current=()=>group.isConnected&&owner()===user;
 let saved=null,draft=null,busy=false,revision=0;
 function refresh(){
  const candidate=draft||saved;
  choose.disabled=busy;save.disabled=busy||!candidate||(!draft&&saved.fit===fit.value);
  reset.disabled=busy||!saved;fit.disabled=busy||!candidate;
  preview.style.objectFit=fit.value;
 }
 function show(value){
  if(!value){preview.removeAttribute('src');preview.hidden=true;return;}
  const url=URL.createObjectURL(value.blob);
  // Revoke each decoded preview, including superseded loads.
  const decoded=new Image();
  decoded.onload=()=>{if(current()&&(draft||saved)===value){preview.src=url;preview.hidden=false;preview.decode().catch(()=>{}).finally(()=>URL.revokeObjectURL(url));}else URL.revokeObjectURL(url);};
  decoded.onerror=()=>URL.revokeObjectURL(url);decoded.src=url;
 }
 choose.onclick=()=>input.click();
 input.onchange=async()=>{
  const file=input.files[0];if(!file)return;
  const token=++revision;input.value='';busy=true;refresh();
  try{const blob=await prepare(file);if(!current()||token!==revision)return;
   draft={blob,name:file.name};show(draft);status.textContent=file.name;
  }catch(error){if(current())status.textContent=error.message;}
  finally{if(current()&&token===revision){busy=false;refresh();}}
 };
 fit.onchange=refresh;
 async function commit(remove){
  if(busy||!current())return;
  const value=remove?null:{...(draft||saved),fit:fit.value};
  busy=true;refresh();
  try{
   await record(key,value);
   if(value)localStorage.setItem(key,'1');else localStorage.removeItem(key);
   if(!current())return;
   localStorage.removeItem(profileImageRef(user,slot));saved=value;draft=null;clear(slot);
   if(slot==='background')selectBackground(value?'personal':'current');
   else await displayImage(user,slot);
   if(!current())return;
   window.dispatchEvent(new CustomEvent('cdq:personal-image',{detail:{owner:user,slot}}));
   if(!value){fit.value='cover';show(null);}
   status.textContent=value?'Image enregistrée.':'Image retirée.';
  }catch(e){if(current())status.textContent='Enregistrement impossible. '+e.message;}
  finally{if(current()){busy=false;refresh();}}
 }
 save.onclick=()=>commit(false);reset.onclick=()=>commit(true);
 busy=true;refresh();
 record(key).then(value=>{
  if(!current())return;
  saved=value?.blob instanceof Blob?value:null;
  fit.value=saved?.fit==='contain'?'contain':'cover';show(saved);
  status.textContent=saved?(saved.name||'Image enregistrée sur cet appareil.'):'Aucune image choisie.';
 }).catch(()=>{if(current())status.textContent='Impossible de lire l’image enregistrée.';})
 .finally(()=>{if(current()){busy=false;refresh();}});
 return group;
}
export function mountImages(panel,owner,selectBackground){
 if(!panel)return;
 const user=owner(),existing=panel.querySelector('[data-personal-images]');
 if(existing&&existing.dataset.personalImages===user&&user)return;
 existing?.remove();if(!user)return;
 const section=element('section');section.dataset.personalImages=user;
 section.append(element('h3','Mes images'));
 section.append(imageControl('background',user,owner,selectBackground));
 panel.append(section);
}

// Profile images are immutable copies in the existing IndexedDB images store. Switching
// a theme moves a reference. The technician's editable image remains in its original slot.
function profileImageRef(owner,slot){return 'cdq-personal-profile-active:'+slot+':'+owner;}
function profileImageKey(owner,slot,id){return 'cdq-personal-profile:'+slot+':'+owner+':'+id;}
function profileImageId(value){return typeof value==='string'&&/^[a-f0-9]{64}-(cover|contain)$/.test(value);}
function imagePointer(owner,slot){try{return localStorage.getItem(profileImageRef(owner,slot));}catch{return null;}}
function selectedImageKey(owner,slot){
 const ref=imagePointer(owner,slot);
 return ref==='none'?'':profileImageId(ref)?profileImageKey(owner,slot,ref):keyFor(owner,slot);
}
async function captureImage(owner,slot,explicit){
 if(explicit===null)return null;
 let id=profileImageId(explicit)?explicit:imagePointer(owner,slot);
 if(id==='none'&&slot!=='background')return null;
 if(profileImageId(id)&&await record(profileImageKey(owner,slot,id)))return id;
 if(!localStorage.getItem(keyFor(owner,slot)))return null;
 const value=await record(keyFor(owner,slot));if(!(value?.blob instanceof Blob))return null;
 const digest=await crypto.subtle.digest('SHA-256',await value.blob.arrayBuffer());
 id=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('')+'-'+(value.fit==='contain'?'contain':'cover');
 const target=profileImageKey(owner,slot,id);
 if(!await record(target))await record(target,value);
 return id;
}
function useProfileImages(owner,photos){
 const changed=[];
 if(!owner)return changed;
 for(const slot of slots){
  const property=profileImageRef(owner,slot),id=photos?.[slot];
  const pointer=id===null?'none':profileImageId(id)?id:null;
  if(imagePointer(owner,slot)===pointer)continue;
  if(pointer)localStorage.setItem(property,pointer);else localStorage.removeItem(property);
  clear(slot);changed.push(slot);if(slot==='startup')void displayImage(owner,slot);
 }
 return changed;
}
window.cdqProfileImages=Object.freeze({
 validId:profileImageId,
 async capture(owner,look){
  return {startup:await captureImage(owner,'startup',look.photos?.startup),
    background:look.decor==='personal'?await captureImage(owner,'background',look.photos?.background):null};
 },
 use:useProfileImages,
 hasBackground(owner){return !!owner&&(profileImageId(imagePointer(owner,'background'))||!!localStorage.getItem(keyFor(owner,'background')));},
 async preview(owner,id){
  const key=profileImageId(id)?profileImageKey(owner,'background',id):keyFor(owner,'background');
  const value=await record(key);
  return value?.blob instanceof Blob?{url:URL.createObjectURL(value.blob),fit:value.fit==='contain'?'contain':'cover'}:null;
 }
});

// Startup selection is scoped to the last signed-in technician on this device.
const wallBands=[
 '',
 'The Clash|Ramones|Bad Religion|NOFX|Sex Pistols|Rancid|Green Day|The Offspring|Misfits|Pennywise|Dead Kennedys|Buzzcocks|The Damned|The Exploited|Black Flag|Rise Against|Descendents|Anti-Flag|Social Distortion|Sum 41|Millencolin|Lagwagon|Billy Talent|Propagandhi|Simple Plan|Good Riddance|Bouncing Souls|Flogging Molly|Minor Threat|Streetlight Manifesto',
 'Iron Maiden|Metallica|Megadeth|Slayer|Judas Priest|Black Sabbath|Anthrax|Pantera|Motörhead|Dio|Testament|Exodus|Overkill|Sepultura|Saxon|Helloween|Accept|Kreator|Sodom|Annihilator|Voivod|Razor|D.R.I.|BLS|Mercyful Fate|King Diamond|Venom|Sanctuary|W.A.S.P.|Dark Angel',
 'Hatebreed|Parkway Drive|Knocked Loose|Killswitch Engage|Architects|Converge|August Burns Red|Terror|Agnostic Front|Madball|While She Sleeps|Trivium|Every Time I Die|Bleeding Through|Unearth|Counterparts|The Ghost Inside|Norma Jean|Bury Tomorrow|Comeback Kid|Sick of It All|Stick To Your Guns|Gorilla Biscuits|Code Orange|Biohazard|Spiritbox|Wage War|Poison the Well|Turnstile|Stray From The Path',
 'Korn|Deftones|Slipknot|Linkin Park|System of a Down|Limp Bizkit|Disturbed|Papa Roach|Mudvayne|Static-X|Evanescence|Tool|Incubus|Sevendust|Coal Chamber|Chevelle|P.O.D.|Rage Against The Machine|Faith No More|Godsmack|Stone Sour|Breaking Benjamin|Alien Ant Farm|Three Days Grace|Drowning Pool|Staind|A Perfect Circle|Nonpoint|Filter|Ill Niño',
 'Death|Obituary|Cannibal Corpse|Morbid Angel|Carcass|Lorna Shore|Suicide Silence|Dying Fetus|Whitechapel|Suffocation|Shadow of Intent|Gojira|Cryptopsy|Despised Icon|Slaughter to Prevail|Arch Enemy|Deicide|In Flames|Kataklysm|Nile|Signs of the Swarm|Decapitated|Fit for an Autopsy|Thy Art Is Murder|At the Gates|Aborted|Entombed|Cattle Decapitation|Amon Amarth|Dark Tranquillity',
 'Dimmu Borgir|Emperor|Cradle of Filth|Nightwish|Immortal|Behemoth|Epica|Satyricon|Darkthrone|Within Temptation|Enslaved|Mayhem|Therion|Kamelot|Sirenia|Watain|Septicflesh|Fleshgod Apocalypse|Xandria|Delain|After Forever|Dissection|Rotting Christ|Dark Funeral|Borknagar|Summoning|Bathory|Carach Angren|Windir|Gorgoroth'
];
function wallChoice(config,now=new Date(),random=Math.random){
 const day=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000);
 const pick=n=>config.mode==='daily'?((Math.imul(day,2654435761)^(config.seed|0))>>>0)%n:Math.floor(random()*n);
 const choice=config.mode==='week'?config.week?.[(now.getDay()+6)%7]:
   ['daily','random'].includes(config.mode)?pick(wallBands.length):config.wall;
 return choice==='album'||choice==='photo'||Number.isInteger(choice)&&wallBands[choice]?choice:0;
}
function wallArt(choice,landscape){
 const columns=landscape?6:3,w=columns*240,h=30/columns*112;
 const bands=wallBands[choice].split('|').map((name,i)=>{
  const serif=(i+choice)%3===0,red=(i+choice)%11===3;
  const face=serif?'Georgia,serif':i%2?'Impact,Arial Black,sans-serif':'Arial,sans-serif';
  const x=i%columns*240+120,y=Math.floor(i/columns)*112+56;
  return '<g transform="translate('+x+' '+y+') rotate('+(i*13%7-3)+')">'+
   '<path d="M-99 33L-6 36L0 45L6 36L99 33L0 39Z" fill="#666" opacity=".43"/>'+
   '<text font-family="'+face+'" font-size="'+(i%3===1?55:65)+'" font-weight="900" font-style="'+(i%4===1?'italic':'normal')+'" text-anchor="middle" y="19" textLength="'+(i%3===2?186:213)+'" lengthAdjust="spacingAndGlyphs" fill="'+(red?'#cd2028':'url(#steel)')+'">'+name.toUpperCase()+'</text></g>';
 }).join('');
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none">'+
 '<defs><linearGradient id="steel" x2="0" y2="1"><stop stop-color="#666"/><stop offset=".28" stop-color="#eee"/><stop offset=".49" stop-color="#999"/><stop offset=".56" stop-color="#fff"/><stop offset="1" stop-color="#666"/></linearGradient>'+
 '<pattern id="wear" width="97" height="67" patternUnits="userSpaceOnUse"><path d="M0 60L90 2M47 17L58 59M10 0L3 43M66 20L90 42" stroke="#000" stroke-width="1.5" opacity=".59"/><path d="M12 9L79 31M57 2L23 61" stroke="#bbb" opacity=".12"/></pattern></defs>'+
 '<rect width="100%" height="100%" fill="#08090a"/>'+bands+'<rect width="100%" height="100%" fill="url(#wear)"/></svg>';
 return 'data:image/svg+xml,'+encodeURIComponent(svg);
}
function wallSettings(owner){
 try{return JSON.parse(localStorage.getItem(keyFor(owner,'wall3011')))||{};}catch{return {};}
}
function wallOwnerActive(owner){
 try{return !!owner&&localStorage.getItem('cdqLastUnlockEmailV2511')?.trim().toLowerCase()===owner&&!!localStorage.getItem('cdq_auth_device_token_v2')&&!document.documentElement.hasAttribute('data-cdq-startup-handed-off');}
 catch{return false;}
}
let stopWall=()=>{};
function launchWall(owner,config,choice,version){
 const el=document.querySelector('#loading .music-wall-image'),loading=el?.parentElement;
 if(!el)return;
 const active=()=>versions.get('startup')===version&&wallOwnerActive(owner)&&el.isConnected;
 if(!active())return;
 let timer,url;
 function draw(src,fit){
  el.style.setProperty('background-image','url("'+src+'")','important');
  el.style.setProperty('background-size',fit,'important');
  el.style.setProperty('background-position','center','important');
 }
 const orientation=matchMedia('(orientation:landscape)');
 const redraw=()=>draw(wallArt(choice,orientation.matches),'100% 100%');
 const watch=new MutationObserver(()=>{if(!active()||loading.style.display==='none')stopWall();});
 watch.observe(document.documentElement,{attributes:true,attributeFilter:['data-cdq-startup-handed-off']});
 watch.observe(loading,{attributes:true,attributeFilter:['style']});
 stopWall=()=>{
  clearTimeout(timer);watch.disconnect();orientation.removeEventListener('change',redraw);
  if(url)URL.revokeObjectURL(url);
  stopWall=()=>{};
 };
 if(choice!=='album'){
  redraw();orientation.addEventListener('change',redraw);return;
 }
 // Only a selected local album requires IndexedDB. Never hold the app gate.
 void record(keyFor(owner,'album3011')).then(items=>{
  if(!Array.isArray(items)||!items.length||!active())return;
  let i=config.order==='random'?Math.floor(Math.random()*items.length):0;
  if(config.order==='rotate'||config.order==='slides'){
   const key=keyFor(owner,'cursor3011');
   try{i=(Number(localStorage.getItem(key))>>>0)%items.length;localStorage.setItem(key,String((i+1)%items.length));}catch{}
  }
  function show(){
   if(!active()||loading.style.display==='none')return;
   if(!(items[i] instanceof Blob))return;
   const old=url;url=URL.createObjectURL(items[i]);draw(url,config.fit==='contain'?'contain':'cover');
   if(old)URL.revokeObjectURL(old);
   if(config.order==='slides'&&items.length>1){i=(i+1)%items.length;timer=setTimeout(show,2200);}
  }
  show();
 }).catch(()=>{});
}

export const wallTools3011=Object.freeze({element,record,keyFor,wallChoice,wallArt,wallSettings,selectedImageKey,prepare});
