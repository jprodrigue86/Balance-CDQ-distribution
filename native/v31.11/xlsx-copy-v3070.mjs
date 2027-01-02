// Une copie locale explicite. Jamais de modification d'un instantané Drive.
import {openArchive,readWorkbook,crc32,mergePlan,columnLabel} from './xlsx-reader-v3070.mjs';

const requireSimple = ok => {if (!ok) throw Error('XLSX_COMPLEX');};
const children = (n,name) => [...n.children].filter(c=>c.localName===name);
const descendants = (n,name) => [...n.getElementsByTagNameNS('*',name)];
const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// Archive ZIP sans compression, lisible également hors connexion.
async function pack(parts) {
  const enc = new TextEncoder(), body = [], index = [];
  let size = 0, offset = 0;
  for (const [path,xml] of parts) {
    const name = enc.encode(path), bytes = xml instanceof Uint8Array?xml:enc.encode(xml);
    const header = new Uint8Array(30), h = new DataView(header.buffer);
    h.setUint32(0,0x04034b50,true);
    h.setUint16(4,20,true);
    h.setUint16(6,0x800,true);
    h.setUint16(12,33,true);
    h.setUint32(14,crc32(bytes),true);
    h.setUint32(18,bytes.length,true);
    h.setUint32(22,bytes.length,true);
    h.setUint16(26,name.length,true);
    const record = new Uint8Array(46), central = new DataView(record.buffer);
    central.setUint32(0,0x02014b50,true);
    central.setUint16(4,20,true);
    record.set(header.subarray(4),6);
    central.setUint32(42,offset,true);
    body.push(header,name,bytes);
    index.push(record,name);
    offset += header.length+name.length+bytes.length;
    size += record.length+name.length;
    requireSimple(size+offset+22<=16*1024*1024);
  }
  const end = new Uint8Array(22), e = new DataView(end.buffer);
  e.setUint32(0,0x06054b50,true);
  e.setUint16(8,parts.size,true);
  e.setUint16(10,parts.size,true);
  e.setUint32(12,size,true);
  e.setUint32(16,offset,true);
  return new Uint8Array(await new Blob([...body,...index,end]).arrayBuffer());
}

function source(c) {
  if (c.hasFormula || c.runs || c.locked) return null;
  if (c.blank) return '';
  if (c.time) return c.value;
  if (c.fixed && /^-?\d+(\.\d+)?$/.test(c.raw)) return c.raw.replace('.',',');
  if (c.type==='b') return /^[01]$/.test(c.raw)?c.raw:null;
  // Les anciens exports écrivent parfois 17.0 pour 17. Ne pas étendre
  // cette exception aux dates, aux pourcentages ou aux numéros formatés.
  if (c.type==='n') return /^-?\d+(\.\d+)?$/.test(c.raw) &&
    (c.raw===c.value || c.raw.replace(/\.0+$/,'')===c.value)?c.value:null;
  return ['s','str','inlineStr'].includes(c.type) && !/[\r\n]/.test(c.value)?c.value:null;
}
function normalized(c,value) {
  requireSimple(source(c)!==null && typeof value==='string' && value.length<=32767 &&
    !/[\x00-\x08\x0a-\x1f\ufffe\uffff]|_x[0-9a-f]{4}_/i.test(value));
  if (c.type==='b') requireSimple(/^[01]$/.test(value));
  if (c.blank || c.type!=='n') return value;
  if (c.time) {
    // « 18 » signifie 18 h, et non dix-huit jours. Écrire une fraction de jour.
    const match=/^(\d{1,2})(?:\s*(?::|h)\s*(\d{2})(?::(\d{2}))?|\s*h)?$/i.exec(value.trim());
    requireSimple(match && +match[1]<24 && +(match[2]||0)<60 && +(match[3]||0)<60);
    return String((+match[1]*3600 + +(match[2]||0)*60 + +(match[3]||0))/86400);
  }
  const number = value.trim().replace(',','.');
  requireSimple(/^-?(0|[1-9]\d*)(\.\d+)?$/.test(number) && number.replace(/\D/g,'').length<=15);
  return number;
}
function key(sheet,c) {return sheet.file+'#'+c.address;}

