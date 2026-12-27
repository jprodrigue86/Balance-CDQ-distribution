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

const wallEmblems3012={
 'Slipknot':[36,12,310,158], 'Lorna Shore':[319,6,406,163],
 'Cannibal Corpse':[771,14,235,168],'In Flames':[1149,4,238,177],
 'Cattle Decapitation':[1383,12,285,171],'Despised Icon':[62,165,231,144],
 'Parkway Drive':[342,167,268,166],'Dying Fetus':[980,198,343,127],
 'Signs of the Swarm':[1365,170,306,146],'Killswitch Engage':[24,296,288,111],
 'Slaughter to Prevail':[316,313,278,149],'Gojira':[626,307,176,154],
 'Whitechapel':[1389,322,280,138],'August Burns Red':[23,416,217,159],
 'Obituary':[281,450,245,160],'Architects':[538,449,300,154],
 'Trivium':[866,453,268,162],'Wage War':[1401,462,247,131],
 'Thy Art Is Murder':[19,574,252,161],'Suicide Silence':[275,591,244,128],
 'Knocked Loose':[543,598,276,110],'Shadow of Intent':[1127,589,232,125],
 'Death':[573,726,213,201]
};
// Skull, links, ruins, eclipse, wings and tree fragments. No font or art downloads.
const wallFragments3012=[
 [999,0,160,156],[702,0,81,155],[578,316,58,119],[792,301,81,172],
 [1332,689,73,124],[512,448,63,58],[877,702,197,88],[6,401,169,60],
 [273,170,85,136],[594,186,70,118],[1306,229,91,137],[8,550,77,53],
 [215,395,109,85],[356,142,231,48],[1156,697,182,79],[397,0,110,70],
 [1440,565,161,79],[593,687,138,70],[1538,0,130,32],[1061,418,303,35],
 [1073,0,86,68],[499,826,86,112],[775,718,104,153],[811,482,67,123],
 [362,815,141,65],[1000,101,140,112],[1523,863,137,78]
];
// Skeletons of the carved capitals, in local lettering units.
const wallStrokes3012={
 A:'093069 1646',B:'090051626344045568596909',C:'6250100108195967',
 D:'09004062674809',E:'60000969 0454',F:'600009 0454',
 G:'611001081959686434',H:'0009 6069 0464',I:'003060 3039 093969',
 J:'006067591908',K:'0009 601406 2469',L:'000969',
 M:'0900346069',N:'09006960',O:'100108195968615010',P:'09005061645505',
 Q:'100108195968615010 3569',R:'09005061635404 3469',S:'6250100113345568591807',
 T:'0060 3039',U:'000719496760',V:'003960',W:'0009356960',
 X:'0069 0960',Y:'003539 6035',Z:'00600969','1':'113039 0969',
 '4':'5059 400666','-':'0464','.':'2829',' ':''
};
const wallRows3012=[
 [5,4,6,5,5,5],[4,6,5,5,6,4],[5,5,4,6,5,5],
 [6,5,5,4,5,5],[5,5,5,6,4,5],[4,5,5,6,5,5]
];

