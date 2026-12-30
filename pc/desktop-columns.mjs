import {mesureListe3088} from './balance-list-index-v2751.mjs';
const columns = [
  ['name','Nom'], ['make','Indicateur'], ['model','Modèle'], ['capacity','Capacité'],
  ['division','Division'], ['modified','Modifié'], ['type','Type']
];
const words = new Intl.Collator('fr-CA',{numeric:true,sensitivity:'base'});
const mass = {mg:0.001,g:1,kg:1000,t:1000000,oz:28.349523125,lb:453.59237,lbs:453.59237,'ton (us)':907184.74};
function sortableValue(key,value) {
  if (!value) return null;
  if (key==='modified') {
    const time=Date.parse(value);
    return Number.isFinite(time)?time:null;
  }
  if (key==='capacity'||key==='division') {
    const m=value.trim().replace(/[\u00a0\u202f]/g,' ').match(/^(\d(?:[\d ]*\d)?(?:[,.]\d+)?)\s*(mg|g|kg|t|oz|lbs?|ton \(us\))$/i);
    return m?Number(m[1].replace(/ /g,'').replace(',','.'))*mass[m[2].toLowerCase()]:null;
  }
  return value;
}
function placeCell(row,key,value) {
  let cell=row.querySelector(':scope > [data-cdq-column="'+key+'"]');
  if (!cell) {
    cell=document.createElement('span');
    cell.dataset.cdqColumn=key;
    row.append(cell);
  }
  if (cell.textContent!==value) cell.textContent=value;
  cell.title=value;
}
export function decorateRow(row) {
  const file=row.cdqDesktopSourceFile;
  const client=typeof compagnieSelectionnee==='undefined'?'':String(compagnieSelectionnee||'');
  const details=file&&client?window.cdqBalanceListV2638?.desktopColumns?.(file,client):null;
  const info={make:details?.make||'',model:details?.model||'',capacity:mesureListe3088(details?.capacity??''),division:mesureListe3088(details?.division??'')};
  if(row.classList.contains('file-row')) {
    for(const [key,v] of Object.entries(info))placeCell(row,key,v);
    return {name:row.dataset.fileName||'',...info,modified:row.dataset.fileDate||'',type:row.querySelector('.cdq-pc-file-type')?.textContent||row.dataset.fileType||''};
  }
  placeCell(row,'type','Dossier');
  const modified=Date.parse(row.dataset.fileDate||'');
  placeCell(row,'modified',Number.isFinite(modified)?new Intl.DateTimeFormat('fr-CA',{day:'numeric',month:'short',year:'numeric'}).format(modified):'');

  return {name:(row.querySelector('.folder-name-text')?.textContent||'').replace(/^📁\s*/,''),modified:row.dataset.fileDate||'',type:'Dossier'};
}
let key='',direction=1,pending=false;
const rowSelector='.file-row,.folder,.cdq-desktop-folder-row';
function rowsIn(parent) {
  return [...parent.children].filter(el=>el.matches(rowSelector)).map(node=>({node,row:node.matches('.folder')?node.querySelector(':scope > .folder-header'):node})).filter(x=>x.row);
}
function render() {
  pending=false;
  const box=document.querySelector('#filesContainer'),header=document.querySelector('#cdqPcFileColumns');
  if(!box||!header)return;
  const hasClient=typeof compagnieSelectionnee!=='undefined'&&!!compagnieSelectionnee;
  for(const id of ['clientPhotoButton','clientNoteButton']){
    const button=document.getElementById(id);
    if(button)button.setAttribute('aria-disabled',String(!hasClient||button.disabled));
  }
  const cs=getComputedStyle(box);
  const gutter=Math.max(0,box.offsetWidth-box.clientWidth-parseFloat(cs.borderLeftWidth||0)-parseFloat(cs.borderRightWidth||0));
  header.style.setProperty('--cdq-list-gutter',gutter+'px');
  if(!header.hasAttribute('data-cdq-sortable')) {
    header.dataset.cdqSortable='';
    header.removeAttribute('aria-hidden');
    header.replaceChildren();
    for(const [k,label] of columns) {
      const b=document.createElement('button');
      b.type='button';b.textContent=label;b.dataset.cdqColumn=k;
      b.onclick=()=>{direction=key===k?-direction:1;key=k;render();};
      header.append(b);
    }
  }
  const reference=Array.from(box.querySelectorAll('.file-row,.folder-header')).find(row=>row.getClientRects().length);
  if(reference){
    const layout=getComputedStyle(reference);
    header.style.setProperty('grid-template-columns',layout.gridTemplateColumns,'important');
    header.style.setProperty('column-gap',layout.columnGap,'important');
  }else{
    header.style.removeProperty('grid-template-columns');
    header.style.removeProperty('column-gap');
  }
  for(const b of header.querySelectorAll('button')) {
    const selected=b.dataset.cdqColumn===key;
    b.dataset.sort=selected?(direction===1?'asc':'desc'):'';
    b.setAttribute('aria-label',b.textContent+(selected?(direction===1?', ordre croissant':', ordre décroissant'):'')+', trier');
  }
  for(const parent of [box,...box.querySelectorAll('.folder-content')]) {
    const items=rowsIn(parent);
    for(const item of items)item.values=decorateRow(item.row);
    const sorted=items.slice().sort((a,b)=>{
      const group=Number(a.node.matches('.file-row'))-Number(b.node.matches('.file-row'));
      if(group||!key)return group;
      const x=sortableValue(key,a.values[key]),y=sortableValue(key,b.values[key]);
      if(x===null||y===null)return Number(x===null)-Number(y===null);
      return direction*(typeof x==='number'?x-y:words.compare(x,y));
    });
    if(items.every((v,i)=>v===sorted[i]))continue;
    const focus40=parent.contains(document.activeElement)?document.activeElement:null;
    const markers=items.map(({node})=>{const marker=document.createComment('');node.before(marker);return marker;});
    for(const [i,item] of sorted.entries())markers[i].replaceWith(item.node);
    if(focus40?.isConnected&&focus40!==document.activeElement)focus40.focus({preventScroll:true});
  }
}
export function scheduleColumns(){
  if(!pending){pending=true;requestAnimationFrame(render);}
}
document.addEventListener('click',event=>{
  const button=event.target.closest?.('#clientPhotoButton,#clientNoteButton');
  if(button&&(typeof compagnieSelectionnee==='undefined'||!compagnieSelectionnee)){
    event.preventDefault();event.stopImmediatePropagation();
  }
},true);
window.cdqDesktopColumns={scheduleColumns};
for(const event of ['cdq:client-content-ready-v2745','cdq:client-changed','cdq:balance-list-rows-v2730','resize','focus'])window.addEventListener(event,scheduleColumns);
scheduleColumns();