// Certaines feuilles ont des cases à cocher Excel avec une liste de deux
// valeurs. Ne permettre que les plages dont chaque cellule est un booléen
// explicite. La copie gardera la validation XML et le type b (0 ou 1).
function checkBooleanLists(doc) {
  const groups=descendants(doc,'dataValidations'),rules=descendants(doc,'dataValidation');
  if(!groups.length&&!rules.length)return;
  const group=groups[0];
  requireSimple(groups.length===1 && group.parentNode===doc.documentElement &&
    group.namespaceURI===doc.documentElement.namespaceURI && rules.length>0 &&
    group.childElementCount===rules.length && rules.length===Number(group.getAttribute('count')));
  const allowed=new Set();
  for(const cell of descendants(doc,'c')){
    const v=children(cell,'v')[0];
    if(cell.getAttribute('t')==='b' && cell.childElementCount===1 && v && /^[01]$/.test(v.textContent))
      allowed.add(cell.getAttribute('r'));
  }
  const coord=ref=>{
    const m=/^([A-Z]{1,3})([1-9]\d{0,6})$/.exec(ref);
    requireSimple(m);
    return [Array.from(m[1]).reduce((v,c)=>v*26+c.charCodeAt(0)-64,0),Number(m[2])];
  };
  for(const rule of rules){
    const f=children(rule,'formula1')[0];
    requireSimple(rule.parentNode===group && rule.namespaceURI===group.namespaceURI &&
      rule.getAttribute('type')==='list' && rule.childElementCount===1 &&
      f && !f.childElementCount && f.namespaceURI===group.namespaceURI &&
      /^"(?:TRUE,FALSE|FALSE,TRUE)"$/.test(f.textContent));
    for(const range of (rule.getAttribute('sqref')||'').trim().split(/\s+/)){
      const [start,stop=start,...more]=range.split(':');
      const [x,y]=coord(start),[u,v]=coord(stop);
      requireSimple(!more.length && x<=u && y<=v && (u-x+1)*(v-y+1)<=allowed.size);
      for(let i=x;i<=u;i++)for(let j=y;j<=v;j++)requireSimple(allowed.delete(columnLabel(i)+j));
    }
  }
}

