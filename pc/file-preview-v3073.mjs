// Consultation sur sélection explicite. Aucun transfert, téléchargement,
// lien cliquable, contenu HTML, écriture de fichier ou extraction sur disque.
import {openArchive,readWorkbook,readXlsmValues} from './xlsx-reader-v3070.mjs';

const MiB=1024*1024;
const suffix=name=>/\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase()||'';
const images=['jpg','jpeg','png','webp'];
const texts=['txt','csv','tsv','log','md','json'];
const supported=[...texts,...images,'pdf','xlsx','xlsm','docx'];
const invalid=message=>{throw Object.assign(Error(message),{preview:true});};
const check=(ok,message)=>{if(!ok)invalid(message);};
const tooLarge='Fichier trop volumineux pour cet aperçu.';
const unsupported='Format non pris en charge dans cet aperçu.';
const el=(parent,tag,label,kind)=>{
  const node=document.createElement(tag);
  if(kind)node.className='cdq-offline-sheet-'+kind+'-v2863';
  if(label!=null)node.textContent=label;
  parent.append(node);
  return node;
};
function button(parent,label,fn){
  const b=el(parent,'button',label);
  b.type='button';b.onclick=fn;
  return b;
}

function decode(bytes){
  check(bytes.length<=2*MiB,tooLarge);
  let encoding=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8';
  let text;
  try{text=new TextDecoder(encoding,{fatal:true}).decode(bytes);}
  catch{encoding='windows-1252';text=new TextDecoder(encoding).decode(bytes);}
  check(!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text),'Ce fichier semble binaire.');
  return {text,encoding};
}

// CSV québécois avec décimales à virgule, guillemets et retours dans les
// champs. Les chaînes commençant par = sont toujours du texte.
export function readTable(text,separator){
  const bad='Séparateur ou guillemets invalides. Vérifie le format du tableau.';
  if(!separator){
    const first=text.split(/[\r\n]/,1)[0].replace(/"[^"]*"/g,'');
    const count=c=>first.split(c).length-1;
    separator=[';',',','\t'].sort((a,b)=>count(b)-count(a))[0];
  }
  const rows=[];
  let row=[],value='',quoted=false,endQuote=false,cells=0;
  function field(){
    check(++cells<=60000&&row.length<128&&value.length<=65536,tooLarge);
    row.push(value);value='';endQuote=false;
  }
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){
      if(c!=='"')value+=c;
      else if(text[i+1]==='"'){value+='"';i++;}
      else{quoted=false;endQuote=true;}
    }else if(c===separator)field();
    else if(c==='\n'||c==='\r'){
      if(c==='\r'&&text[i+1]==='\n')i++;
      field();rows.push(row);row=[];
    }else{
      check(!endQuote,bad);
      if(c==='"'){check(!value,bad);quoted=true;}
      else value+=c;
    }
  }
  check(!quoted,bad);
  if(value||row.length||endQuote){field();rows.push(row);}
  return {rows,separator};
}

function dimensions(bytes,type){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const word=offset=>v.getUint16(offset);
  const box=offset=>v.getUint32(offset);
  const le=offset=>v.getUint16(offset,true);
  const trimax=offset=>le(offset)+(bytes[offset+2]<<16);
  if(type==='png'&&box(0)===0x89504e47&&box(4)===0x0d0a1a0a&&box(12)===0x49484452)
    return [box(16),box(20)];
  if(type==='webp'&&box(0)===0x52494646&&box(8)===0x57454250){
    if(box(12)===0x56503858&&!(bytes[20]&2))return [trimax(24)+1,trimax(27)+1];
    if(box(12)===0x56503820&&bytes[23]===0x9d&&word(24)===0x012a)return [le(26)&16383,le(28)&16383];
    if(box(12)===0x5650384c&&bytes[20]===0x2f)return [(le(21)&16383)+1,((v.getUint32(21,true)>>>14)&16383)+1];
  }
  if((type==='jpg'||type==='jpeg')&&word(0)===0xffd8){
    for(let i=2;i+9<bytes.length&&bytes[i]===255;){
      if(bytes[i+1]===255){i++;continue;}
      const marker=bytes[i+1],length=word(i+2);
      if(length<2||marker===0xda||marker===0xd9)break;
      if([0xc0,0xc1,0xc2].includes(marker))return [word(i+7),word(i+5)];
      i+=2+length;
    }
  }
  invalid('Image non reconnue ou incompatible.');
}