async function wallArt(choice,landscape){
 const atlas=new Image();
 atlas.src='./assets/music-wall-pc-v2521.webp';
 await atlas.decode();
 const canvas=document.createElement('canvas');
 const w=canvas.width=landscape?1672:793,h=canvas.height=landscape?941:1983;
 const c=canvas.getContext('2d',{alpha:false});
 let seed=1227+choice*6301;
 const r=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const pick=a=>a[Math.floor(r()*a.length)];
 c.fillStyle='#030304';c.fillRect(0,0,w,h);
 // Soft edges let decorative cutouts overlap without rectangular tile seams.
 const sprites=new Map();
 function stamp(region,x,y,ww,hh,alpha,edge=0.18,turn=0){
  const [sx,sy,sw,sh]=region;
  let cut=sprites.get(region);
  if(!cut){
  cut=document.createElement('canvas');
  const g=cut.getContext('2d');
  cut.width=sw;cut.height=sh;g.drawImage(atlas,sx,sy,sw,sh,0,0,sw,sh);
  g.globalCompositeOperation='destination-in';
  for(const mask of [g.createLinearGradient(0,0,sw,0),g.createLinearGradient(0,0,0,sh)]){
   mask.addColorStop(0,'transparent');mask.addColorStop(edge,'black');
   mask.addColorStop(1-edge,'black');mask.addColorStop(1,'transparent');
   g.fillStyle=mask;g.fillRect(0,0,sw,sh);
  }
  sprites.set(region,cut);
  }
  c.save();c.translate(x,y);c.rotate(turn);c.globalAlpha=alpha;
  c.drawImage(cut,-ww/2,-hh/2,ww,hh);c.restore();
 }
 const counts=landscape?wallRows3012[choice-1]:[3,2,3,3,2,3,2,3,3,3,3];
 const names=wallBands[choice].split('|');
 let top=0,i=0;
 const rows=counts.map(n=>(n===2?1.24:1)*(.87+.25*r()));
 const sum=rows.reduce((a,b)=>a+b,0),bands=[];
 for(let j=0;j<counts.length;j++){
  const bh=rows[j]*h/sum,row=names.slice(i,i+counts[j]);
  const widths=row.map(name=>Math.min(1.45,.78+name.length*.032)*(.81+.34*r()));
  const total=widths.reduce((a,b)=>a+b,0);
  let left=0;
  for(let k=0;k<row.length;k++){
   const bw=w*widths[k]/total;
   bands.push({name:row[k],x:left+bw/2,y:top+bh*(.46+.08*r()),bw,bh});
   left+=bw;i++;
  }
  top+=bh;
 }
 for(const {x,y,bw,bh} of bands){
  for(const [cx,cy] of [[x-bw/2,y],[x,y-bh/2],[x+bw/2,y+bh/2]]){
   const art=pick(wallFragments3012),height=(.70+r()*.56)*bh;
   stamp(art,cx,cy,Math.min(bw*1.75,height*art[2]/art[3]),height,.81+r()*.19,.18,(r()-.5)*.7);
  }
 }
 // Catenaries sketched in the negative space, with a narrow bevel on each link.
 function chain(x,y,dx,dy,sag){
  let count=Math.ceil(Math.hypot(dx,dy)/17);
  for(let i=0;i<count;i++){
   const t=i/count;
   c.save();c.translate(x+t*dx,y+t*dy+4*t*(1-t)*sag);c.rotate(Math.atan2(dy+4*(1-2*t)*sag,dx));
   c.beginPath();c.ellipse(0,0,11,i%2?3:5,0,0,Math.PI*2);
   for(const [width,color] of [[5,'#020203'],[3.1,'#8d8c90'],[1.58,'#313137']]){
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
   }
   c.restore();
  }
 }
 for(let j=-1;j<6;j++)chain(-10,j*h/5+r()*80,w+20,(r()-.5)*h*.53,90+r()*160);
 for(let j=0;j<4;j++)chain(w*r(),-40,(r()-.5)*w*.75,h+80,(r()-.5)*100);
 // Fine details run between the artists, framing them rather than covering them.
 const ornaments=[0,1,2,3,5,8,10,14,15,16,17,20,21,22,24,25,26];
 let detail=choice;
 for(const {x,y,bw,bh} of bands){
  const art=wallFragments3012[ornaments[detail++%ornaments.length]];
  const k= Math.min(bw*.83/art[2],bh*.86/art[3]);
  stamp(art,x+bw*.5,y,art[2]*k,art[3]*k,1,.14);
  const cross=wallFragments3012[pick([6,7,11,12,13,14,16,17,19,21,24,26])];
  stamp(cross,x,y+bh/2,bw*.74,Math.min(bh*.72,bw*.74*cross[3]/cross[2]),.96,.19);
 }
 function ink(points,width,color){
  c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke();}
  else{c.fillStyle=color;c.fill();}
 }
 function spikes(x,y,dir,length,color,branch){
  const bx=x+(r()-.5)*length*.51,by=y+dir*length;
  ink([x-.61,y,bx,by,x+.61,y],0,color);
  if(branch)ink([x,y,bx*.45+x*.55,by*.45+y*.55,bx+(r()-.5)*6,by-dir*.5,x+.44,y],0,color);
 }
 function lettering(word,width,height,face,red,tilt){
  const metal=c.createLinearGradient(0,-1,0,10);
  const stops=red?['#63161c','#bd3530','#9e2323','#c02725','#74161a']:['#626165','#dbd9d4','#979696','#dedcda','#666565'];
  stops.forEach((color,i)=>metal.addColorStop(i/4,color));
  const gothic=face===0,thorns=face===1,blade=face===2,scratched=face===3;
  const custom=face<4;
  const characters=Array.from(word);
  const step=face===5?11:8.2,sy=height/10,sx=width/(characters.length*step);
  c.save();c.lineJoin='bevel';c.lineCap='square';
  c.transform(sx,0,tilt*sy,sy,-width/2,-height*.45);
  c.fillStyle=metal;
  for(let i=0;i<characters.length;i++){
   const ch=characters[i],edge=!i||i===characters.length-1;
   const near=Math.abs(i/(characters.length-1||1)-.5)*2;
   c.save();c.translate(i*step+1,(r()-.5)*(scratched?2.1:.64));
   if(edge&&custom){c.translate(0,-.6);c.scale(1,1.12);}
   if(blade)c.transform(1,0,-.10,1+.16*near,0,-.54);
   if(scratched)c.rotate((r()-.5)*.31);
   if(custom&&wallStrokes3012[ch]!==undefined){
    const stroke=wallStrokes3012[ch];
    for(const s of stroke.split(' ')){
     if(!s)continue;
     const p=Array.from(s,Number);
     if(thorns||gothic)for(let k=0;k<p.length;k++)p[k]+=(r()-.5)*(thorns?.85:.41);
     const weight=thorns?1.12:blade?1.72:scratched?1.1:1.35;
     ink(p,weight,metal);
     if(blade)ink(p,.44,'#0a0a0a');
     for(let k=0;k<p.length;k+=2){
      const x=p[k],y=p[k+1],dir=y<4?-1:1;
      if((y===0||y>=8)&&!scratched){
       spikes(x,y,dir,1+r()*(thorns?3.75:1.5),metal,thorns);
       if(gothic||thorns)ink([x-2,y-dir*.41,x,y+dir*.77,x+1.64,y-dir*.42],0,metal);
      }
      if(k>1&&scratched)ink([p[k-2]+.57,p[k-1]-1,x+.1,y+dir*1.55],.42,metal);
      if(k>1&&thorns&&r()<.72)spikes((x+p[k-2])/2,(y+p[k-1])/2,dir,2+r()*3.4,metal,true);
     }
    }
    if(edge&&ch!==' '&&ch!=='1')spikes(i?6:0,8,1,blade?4:2.3,metal,false);
    if(thorns)for(let k=0;k<3;k++)spikes(6*r(),r()<.5?1:8,r()<.5?-1:1,1.2+r()*2.8,metal,true);
   }else{
    c.font=face===4?'900 13px sans-serif':face===5?'14px serif':'bold 14px serif';
    const m=Math.max(c.measureText(ch).width,7.1);
    c.scale((step*(face===5?.63:.9))/m,1);
    c.fillText(ch,0,9);
    if(face===4){c.strokeStyle=metal;c.lineWidth=.48;c.strokeText(ch,0,9);}
   }
   c.restore();
  }
  c.restore();
 }
 const styles=[
  [3,4,3,2,4,6,3,0],[2,2,0,6,4,1,5],[4,3,0,4,1,6,5],
  [3,5,4,6,2,0,3],[1,0,1,3,0,1,6],[0,1,6,1,5,6,0]
 ][choice-1];
 for(const [j,{name,x,y,bw,bh}] of bands.entries()){
  const mark=wallEmblems3012[name];
  c.save();c.translate(x,y);c.rotate((r()-.5)*(choice===1?.16:.075));
  c.save();c.scale(bw*.56,bh*.58);
  const dark=c.createRadialGradient(0,0,.18,0,0,1);
  dark.addColorStop(0,'#000');dark.addColorStop(.58,'#010102c4');dark.addColorStop(1,'#01010200');
  c.fillStyle=dark;c.fillRect(-1,-1,2,2);c.restore();
  if(mark){
   const factor=Math.min(bw*.98/mark[2],bh*.976/mark[3]);
   stamp(mark,0,0,mark[2]*factor,mark[3]*factor,1,.085);c.restore();continue;
  }
  let face=pick(styles);
  if(name==='Korn')face=3;
  if(name==='Metallica'||name==='Slayer')face=2;
  const red=(j+choice*2)%17===0;
  const words=name.toUpperCase().split(' ');
  let lines=[words.join(' ')];
  if(words.length>1&&(name.length>=12||(r()<.65&&name.length>=8))){
   let idx=1;
   for(let l=2;l<words.length;l++)if(Math.abs(words.slice(0,l).join(' ').length-name.length/2)<Math.abs(words.slice(0,idx).join(' ').length-name.length/2))idx=l;
   lines=[words.slice(0,idx).join(' '),words.slice(idx).join(' ')];
  }
  const longest=Math.max(...lines.map(line=>line.length));
  let mw=bw*(.72+r()*.115),mh=Math.min(bh*(lines.length===2?.244:face===5?.27:.32+.13*r()),mw*2.84/longest);
  if((face===5||face===6)&&j%3===0&&lines.length===1){
   c.lineWidth=1.3;c.strokeStyle=red?'#922623':'#8a8a89';
   for(const diameter of [.37,.42]){
    c.beginPath();c.arc(0,0,bh*diameter,0,Math.PI*2);c.stroke();
   }
   ink([-bh*.19,bh*.34,0,bh*.56,bh*.19,bh*.34,0,bh*.45],0,c.strokeStyle);
   ink([-bh*.14,-bh*.34,0,-bh*.56,bh*.14,-bh*.34,0,-bh*.45],0,c.strokeStyle);
   c.fillStyle='#030304';c.fillRect(-mw*.49,-mh*.57,mw*.98,mh*1.14);
  }
  const tilt=face===3?-.18:face===4&&r()<.5?-.115:0;
  for(const [line,word] of lines.entries()){
   const wide=mw*Math.min(1,(word.length/longest)**.44);
   c.save();c.translate(0,(line-(lines.length-1)/2)*mh*1.22);
   lettering(word,wide,mh,face,red,tilt);c.restore();
  }
  // Dry-brush wear is confined to the printed area.
  const area=mh*lines.length;
  for(let t=0;t<115;t++){
   const u=(r()-.5)*mw,v=(r()-.5)*area;
   ink([u,v,u+r()*3,v-r()*5,u+r()*4,v+2],0,'#08080ada');
  }
  for(let t=0;t<13;t++){
   const u=(r()-.5)*mw,v=(r()-.5)*area;
   ink([u,v,u+1,v+r()*area*.57,u+2,v],0,'#060606ce');
  }
  c.restore();
 }
 return canvas;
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
 let painted,drawId=0;
 const redraw=()=>{
  const id=++drawId,wide=orientation.matches;
  wallArt(choice,wide).then(sheet=>{
   if(!sheet||id!==drawId||!active()||wide!==orientation.matches)return;
   sheet.style.cssText='display:block;width:100%;height:100%;pointer-events:none';
   el.style.setProperty('background-image','none','important');
   painted?.remove();painted=sheet;el.append(sheet);
  }).catch(()=>{}); // Atlas unavailable: keep the original startup wall.
 };
 const watch=new MutationObserver(()=>{if(!active()||loading.style.display==='none')stopWall();});
 watch.observe(document.documentElement,{attributes:true,attributeFilter:['data-cdq-startup-handed-off']});
 watch.observe(loading,{attributes:true,attributeFilter:['style']});
 stopWall=()=>{
  ++drawId;painted?.remove();painted=null;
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