async function contents(bytes) {
  const read = openArchive(bytes), parts = new Map();
  for (const name of read.names) {
    if (name.endsWith('/')) continue;
    if(/^xl\/media\/[\w.-]+\.(?:png|jpe?g)$/i.test(name)){
      const image=await read.bytes(name);
      requireSimple(image[0]===137&&image[1]===80&&image[2]===78&&image[3]===71||image[0]===255&&image[1]===216);
      parts.set(name,image);continue;
    }
    requireSimple(/^(?:\[Content_Types\]\.xml|_rels\/\.rels|docProps\/\w+\.xml|xl\/(?:drawings\/[\w.-]+\.xml|(?:worksheets|drawings)\/_rels\/[\w.-]+\.xml\.rels|_rels\/workbook\.xml\.rels|workbook\.xml|worksheets\/[\w.-]+\.xml|theme\/[\w.-]+\.xml|styles\.xml|sharedStrings\.xml|calcChain\.xml))$/.test(name));
    const text = await read(name);
    requireSimple(!/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet|digital-signature|TargetMode\s*=\s*["']External/i.test(text));
    const doc = new DOMParser().parseFromString(text,'application/xml');
    requireSimple(!doc.querySelector('parsererror') && !doc.doctype);
    if (name.endsWith('.rels')) {
      for (const rel of descendants(doc,'Relationship'))
        requireSimple(!rel.hasAttribute('TargetMode') && !/^[a-z]+:|^\/\//i.test(rel.getAttribute('Target')));
    }
    if (name==='xl/workbook.xml' || name.startsWith('xl/worksheets/')) {
      for (const tag of ['sheetProtection','workbookProtection','protectedRanges','fileSharing','externalReferences'])
        requireSimple(!doc.getElementsByTagNameNS('*',tag).length);
      if(name==='xl/workbook.xml')requireSimple(!descendants(doc,'dataValidations').length);
      else checkBooleanLists(doc);
      for (const formula of descendants(doc,'f')) requireSimple(!formula.hasAttribute('ref') && ['normal',null].includes(formula.getAttribute('t')));
    }
    if (name.startsWith('xl/drawings/')) {
      requireSimple(!descendants(doc,'graphicFrame').length && !descendants(doc,'oleObject').length && !descendants(doc,'hlinkClick').length);
    }
    if (name.startsWith('xl/worksheets/')&&descendants(doc,'mergeCells').length) {
      const {spans,covered}=mergePlan(doc),anchors=new Set();
      for(const cell of descendants(doc,'c')){
        const ref=/^([A-Z]{1,3})(\d+)$/.exec(cell.getAttribute('r'));
        requireSimple(ref);
        const x=Array.from(ref[1]).reduce((n,k)=>n*26+k.charCodeAt(0)-64,0),id=x+','+ref[2];
        if(spans.has(id))anchors.add(id);
        if(covered.has(id))requireSimple(cell.childElementCount===0);
      }
      requireSimple(spans.size>0&&spans.size===anchors.size);
    }
    // Les titres enrichis restent intacts. Le lecteur les identifie et
    // source() les exclut de la saisie et de la réécriture de la copie.
    parts.set(name,text);
  }
  return parts;
}

function writtenCell(c,value) {
  const raw=normalized(c,value);
  if(c.type==='b')return {type:'b',raw};
  if(c.type==='n'){
    if(!c.blank)return {type:'n',raw};
    // Un numéro de série tel que 00123 ou un entier de plus de 15 chiffres
    // reste du texte. Une virgule décimale simple devient un nombre OOXML.
    if(/^-?(0|[1-9]\d*)([.,]\d+)?$/.test(raw)&&raw.replace(/\D/g,'').length<=15)
      return {type:'n',raw:raw.replace(',','.')};
  }
  return {type:'inlineStr',raw};
}
async function change(parts,book,edits,blanks) {
  const output = new Map(parts), expected = new Map(), parser = new DOMParser();
  const serialize = doc=>new XMLSerializer().serializeToString(doc);
  for (const sheet of book.sheets) {
    const doc = parser.parseFromString(parts.get(sheet.file),'application/xml');
    const ns = doc.documentElement.namespaceURI;
    const cells = new Map();
    for (const node of descendants(doc,'c')) {
      const ref = node.getAttribute('r');
      if (ref) {requireSimple(!cells.has(ref));cells.set(ref,node);}
      if (children(node,'f').length) for (const cache of children(node,'v')) cache.remove();
    }
    const fields=sheet.rows.flatMap(r=>r.cells);
    for(const c of blanks.get(sheet)?.values()||[])fields.push(c);
    for (const c of fields) {
      const id = key(sheet,c);
      if (!edits.has(id)) continue;
      const node = cells.get(c.address);
      requireSimple(!sheet.hidden && node && !children(node,'f').length &&
        !node.hasAttribute('cm') && !node.hasAttribute('vm') &&
        [...node.children].every(n=>['v','is'].includes(n.localName)));
      requireSimple(!descendants(node,'r').length);
      if(c.blank)requireSimple(node.hasAttribute('s')&&(!node.childElementCount||
        (node.childElementCount===1&&children(node,'v')[0]?.textContent==='')));
      const value = writtenCell(c,edits.get(id));
      expected.set(id,value);
      if (value.type==='n'||value.type==='b') {
        const v = doc.createElementNS(ns,'v');
        v.textContent = value.raw;
        node.replaceChildren(v);
      } else {
        const inline = doc.createElementNS(ns,'is'), t = doc.createElementNS(ns,'t');
        t.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');
        t.textContent = value.raw;
        inline.append(t);
        node.setAttribute('t','inlineStr');
        node.replaceChildren(inline);
      }
    }
    output.set(sheet.file,serialize(doc));
  }
  requireSimple(expected.size>0 && edits.size===expected.size);
  const path = 'xl/workbook.xml', doc = parser.parseFromString(parts.get(path),'application/xml');
  const root = doc.documentElement;
  let calc = children(root,'calcPr')[0];
  if (!calc) {
    calc = doc.createElementNS(root.namespaceURI,'calcPr');
    const next = [...root.children].find(n=>['oleSize','customWorkbookViews','pivotCaches','smartTagPr','smartTagTypes','webPublishing','fileRecoveryPr','webPublishObjects','extLst'].includes(n.localName));
    root.insertBefore(calc,next||null);
  }
  calc.setAttribute('fullCalcOnLoad','1');
  calc.setAttribute('forceFullCalc','1');
  output.set(path,serialize(doc));
  const result = await pack(output), check = await readWorkbook(result);
  requireSimple(check.sheets.length===book.sheets.length);
  for (const [i,sheet] of book.sheets.entries()) {
    const before = sheet.rows.flatMap(r=>r.cells), after = check.sheets[i].rows.flatMap(r=>r.cells);
    requireSimple(sheet.title===check.sheets[i].title && sheet.file===check.sheets[i].file);
    const original=new Map(before.map(c=>[c.address,c]));
    for (const next of after) {
      const id=key(sheet,next),edit=expected.get(id),c=original.get(next.address);
      if(edit){
        requireSimple(!next.hasFormula && next.raw===edit.raw && next.type===edit.type);
        expected.delete(id);
      }else{
        requireSimple(c && c.formula===next.formula && c.type===next.type);
        if(c.hasFormula)requireSimple(!next.cached);
        else requireSimple(c.raw===next.raw);
      }
      original.delete(next.address);
    }
    requireSimple(!original.size);
  }
  requireSimple(!expected.size);
  return result;
}

const sameBytes = (a,b) => a.length===b.length && a.every((v,i)=>v===b[i]);
const unchanged = (a,b) => a.size===b.size && [...a].every(([k,v])=>b.get(k)===v);

// Choix explicite d’un NOUVEAU fichier. Le sélecteur peut créer un fichier
// vide. Ne jamais remplacer l’original ni écraser une autre copie existante.
async function writeCopy(handle,filename,result,current) {
  if (!/\.xlsx$/i.test(handle.name) || handle.name.toLowerCase()===filename.toLowerCase() ||
      (await handle.getFile()).size) throw Error('XLSX_DESTINATION');
  if (!current()) return false;
  const stream = await handle.createWritable({mode:'exclusive'});
  let closed = false;
  try {
    if (!current()) return false;
    await stream.write(result);
    if (!current()) return false;
    await stream.close();
    closed = true;
  } finally {
    if (!closed) try {await stream.abort();} catch {}
  }
  if (!current()) return false;
  const saved = await handle.getFile();
  return current() && saved.size===result.length && sameBytes(new Uint8Array(await saved.arrayBuffer()),result);
}

export async function attachCopy({bytes,filename,workbook,current,container,display,protect,shelf,redraw,external}) {
  if (!current()) return;
  // Le pont BalanceCDQNative.downloadPdf refuse les classeurs. La WebView de
  // CDQ ne reçoit pas non plus les liens blob en téléchargement.
  const embedded = !!window.BalanceCDQNative || /BalanceCDQAndroid\/|;\s*wv\)/i.test(navigator.userAgent);
  const picker = window.isSecureContext && window.top===window &&
    typeof window.showSaveFilePicker==='function';
  const download = !embedded && 'download' in document.createElement('a') && typeof URL.createObjectURL==='function';
  if (!picker && !download && !shelf) {
    container.setAttribute('role','status');
    container.textContent='Lecture seule. L’enregistrement XLSX est indisponible ici. Ouvre ce fichier dans un tableur, enregistre une copie, puis utilise « Rouvrir une copie XLSX ».';
    return;
  }
  const edits = new Map(), blanks = new Map();
  let exported = new Map(), requested = null, savedFile = null, local = null;
  // Un clic sur un lien ne confirme ni le téléchargement ni son contenu.
  protect(()=>edits.size>0 && !unchanged(edits,exported),
    candidate=>!!requested && unchanged(edits,requested.snapshot) && sameBytes(requested.result,candidate),
    removed=>{
      if (removed!==local?.id || !current()) return;
      if (exported===local.snapshot) {exported=new Map();savedFile=null;}
      local=null;
      refresh?.();
    });
  let refresh;
  const box = document.createElement('div'), status = document.createElement('span');
  box.className = 'cdq-sheet-actions-3065';
  status.setAttribute('role','status');
  const action = (name,fn)=>{
    const b = document.createElement('button');
    b.type='button'; b.textContent=name; b.onclick=fn; box.append(b);
    return b;
  };
  const modify = action('Modifier une copie',async()=>{
    if (!current() || modify.disabled) return;
    modify.disabled=true;
    let parts;
    try {parts=await contents(bytes);} catch {
      if (current()) {
        modify.hidden=true;
        status.textContent='Ce classeur reste en lecture seule. Ouvre la copie dans un tableur pour respecter la mise en page et les protections.';
      }
      return;
    }
    if (!current()) return;
    modify.hidden=true;
    let busy = false;
    const controls = ()=>{
      for (const b of [save,downloadCopy,undo]) if (b) b.disabled=busy || !edits.size;
      if (saveLocal) saveLocal.disabled=busy || !edits.size || !!local && unchanged(edits,local.snapshot);
    };
    // Ne jamais proposer le fichier de départ lorsque des cellules ont changé.
    const offer = ()=>external?.(!edits.size?undefined:unchanged(edits,exported)?savedFile:null);
    const info = ()=>{
      offer();
      controls();
      status.textContent=edits.size?edits.size+' cellule(s) modifiée(s) · formules à recalculer dans un tableur.':
        'Modifie les cellules soulignées ou les cases à cocher. Les formules sont conservées.';
    };
    refresh=info;
    const exportCopy = async (direct,device=false)=>{
      if (!current() || busy || !edits.size || (device && saveLocal.disabled)) return;
      busy=true;
      controls();
      const snapshot = new Map(edits);
      const name=filename.replace(/\.xlsx$/i,'')+'-copie.xlsx';
      let stage='prepare', result, handleName=name;
      try {
        let handle;
        if (direct) {
          // Le sélecteur exige le geste utilisateur, avant tout travail asynchrone.
          for (const sheet of workbook.sheets) for (const row of sheet.rows) for (const c of row.cells) {
            const id=key(sheet,c);
            if (snapshot.has(id)) normalized(c,snapshot.get(id));
          }
          stage='pick';
          handle=await window.showSaveFilePicker({
            suggestedName:name,excludeAcceptAllOption:true,types:[{description:'Classeur Excel',accept:{[mime]:['.xlsx']}}]
          });
          if (!current()) return;
        }
        stage='prepare';
        status.textContent='Préparation de la copie…';
        result = await change(parts,workbook,snapshot,blanks);
        if (!current()) return;
        if (device) {
          stage='write';
          const id=await shelf.save(name,result,current);
          if (!current())return;
          local={id,snapshot};
          exported=snapshot;
          requested=null;
          status.textContent='Copie vérifiée dans « Mes copies sur cet appareil ». Aucun envoi à Drive.';
          await redraw();
        } else if (direct) {
          stage='write';
          const verified=await writeCopy(handle,filename,result,current);
          if (!current()) return;
          if (!verified) throw Error('XLSX_VERIFY');
          handleName=handle.name;
          exported=snapshot;
          requested=null;
          status.textContent='Copie enregistrée et vérifiée · '+handle.name;
        } else {
          const file = new File([result],name,{type:mime});
          const link = document.createElement('a');
          link.href=URL.createObjectURL(file);
          link.download=file.name;
          try {container.append(link);link.click();} finally {
            link.remove();
            setTimeout(()=>URL.revokeObjectURL(link.href),30000);
          }
          requested={snapshot,result};
          status.textContent='Téléchargement demandé, non confirmé. Utilise « Rouvrir une copie XLSX » pour vérifier le fichier téléchargé.';
        }
      } catch (error) {
        if (!current()) return;
        status.textContent=stage==='pick' && error.name==='AbortError'?'Enregistrement annulé. Les modifications restent ici.':
          error.message==='XLSX_DESTINATION'?'Choisis un nouveau nom .xlsx, différent de l’original et des fichiers existants.':
          stage==='prepare'?'Copie non créée. Vérifiez les cellules, le format et la taille du classeur.':
          'Enregistrement non confirmé. Les modifications restent ici.'+(download?' Essaie « Télécharger la copie ».':'');
      } finally {
        busy=false;
        if (current()) {
          controls();
          if (external && snapshot===exported) {
            savedFile = new File([result],handleName,{type:mime});
            offer();
          }
          if (!unchanged(snapshot,edits)) info();
        }
      }
    };
    const save = picker && action('Enregistrer sous…',()=>exportCopy(true));
    const downloadCopy = download && action('Télécharger la copie',()=>exportCopy(false));
    const saveLocal = shelf && action('Conserver dans CDQ sur cet appareil',()=>exportCopy(false,true));
    const undo = action('Annuler les modifications',()=>{
      if (!current() || busy || !window.confirm('Annuler les modifications de cette copie ?')) return;
      edits.clear(); blanks.clear(); requested=null; display(draw); info();
    });
    function draw(td,sheet,c) {
      // Les résultats en cache appartiennent au fichier d’origine. Dès la
      // première modification, même sur un autre onglet, ils sont périmés.
      if (c.hasFormula) {
        td.dataset.originalResult=td.textContent;
        if (edits.size) td.textContent='À recalculer';
        return;
      }
      const old=source(c);
      if (old===null) return;
      const id=key(sheet,c), input=document.createElement('input');
      const boolean=c.type==='b';
      input.type=boolean?'checkbox':'text';
      if(!boolean)input.maxLength=32767;
      if (c.time) {input.placeholder='HH:MM';input.title='Heure de 00:00 à 23:59, secondes facultatives';}
      else if (c.type==='n'&&!c.blank) input.inputMode='decimal';
      input.setAttribute('aria-label',sheet.title+' · '+c.address);
      if(boolean)input.checked=(edits.get(id)??old)==='1';
      else input.value=edits.get(id)??old;
      input.oninput=()=>{
        if (!current()) return;
        const changed=edits.size>0;
        const value=boolean?(input.checked?'1':'0'):input.value;
        if (value===old) edits.delete(id); else edits.set(id,value);
        // Une case de saisie sans <v> existe seulement dans la grille.
        // Mémoriser les cases touchées, pas les autres onglets et images.
        if(c.blank && c.raw===null){
          if(!blanks.has(sheet))blanks.set(sheet,new Map());
          if(edits.has(id))blanks.get(sheet).set(id,c);
          else blanks.get(sheet).delete(id);
        }
        if (changed!==(edits.size>0)) {
          for (const result of td.closest('table').querySelectorAll('[data-original-result]'))
            result.textContent=edits.size?'À recalculer':result.dataset.originalResult;
        }
        info();
        try {normalized(c,value);input.removeAttribute('aria-invalid');}
        catch {
          input.setAttribute('aria-invalid','true');
          status.textContent='Vérifiez '+sheet.title+' · '+c.address+(c.time?' (heure attendue, par exemple 18:30).':c.type==='n'?' (nombre décimal attendu).':'.');
        }
      };
      td.replaceChildren(input);
    }
    display(draw);
    info();
  });
  // Les commandes de la copie et leur résultat passent avant le partage externe.
  container.prepend(box,status);
}