async function photo(bytes,type,canvas){
  const [w,h]=dimensions(bytes,type);
  check(w&&h&&w*h<=24000000&&Math.max(w,h)<=12000,tooLarge);
  const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/'+(type==='jpg'?'jpeg':type)}));
  try{
    check(bitmap.width*bitmap.height<=24000000,tooLarge);
    const scale=Math.min(1,2400/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  }finally{bitmap.close();}
}

function failure(e){
  if(e?.preview)return e.message;
  if(e?.code==='XLSX_LIMIT')return tooLarge;
  if(e?.code==='XLSX_CRC')return 'Données abîmées. Vérifie la copie du fichier.';
  if(e?.name==='PasswordException')return 'PDF protégé par mot de passe. Aperçu indisponible.';
  return 'Lecture impossible. Vérifie le format et la copie. Les fichiers chiffrés et les macros ne sont pas pris en charge.';
}

// Uniquement le corps principal WordprocessingML. Aucune résolution des
// relations, aucun objet importé dans la page, aucun lien ni champ exécuté.
async function wordDocument(bytes,live){
  const read=openArchive(bytes);
  const bad='DOCX illisible ou incompatible. Vérifie la copie avec un traitement de texte.';
  async function xml(name,max){
    const size=read.size(name);
    check(size>0,bad);check(size<=max,tooLarge);
    const text=await read(name);
    if(!live())return null;
    check(!/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(text),bad);
    check((text.match(/</g)||[]).length<=40000,tooLarge);
    const doc=new DOMParser().parseFromString(text,'application/xml');
    check(!doc.doctype&&!doc.querySelector('parsererror'),bad);
    return doc.documentElement;
  }
  const types=await xml('[Content_Types].xml',128*1024);
  if(!types)return;
  const entries=Array.from(types.children).filter(n=>n.namespaceURI===types.namespaceURI&&
    n.localName==='Override'&&n.getAttribute('PartName')==='/word/document.xml');
  check(types.namespaceURI==='http://schemas.openxmlformats.org/package/2006/content-types'&&
    types.localName==='Types'&&entries.length===1&&
    entries[0].getAttribute('ContentType')===docxMime+'.main+xml',bad);
  const root=await xml('word/document.xml',2*MiB);
  if(!root)return;
  const ns=root.namespaceURI;
  check(root.localName==='document'&&['http://schemas.openxmlformats.org/wordprocessingml/2006/main',
    'http://purl.oclc.org/ooxml/wordprocessingml/main'].includes(ns),bad);
  const children=n=>Array.from(n.children).filter(x=>x.namespaceURI===ns);
  const child=(n,key)=>n&&children(n).find(x=>x.localName===key);
  const value=n=>n?.getAttributeNS(ns,'val');
  const body=child(root,'body');
  check(body,bad);
  const article=document.createElement('article');
  article.style.cssText='max-width:48rem;margin:auto;padding:12px;font:16px/1.5 system-ui,sans-serif;text-align:left;white-space:pre-wrap;overflow-wrap:anywhere;color:inherit';
  const wrappers=new Set(['sdt','sdtContent','ins','moveTo','smartTag','customXml','hyperlink','fldSimple']);
  let blocks=0,readable=false;
  function render(source,into,level=0){
    check(level<32,tooLarge);
    for(const n of children(source)){
      const tag=n.localName;
      if(wrappers.has(tag)){
        render(n,into,level+1);
      }else if(tag==='p'){
        check(++blocks<=3000,tooLarge);
        const title=/^(?:Title|Titre|Heading)\s*\d*$/i.test(value(child(child(n,'pPr'),'pStyle'))||'');
        const line=el(into,title?'h3':'p');
        line.style.cssText='margin:0 0 .5em;min-height:1em;color:inherit;text-align:left';
        render(n,line,level+1);
        if(line.textContent.trim())readable=true;
      }else if(tag==='r'){
        const parts=children(n),hidden=child(child(n,'rPr'),'vanish');
        if(hidden&&!/^(?:0|false|off)$/i.test(value(hidden)))continue;
        const text=parts.map(part=>{
          switch(part.localName){
            case 't':return part.textContent;
            case 'br':case 'cr':return '\n';
            case 'tab':return '\t';
            default:return '';
          }
        }).join('');
        if(text)into.append(document.createTextNode(text));
      }else if(tag==='tbl'){
        check(++blocks<=3000,tooLarge);
        const wrap=el(into,'div');
        wrap.style.cssText='overflow:auto;margin:.5em 0 1em';
        const table=el(wrap,'table',null,'table');
        table.style.fontSize='15px';
        render(n,el(table,'tbody'),level+1);
      }else if(tag==='tr'&&into.localName==='tbody'){
        check(++blocks<=3000,tooLarge);
        render(n,el(into,'tr'),level+1);
      }else if(tag==='tc'&&into.localName==='tr'){
        check(++blocks<=3000,tooLarge);
        const cell=el(into,'td');
        const span=value(child(child(n,'tcPr'),'gridSpan'));
        if(span&&/^[1-9]\d?$/.test(span))cell.colSpan=Number(span);
        render(n,cell,level+1);
      }
    }
  }
  render(body,article);
  check(readable,'Aucun texte lisible dans le corps du document. Ouvre l’original avec un traitement de texte.');
  return article;
}

const docxMime='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export function openPreview({current,xlsmOnly=false,docxOnly=false,pdfOnly=false,file:source}){
  const id='cdq-file-preview-3073',session=window.cdqAppSessionV2661?.id;
  const grant=()=>window.cdqDriveEntryV2632?.offlineGrantV3025?.();
  const access=grant();
  if(pdfOnly&&!source)return false;
  if(typeof current!=='function'||!current()||!access||document.getElementById(id))return false;
  const dialog=el(document.body,'dialog',null,'overlay');
  dialog.id=id;
  dialog.setAttribute('aria-label',pdfOnly?'Visualiser le PDF':'Aperçu local');
  Object.assign(dialog.style,{width:'100%',height:'100%',maxWidth:'100%',maxHeight:'100%',border:'0',margin:'0'});
  const panel=el(dialog,'section',null,'panel');
  const head=el(panel,'header',null,'header');
  const title=el(head,'div','Aperçu sur cet appareil','title');
  const actions=el(panel,'div');
  actions.className='cdq-sheet-actions-3065';
  if(pdfOnly)actions.style.display='none';
  const pick=el(actions,'input');
  pick.type='file';
  const xlsmMime='application/vnd.ms-excel.sheet.macroEnabled.12';
  pick.accept=docxOnly?'.docx,'+docxMime:xlsmOnly?'.xlsm,'+xlsmMime:['zip',...supported].map(k=>'.'+k).join(',')+
    ',application/zip,application/x-zip-compressed,text/plain,text/csv,text/tab-separated-values,image/jpeg,image/png,image/webp,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,'+xlsmMime+','+docxMime;
  pick.hidden=true;
  const select=button(actions,docxOnly?'Choisir un fichier DOCX':xlsmOnly?'Choisir un fichier XLSM':'Choisir un fichier',()=>{if(valid())pick.click();});
  const back=button(actions,'Retour au ZIP',()=>{if(valid())list();});
  const note=el(panel,'p',docxOnly?
    'Sélectionne un DOCX de cet appareil pour lire les paragraphes et tableaux sans envoi.':xlsmOnly?
    'Sélectionne la copie .xlsm téléchargée sur cet appareil. Lecture seule, sans envoi ni exécution de macros.':
    'ZIP, PDF, DOCX, photo JPEG, PNG ou WebP, CSV, TSV, texte, XLSX ou XLSM. Choisis un fichier déjà téléchargé. XLSX ouvre le lecteur de copies. Autres formats en lecture seule, sans envoi.','notice');
  note.setAttribute('role','status');
  const options=el(panel,'div');
  const area=el(panel,'div',null,'content');
  const pages=el(panel,'div',null,'pages');
  pages.style.display='none';
  back.style.display='none';
  const events=new AbortController();
  let revision=0,zip=null,task=null,member=false;
  const timer=setInterval(valid,1000);

  function release(){
    revision++;
    if(task){task.destroy().catch(()=>{});task=null;}
    area.replaceChildren();area.scrollTop=area.scrollLeft=0;
    options.replaceChildren();pages.replaceChildren();pages.style.display='none';
  }
  function close(){
    if(events.signal.aborted)return;
    events.abort();clearInterval(timer);zip=null;release();
    if(dialog.open)dialog.close();
    dialog.replaceChildren();dialog.remove();
  }
  function valid(){
    try{
      if(dialog.open&&dialog.isConnected&&session===window.cdqAppSessionV2661?.id&&
         grant()===access&&current())return true;
    }catch{}
    close();return false;
  }
  function start(name,inside){
    release();
    member=inside;back.style.display=inside?'':'none';
    title.textContent=name;title.title=name;
    note.textContent='Lecture…';
    const ticket=revision;
    return ()=>ticket===revision&&valid();
  }
  function fail(error){
    release();note.textContent=failure(error);
  }
  function list(){
    if(!zip)return;
    const live=start(zip.name,false);
    note.textContent=zip.names.length+' fichier(s) · lecture seule, sans extraction. Les formats non pris en charge restent dans le ZIP.';
    const items=el(area,'div');
    items.className='cdq-sheet-actions-3065';
    Object.assign(items.style,{display:'grid',gridTemplateColumns:'minmax(0,1fr)',padding:'8px'});
    for(const name of zip.names){
      const type=suffix(name),large=zip.read.size(name)>8*MiB;
      const reason=large?'Plus de 8 Mo':!supported.includes(type)?'Sans aperçu':'';
      const label=name+(reason?' · '+reason:'');
      const node=reason?el(items,'span',label):button(items,name,async()=>{
        if(!live())return;
        zip.scroll=area.scrollTop;
        const {data}=zip;
        const active=start(name,true);
        try{
          // Une lecture par sélection. Le budget de décompression ne doit pas
          // s'épuiser lorsqu'une même photo est rouverte plusieurs fois.
          const bytes=await openArchive(data).bytes(name);
          if(active())await preview(bytes,type,active);
        }catch(e){if(active())fail(e);}
      });
      Object.assign(node.style,{overflowWrap:'anywhere',textAlign:'left',padding:'7px',whiteSpace:'normal',minWidth:'0'});
    }
    area.scrollTop=zip.scroll;
  }
  function archive(data,name){
    const read=openArchive(data), names=read.names.filter(n=>!n.endsWith('/'));
    check(names.length>0,'Ce ZIP ne contient aucun fichier.');
    check(names.length<=512&&names.reduce((n,k)=>n+read.size(k),0)<=24*MiB,tooLarge);
    check(names.every(k=>!/[\\:\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(k)&&!k.split('/').some(p=>!p||p==='.')),
      'Ce ZIP contient des noms de fichiers incompatibles.');
    zip={data,name,read,names,scroll:0};list();
  }
  function paging(count,draw,live){
    pages.replaceChildren();
    pages.style.display=count>1?'flex':'none';
    let index=0,busy=false;
    const prev=button(pages,'Précédent',()=>show(index-1));
    const page=el(pages,'span');
    const next=button(pages,'Suivant',()=>show(index+1));
    async function show(i){
      if(!live()||busy||i<0||i>=count)return;
      busy=prev.disabled=next.disabled=true;
      index=i;page.textContent=(i+1)+' / '+count;
      area.scrollTop=area.scrollLeft=0;
      try{await draw(i);}
      catch(e){if(live())fail(e);}
      finally{busy=false;prev.disabled=i===0;next.disabled=i===count-1;}
    }
    show(0);
  }
  function table(rows,live){
    area.replaceChildren();
    if(!rows.length){el(area,'p','Tableau vide.');pages.style.display='none';return;}
    paging(Math.ceil(rows.length/50),i=>{
      area.replaceChildren();
      const body=el(el(area,'table',null,'table'),'tbody');
      rows.slice(i*50,i*50+50).forEach((values,r)=>{
        const row=el(body,'tr');
        el(row,'th',r+1+i*50).scope='row';
        for(const cell of values)el(row,'td',cell);
      });
    },live);
  }
  function chooser(title,items){
    const label=el(options,'label',title+' ');
    const input=el(label,'select');
    input.style.cssText='max-width:100%;min-height:36px;font:inherit;color:inherit;background:#152129';
    for(const [value,text] of items)el(input,'option',text).value=value;
    return input;
  }
  function csv(text,type,encoding,live){
    const choice=chooser('Séparateur',[[';','Point-virgule'],[',','Virgule'],['\t','Tabulation']]);
    function draw(separator){
      if(!live())return;
      area.replaceChildren();pages.replaceChildren();pages.style.display='none';
      try{
        const result=readTable(text,separator);
        choice.value=result.separator;
        note.textContent=result.rows.length+' ligne(s) · '+encoding+' · lecture seule. Les formules sont affichées comme texte.';
        table(result.rows,live);
      }catch(e){note.textContent=failure(e);}
    }
    choice.onchange=()=>draw(choice.value);
    draw(type==='tsv'?'\t':undefined);
  }
  function canvas(){
    area.replaceChildren();
    const image=el(area,'canvas');
    image.setAttribute('role','img');
    image.setAttribute('aria-label',title.textContent);
    image.style.cssText='display:block;max-width:100%;height:auto;margin:auto';
    const zoom=button(options,'Agrandir',()=>{
      const fit=image.style.maxWidth!=='none';
      image.style.maxWidth=fit?'none':'100%';
      zoom.textContent=fit?'Ajuster à la largeur':'Agrandir';
    });
    zoom.style.cssText='min-height:36px;font:inherit;color:inherit;background:#152129';
    return image;
  }
  async function pdf(bytes,live){
    check(String.fromCharCode(...bytes.subarray(0,5))==='%PDF-','Ce fichier ne commence pas par une signature PDF.');
    const api=await import('./vendor/pdfjs-6.3.289/build/pdf.mjs');
    if(!live())return;
    const assets=new URL('./vendor/pdfjs-6.3.289/',import.meta.url).href;
    api.GlobalWorkerOptions.workerSrc=assets+'build/pdf.worker.mjs';
    // PDF.js peut transférer le tampon au worker. Lui céder seulement une
    // copie pour ne pas détacher toute l'archive d'origine.
    task=api.getDocument({data:bytes.slice(),isEvalSupported:false,enableXfa:false,
      maxImageSize:24000000,standardFontDataUrl:assets+'standard_fonts/',
      cMapUrl:assets+'cmaps/',cMapPacked:true,wasmUrl:assets+'wasm/'});
    const doc=await task.promise;
    if(!live())return;
    note.textContent='Aperçu PDF en lecture seule. Les liens et les actions sont désactivés.';
    const image=canvas();
    paging(doc.numPages,async i=>{
      const page=await doc.getPage(i+1);
      if(!live())return;
      const v=page.getViewport({scale:1});
      const scale=Math.min(2,2400/Math.max(v.width,v.height));
      const viewport=page.getViewport({scale});
      image.width=Math.ceil(viewport.width);image.height=Math.ceil(viewport.height);
      await page.render({canvas:image,viewport}).promise;
      page.cleanup();
    },live);
  }
  async function preview(bytes,type,live){
    note.textContent='Copie locale · lecture seule. Aucun envoi à CDQ Drive.';
    if(type==='docx'){
      const article=await wordDocument(bytes,live);
      if(!article||!live())return;
      note.textContent='DOCX en lecture seule · paragraphes et tableaux du corps. Mise en page simplifiée, sans images, en-têtes ni pieds de page. Liens inactifs.';
      area.append(article);
      return;
    }
    if(type==='pdf')return pdf(bytes,live);
    if(images.includes(type))return photo(bytes,type,canvas());
    if(type==='xlsx'||type==='xlsm'){
      const book=await (type==='xlsm'?readXlsmValues(bytes):readWorkbook(bytes));
      if(!live())return;
      const sheets=book.sheets.filter(s=>!s.hidden);
      const choice=chooser('Feuille',sheets.map((s,i)=>[i,s.title]));
      note.textContent=type==='xlsm'?
        'Copie XLSM en lecture seule. Cellule, valeur enregistrée et formule en texte. Sans recalcul ni exécution de macros. Seules les feuilles visibles sont affichées.':
        'Cellule, valeur enregistrée et formule. Aucun recalcul. Pour modifier une copie, utilise « Rouvrir une copie XLSX ».';
      choice.onchange=()=>{
        if(!live())return;
        const cells=sheets[Number(choice.value)].rows.flatMap(r=>r.cells);
        table(cells.map(c=>[c.address,c.hasFormula&&!c.cached?'À recalculer':c.value,c.hasFormula?'='+(c.formula||'…'):'']),live);
      };
      choice.onchange();return;
    }
    check(texts.includes(type),unsupported);
    const {text,encoding}=decode(bytes);
    if(type==='csv'||type==='tsv')return csv(text,type,encoding,live);
    note.textContent='Texte · '+encoding+' · lecture seule.';
    el(area,'pre',text).style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;margin:10px;color:inherit';
  }
  pick.onchange=()=>{
    const file=pick.files?.[0];pick.value='';
    display(file);
  };
  async function display(file){
    if(!file||!valid())return;
    zip=null;
    const live=start(file.name,false),type=suffix(file.name);
    try{
      if(pdfOnly)check(type==='pdf','Un document PDF est requis.');
      if(docxOnly)check(type==='docx','Sélectionne un fichier .docx sans le renommer.');
      if(xlsmOnly)check(type==='xlsm','Sélectionne un fichier .xlsm sans le renommer.');
      check(type==='zip'||supported.includes(type),unsupported);
      check(file.size<=16*MiB,'Sélectionne un fichier de 16 Mo ou moins.');
      if(type==='xlsx'&&!source&&!docxOnly&&!xlsmOnly&&!pdfOnly){
        const {openLocalWorkbook}=await import('./sheet-launcher-v2526.mjs');
        if(!live())return;
        if(openLocalWorkbook({current,initialFile:file,allowChanges:!!access.canWrite&&!access.provisionalV3042})){
          close();
          return;
        }
      }
      const bytes=new Uint8Array(await file.arrayBuffer());
      if(!live())return;
      if(type==='zip')archive(bytes,file.name);
      else await preview(bytes,type,live);
    }catch(e){if(live())fail(e);}
  }
  const closeButton=button(head,'Fermer',close);
  dialog.addEventListener('cancel',e=>{
    e.preventDefault();
    if(member&&valid())list();else close();
  });
  dialog.addEventListener('close',close);
  for(const name of ['pagehide','cdq:drive-cleared-v2632'])
    window.addEventListener(name,close,{signal:events.signal});
  for(const name of ['focus','pageshow','cdq:access-state-v2527','cdq:drive-ready-v2632'])
    window.addEventListener(name,valid,{signal:events.signal});
  document.addEventListener('visibilitychange',valid,{signal:events.signal});
  try{dialog.showModal();(pdfOnly?closeButton:select).focus();}catch(error){close();throw error;}
  if((docxOnly||pdfOnly)&&source)display(source);
  return true;
}
