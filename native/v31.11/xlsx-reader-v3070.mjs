// Lecture locale XLSX. ZIP, XML, formats et limites repris du lecteur CDQ
// serveur-deploys/cdq-report-engine/xlsx.mjs. Seules les valeurs enregistrées
// sont affichées. Une formule sans résultat reste une formule, jamais un zéro.
// Ni exécution de formule ou de macro, ni accès aux relations externes.
const MiB = 1024 * 1024;
const utf8 = new TextDecoder('utf-8', { fatal: true });
function check(condition, code = 'XLSX_INVALID', status = 422) {
  if (!condition) throw Object.assign(new Error(code), { code, status });
}
function limit(pass) { check(pass, 'XLSX_LIMIT', 413); }
const crcTable = Uint32Array.from({ length: 256 }, (_, c) => {
  for (let n = 0; n < 8; n++) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0);
  return c;
});
export function crc32(b) {
  let c = 0xffffffff;
  for (let n = 0; n < b.length; n++) c = crcTable[(c ^ b[n]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
async function inflate(data, size) {
  const result = new Uint8Array(size);
  const r = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  let offset = 0;
  try {
    for (;;) {
      const { value, done } = await r.read();
      if (done) break;
      limit(offset + value.length <= size);
      result.set(value, offset);
      offset += value.length;
    }
    check(offset === size, 'XLSX_LENGTH');
    return result;
  } finally { await r.cancel().catch(() => {}); }
}
export function openArchive(input) {
  return archiveReader(input, false);
}
function archiveReader(input, valuesOnly) {
  check(input instanceof Uint8Array && input.length >= 22);
  limit(input.length <= 16 * MiB);
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  const u16 = p => view.getUint16(p, true), u32 = p => view.getUint32(p, true);
  let end = input.length - 22;
  const lower = Math.max(0, end - 65535);
  for (; end >= lower; end--) {
    if (u32(end) === 0x06054b50 && end + 22 + u16(end + 20) === input.length) break;
  }
  check(end >= lower && !u32(end + 4) && u16(end + 8) === u16(end + 10), 'XLSX_ZIP');
  const count = u16(end + 10), cd = u32(end + 16);
  limit(count > 0 && count <= 2048);
  check(cd + u32(end + 12) === end, 'XLSX_ZIP');
  const files = new Map();
  let p = cd, allowance = 24 * MiB;
  for (let i = 0; i < count; i++) {
    check(p + 46 <= end && u32(p) === 0x02014b50, 'XLSX_ZIP');
    const len = u16(p + 28), next = p + 46 + len + u16(p + 30) + u16(p + 32);
    check(len && len <= 1024 && next <= end && !(u16(p + 8) & 1), 'XLSX_ZIP');
    const name = utf8.decode(input.subarray(p + 46, p + 46 + len));
    check(!files.has(name) && !name.startsWith('/') && !name.includes('\\') &&
      !name.split('/').includes('..') && !name.includes('\0'), 'XLSX_PATH');
    files.set(name, { pos: u32(p + 42), method: u16(p + 10), crc: u32(p + 16),
      size: u32(p + 24), packed: u32(p + 20) });
    p = next;
  }
  check(p === end, 'XLSX_ZIP');
  if (valuesOnly) {
    // Réservé à l’aperçu XLSM. Ne décompresser que les données des feuilles.
    // Le projet VBA, les contrôles et les relations externes restent inaccessibles.
    for (const name of files.keys()) {
      if (!/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|styles\.xml|worksheets\/[a-zA-Z0-9_.-]+\.xml)$/.test(name))
        files.delete(name);
    }
  } else {
    check(![...files.keys()].some(n => /(?:vbaProject\.bin$|^xl\/(?:macrosheets|activeX)\/)/i.test(n)), 'XLSX_MACRO');
  }
  const bytes = async name => {
    const file = files.get(name);
    check(file, 'XLSX_MISSING_PART');
    const { pos, method, size, packed, crc } = file;
    limit(size <= 8 * MiB && (allowance -= size) >= 0);
    check(pos + 30 <= cd && u32(pos) === 0x04034b50 && !(u16(pos + 6) & 1) &&
      u16(pos + 8) === method && [0, 8].includes(method), 'XLSX_ZIP');
    const stop = pos + 30 + u16(pos + 26), start = stop + u16(pos + 28);
    check(start + packed <= cd && name === utf8.decode(input.subarray(pos + 30, stop)), 'XLSX_ZIP');
    const data = input.subarray(start, start + packed);
    const result = method === 8 ? await inflate(data, size) : data;
    check(result.length === size && crc32(result) === crc, 'XLSX_CRC');
    return result;
  };
  // La lecture binaire des pièces d'un ZIP réutilise exactement les bornes
  // et le contrôle CRC du lecteur XLSX. Aucun nom ne devient un chemin disque.
  const read = async (name, optional = false) =>
    optional && !files.has(name) ? '' : utf8.decode(await bytes(name));
  read.bytes = bytes;
  read.size = name => files.get(name)?.size;
  read.names = Object.freeze([...files.keys()]);
  return read;
}

const entity = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
function decode(s) {
  return s.replace(/&(amp|lt|gt|quot|apos|#x[\da-fA-F]{1,6}|#\d{1,7});|&/g, (_, n) => {
    check(n, 'XLSX_ENTITY');
    if (n[0] !== '#') return entity[n];
    const c = n[1] === 'x' ? parseInt(n.slice(2), 16) : Number(n.slice(1));
    check(c > 0 && c <= 0x10ffff && (c < 0xd800 || c > 0xdfff), 'XLSX_ENTITY');
    return String.fromCodePoint(c);
  });
}
function attrs(tag) {
  const a = Object.create(null);
  const re = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')\s*/y;
  re.lastIndex = tag.search(/\s/);
  if (re.lastIndex < 0) return a;
  re.lastIndex = tag.length - tag.slice(re.lastIndex).trimStart().length;
  while (re.lastIndex < tag.length) {
    const match = re.exec(tag);
    check(match && !(match[1] in a), 'XLSX_ATTRIBUTE');
    a[match[1]] = decode(match[2] ?? match[3]);
  }
  return a;
}
// Small SAX-like tokenizer for UTF-8 XML parts. Attributes may contain >.
// Only leaf values are captured. No DOM, global file cache or recursive parsing.
function parse(xml, root, onOpen, onClose = () => {}) {
  const stack = [];
  let at = 0, started = false, count = 0;
  while (at < xml.length) {
    const start = xml.indexOf('<', at);
    if (start < 0) { check(!xml.slice(at).trim()); break; }
    const content = xml.slice(at, start);
    if (!stack.length) check(!content.trim());
    if (xml.startsWith('<!--', start)) {
      const e = xml.indexOf('-->', start + 4); check(e >= 0); at = e + 3; continue;
    }
    if (xml.startsWith('<?xml ', start) && !started) {
      const e = xml.indexOf('?>', start + 6); check(e >= 0); at = e + 2; continue;
    }
    check(!xml.startsWith('<!', start) && !xml.startsWith('<?', start), 'XLSX_XML');
    limit(++count <= 600000 && stack.length <= 64);
    let end = start + 1;
    for (; end < xml.length && xml[end] !== '>'; end++) {
      if (xml[end] === '"' || xml[end] === "'") {
        end = xml.indexOf(xml[end], end + 1); check(end >= 0, 'XLSX_XML');
      }
    }
    limit(end - start <= 65536);
    check(end < xml.length, 'XLSX_XML');
    const self = xml[end - 1] === '/', close = xml[start + 1] === '/';
    const raw = xml.slice(start + (close ? 2 : 1), end - (self ? 1 : 0)).trimEnd();
    const full = raw.match(/^[\w:.-]+/)?.[0]; check(full, 'XLSX_XML');
    const tag = full.slice(full.lastIndexOf(':') + 1);
    if (close) {
      check(!self && full === raw && stack.pop() === full, 'XLSX_XML');
      onClose(tag, content);
    } else {
      if (!stack.length) { check(!started && tag === root, 'XLSX_XML'); started = true; }
      onOpen(tag, raw);
      if (self) onClose(tag, '');
      else stack.push(full);
    }
    at = end + 1;
  }
  check(started && !stack.length, 'XLSX_XML');
}

async function workbook(read) {
  const rels = new Map(), list = [], ids = new Set(), titles = new Set();
  parse(await read('xl/_rels/workbook.xml.rels'), 'Relationships', (tag, raw) => {
    if (tag !== 'Relationship') return;
    const a = attrs(raw);
    if (!a.Type?.endsWith('/worksheet')) return;
    check(a.Id && !rels.has(a.Id) && (!a.TargetMode || a.TargetMode === 'Internal') &&
      /^(?:\/xl\/)?worksheets\/[a-zA-Z0-9_.-]+\.xml$/.test(a.Target), 'XLSX_REL');
    rels.set(a.Id, a.Target[0] === '/' ? a.Target.slice(1) : 'xl/' + a.Target);
  });
  let date1904 = false;
  parse(await read('xl/workbook.xml'), 'workbook', (tag, raw) => {
    if (tag === 'workbookPr') date1904 = ['1','true'].includes(attrs(raw).date1904);
    if (tag !== 'sheet') return;
    const a = attrs(raw), sheetId = Number(a.sheetId), title = a.name;
    const file = rels.get(a['r:id'] || a[Object.keys(a).find(k => k.endsWith(':id'))]);
    check(file && title && title.length <= 200 && !titles.has(title) &&
      Number.isSafeInteger(sheetId) && sheetId > 0 && !ids.has(sheetId), 'XLSX_SHEET');
    limit(list.length < 50);
    titles.add(title); ids.add(sheetId);
    list.push({ file, sheetId, title, hidden: ['hidden','veryHidden'].includes(a.state) });
  });
  check(list.length, 'XLSX_SHEET');
  return { list, date1904 };
}
// Une chaîne enrichie peut servir à plusieurs titres. Ne retenir que des
// attributs bornés, jamais le balisage d'origine. Même sans rendu détaillé,
// la présence des segments protège la cellule contre une réécriture à plat.
function richTag(owner,tag,raw) {
  if (tag==='r') {
    const runs=owner.runs??=[];
    owner.run=runs.length<32?{text:'',style:{}}:null;
    if(owner.run)runs.push(owner.run);
    return;
  }
  if(!owner.run || !['b','i','u','sz','color'].includes(tag))return;
  const style=owner.run.style,a=attrs(raw);
  const on=!['0','false','none'].includes(a.val);
  if(tag==='b')style.fontWeight=on?'bold':'normal';
  if(tag==='i')style.fontStyle=on?'italic':'normal';
  if(tag==='u')style.textDecoration=on?'underline':'none';
  if(tag==='sz'&&Number(a.val)>=7&&Number(a.val)<=26)style.fontSize=Number(a.val)+'pt';
  if(tag==='color'&&/^(?:[a-f0-9]{2})?[a-f0-9]{6}$/i.test(a.rgb))style.color='#'+a.rgb.slice(-6);
}
function sharedStrings(xml, rich) {
  const result = [];
  if (!xml) return result;
  let phonetic = false, s = null, owner;
  parse(xml, 'sst', (tag,raw) => {
    if (tag === 'si') {s = '';owner={};}
    if (s!==null && !phonetic) richTag(owner,tag,raw);
    if (tag === 'rPh') phonetic = true;
  }, (tag, text) => {
    if (tag === 'rPh') phonetic = false;
    if (tag === 'r' && owner) owner.run=null;
    if (tag === 't' && s !== null && !phonetic) {
      const value=decode(text);
      s += value;
      if(owner.run)owner.run.text+=value;
      limit(s.length <= 32768);
    }
    if (tag === 'si') {
      limit(result.length < 100000);
      if(owner.runs)rich.set(result.length,owner.runs);
      result.push(s); s = null;
    }
  });
  return result;
}
function numberFormats(xml) {
  const custom = new Map(), styles = [];
  if (!xml) return styles;
  let inside = false;
  parse(xml, 'styleSheet', (tag, raw) => {
    if (tag === 'numFmt') {
      const a = attrs(raw); limit(custom.size < 4096 && a.formatCode?.length <= 512);
      custom.set(+a.numFmtId, a.formatCode);
    }
    if (tag === 'cellXfs') inside = true;
    if (inside && tag === 'xf') {
      const id = Number(attrs(raw).numFmtId ?? 0);
      const pattern = (custom.get(id) || '').split(';')[0];
      const code = pattern.replace(/"[^"]*"|\\.|\[[^\]]*\]/g,'').toLowerCase();
      // L'heure Excel est une fraction de jour. Ne pas confondre hh:mm avec
      // une durée cumulée [h]:mm, ni un h entre guillemets avec une horloge.
      const duration=id===46 || /\[(?:hh?|mm?|ss?)\]/i.test(pattern);
      const time=duration || [18,19,20,21,22,45,47].includes(id) || /[hs]/.test(code);
      const seconds=[19,21,45,46,47].includes(id) || /s/.test(code);
      const currency=[5,6,7,8].includes(id)?'$':pattern.match(/"([$€])"|\\([$€])|\[\$([$€])(?:-[^\]]*)?\]/)?.slice(1).find(Boolean);
      const decimal=code.trim().match(/^(?:#,##)?0(?:\.(0{1,8}))?$/);
      const places=[2,4,7,8].includes(id)?2:[5,6].includes(id)?0:
        decimal?.[1]?decimal[1].length:currency&&decimal?0:null;
      const date = [14,15,16,17,22].includes(id) || /[dy]/.test(code);
      limit(styles.length < 32768);
      styles.push({ time,seconds,duration,currency,places, general: id === 0 || code === 'general', date, month: (id === 17 || (code.includes('y') && code.includes('m') && !code.includes('d'))),
        percent: id === 9 ? 0 : id === 10 ? 2 : /^0(?:\.0{1,8})?%$/.test(code) ? Math.max(0, code.length - 3) : null,
        zeros: /^0{2,24}$/.test(code) ? code.length : 0 });
    }
  }, tag => { if (tag === 'cellXfs') inside = false; });
  return styles;
}
// Les exports numériques d'anciens classeurs peuvent sérialiser 17 comme
// 17.0 et les numéros de série comme 1.23456789E9. Déplacer la virgule
// en décimal exact pour éviter d'arrondir un numéro ou une fraction.
function generalInteger(s) {
  if (s.length > 64 || !/[.Ee]/.test(s)) return s;
  const m = /^([+-]?)(\d+)(?:\.(\d+))?(?:[Ee]([+-]?\d{1,3}))?$/.exec(s);
  if (!m) return s;
  const fraction = m[3] || '';
  const scale = Number(m[4] || 0) - fraction.length;
  const digits = m[2] + fraction;
  if (scale > 24 || (scale < 0 && /[1-9]/.test(digits.slice(scale)))) return s;
  const expanded = scale < 0 ? digits.slice(0,scale) : digits + '0'.repeat(scale);
  const result = expanded.replace(/^0+/, '') || '0';
  if (result.length > 24) return s;
  return m[1] === '-' && result !== '0' ? '-' + result : result;
}
function clock(n,fmt) {
  const total=Math.round((fmt.duration?n:n%1)*86400);
  const v=fmt.duration?total:total%86400;
  const two=x=>String(x).padStart(2,'0');
  return two(Math.floor(v/3600))+':'+two(Math.floor(v/60)%60)+
    (fmt.seconds||v%60?':'+two(v%60):'');
}
function display(c, state) {
  const s = c.value;
  if (s === null || s === '') return '';
  limit(s.length <= 32768);
  if (c.a.t === 's') {
    check(/^\d+$/.test(s) && +s < state.strings.length, 'XLSX_SHARED');
    return state.strings[+s];
  }
  if (c.a.t === 'b') { check(/^[01]$/.test(s)); return s === '1' ? 'TRUE' : 'FALSE'; }
  if (c.a.t === 'd') { check(/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(s)); return s.replace('T',' '); }
  if (['str','inlineStr','e'].includes(c.a.t)) return s;
  check(!c.a.t || c.a.t === 'n', 'XLSX_CELL');
  const fmt = state.styles[c.a.s ?? 0], n = Number(s);
  check(Number.isFinite(n), 'XLSX_NUMBER');
  if (fmt?.date && n >= 0 && n < 2958466) {
    const serial = fmt.time?Math.floor(Math.round(n*86400)/86400):Math.floor(n);
    check(state.date1904 || serial !== 60, 'XLSX_FICTITIOUS_DATE');
    const day = state.date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, serial < 60 ? 31 : 30);
    const date=new Date(day + serial * 86400000).toISOString().slice(0, fmt.month ? 7 : 10);
    return fmt.time?date+' '+clock(n,fmt):date;
  }
  if (fmt?.time && n>=0 && n<2958466) return clock(n,fmt);
  if (fmt?.places!=null && Math.abs(n)<1e15)
    return n.toFixed(fmt.places).replace('.',',')+(fmt.currency?' '+fmt.currency:'');
  if (fmt?.percent != null) return (n * 100).toFixed(fmt.percent) + '%';
  if (fmt?.zeros && n >= 0 && Number.isSafeInteger(n)) return String(n).padStart(fmt.zeros, '0');
  if (fmt?.general || (!fmt && c.a.s == null)) return generalInteger(s);
  return s;
}

function coord(address) {
  const m = /^\$?([A-Z]{1,3})\$?([1-9]\d{0,6})$/i.exec(address);
  check(m, 'XLSX_A1', 400);
  let x = 0;
  for (const c of m[1].toUpperCase()) x = x * 26 + c.charCodeAt(0) - 64;
  check(x <= 16384 && +m[2] <= 1048576, 'XLSX_A1', 400);
  return { x, y: +m[2] };
}
function address(x, y) {
  let col = '';
  for (; x > 0; x = Math.floor((x - 1) / 26)) col = String.fromCharCode(65 + (x - 1) % 26) + col;
  return col + y;
}

// Format clairsemé pour garder les adresses d'origine sans allouer les
// cellules intermédiaires d'une feuille dont la dernière colonne est XFD.
function sheetRows(xml, state) {
  const rows = [];
  let current = null, cell = null, y = 0, x = 0, phonetic = false;
  parse(xml, 'worksheet', (tag, raw) => {
    if (tag === 'row') {
      const attributes = attrs(raw), number = Number(attributes.r ?? y + 1);
      check(!current && Number.isSafeInteger(number) && number > y && number <= 1048576, 'XLSX_ROW');
      current = { number, cells: [], ...(['1','true'].includes(attributes.hidden)?{hidden:true}:{}) };
      x = 0;
      y = number;
    } else if (tag === 'c' && current) {
      const a = attrs(raw), pos = a.r ? coord(a.r) : {x:x+1,y};
      check(!cell && pos.y === y && x < pos.x && pos.x <= 16384, 'XLSX_COORD');
      x = pos.x;
      cell = { a, value:null, formula:null };
    } else if (tag === 'rPh') phonetic = true;
    else if (cell?.a.t==='inlineStr' && !phonetic) richTag(cell,tag,raw);
  }, (tag, text) => {
    if (tag === 'rPh') phonetic = false;
    if (tag === 'row') {
      check(current && !cell, 'XLSX_ROW');
      if (current.cells.length) rows.push(current);
      current = null;
    }
    if (!cell) return;
    if (tag === 'r') cell.run=null;
    if (tag === 'f') {
      check(cell.formula === null, 'XLSX_CELL');
      cell.formula = decode(text);
      limit(cell.formula.length <= 32768);
    } else if (tag === 'v') cell.value = decode(text);
    else if (tag === 't' && cell.a.t === 'inlineStr' && !phonetic) {
      const value=decode(text);
      cell.value = (cell.value || '') + value;
      if(cell.run)cell.run.text+=value;
      limit(cell.value.length <= 32768);
    } else if (tag === 'c') {
      const {formula, value:raw} = cell, type = cell.a.t || 'n';
      const hasFormula = formula !== null;
      if (hasFormula || raw !== null) {
        const value = display(cell, state);
        const cached = raw !== null && (raw !== '' || type === 'str');
        limit(--state.cells >= 0 && (state.chars -= value.length + (formula?.length || 0)) >= 0);
        const runs=type==='s'?state.rich.get(+raw):cell.runs;
        // Un champ de mesure vide peut être représenté par <c ...><v/></c>
        // au lieu de <c .../>. Même traitement pour ces deux formes.
        const fmt=state.styles[cell.a.s ?? 0];
        // Les durées et les horodatages complets doivent conserver leur partie
        // entière. Seules les heures isolées et valides sont éditables.
        const time=fmt?.time&&type==='n'&&!fmt.date&&!fmt.duration&&raw!==null&&
          raw!==''&&Number(raw)>=0&&Number(raw)<1;
        const fixed=type==='n'&&fmt?.places!=null;
        const locked=type==='n'&&(fmt?.date||(fmt?.time&&!time));
        const blank=type==='n'&&!hasFormula&&raw===''&&cell.a.s!=null&&fmt&&!fmt.date&&!fmt.time&&fmt.percent==null&&
          cell.a.cm==null&&cell.a.vm==null;
        current.cells.push({address:address(x,y),column:x,type,raw,value,formula,hasFormula,cached,
          ...(time?{time:true}:{}),...(locked?{locked:true}:{}),...(fixed?{fixed:true}:{}),
          ...(current.hidden?{hiddenRow:true}:{}),...(runs?{runs}:{}),...(blank?{blank:true}:{})});
      }
      cell = null;
    }
  });
  return rows;
}

export async function readWorkbook(bytes) {
  const read = openArchive(bytes);
  const contentTypes = await read('[Content_Types].xml', true);
  check(!/macroEnabled|vbaProject|macrosheet/i.test(contentTypes), 'XLSX_MACRO');
  return readSheets(read);
}

// Aucune archive ni pièce binaire exposée. L’éditeur et la grille XLSX
// passent toujours par openArchive, qui refuse les classeurs avec macros.
export async function readXlsmValues(bytes) {
  return readSheets(archiveReader(bytes, true));
}
async function readSheets(read) {
  const {list,date1904} = await workbook(read);
  const rich=new Map();
  const state = {date1904, cells:120000, chars:3 * MiB,rich,
    strings:sharedStrings(await read('xl/sharedStrings.xml', true),rich),
    styles:numberFormats(await read('xl/styles.xml', true))};
  const sheets = [];
  for (const sheet of list) {
    const rows = sheetRows(await read(sheet.file), state);
    sheets.push({...sheet,rows});
  }
  check(sheets.some(s=>!s.hidden), 'XLSX_SHEET');
  return {sheets};
}

// Vue de lecture OOXML, sans injection de balisage ni chargement de relation externe.

const nodes=(el,name)=>Array.from(el?.getElementsByTagNameNS('*',name)||[]);
const first=(el,name)=>el?.getElementsByTagNameNS('*',name)[0];
const attr=(el,name)=>el?.getAttribute(name);
const bounded=(v,low,high,def)=>v!=null && Number.isFinite(+v)?Math.min(high,Math.max(low,+v)):def;
const layoutXml=text=>{
  if(!text || /<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(text))throw Error('XML');
  const doc=new DOMParser().parseFromString(text,'application/xml');
  if(doc.doctype||first(doc,'parsererror'))throw Error('XML');
  return doc;
};
// Les indices Excel ne suivent pas l’ordre des balises du thème.
function themeColors(xml){
  if(!xml)return [];
  const scheme=first(layoutXml(xml),'clrScheme');
  return ['lt1','dk1','lt2','dk2','accent1','accent2','accent3','accent4','accent5','accent6','hlink','folHlink'].map(k=>{
    const entry=first(scheme,k);
    return attr(first(entry,'srgbClr'),'val')||attr(first(entry,'sysClr'),'lastClr');
  });
}
export function columnLabel(n){
 let label='';
 for(;n>0;n=Math.floor((n-1)/26))label=String.fromCharCode(65+(n-1)%26)+label;
 return label;
}
function point(address){
 const m=/^([A-Z]{1,3})([1-9]\d{0,6})$/.exec(address);
 if(!m)throw Error('CELL');
 return [Array.from(m[1]).reduce((x,k)=>x*26+k.charCodeAt(0)-64,0),Number(m[2])];
}
function palette(text,theme){
 const color=node=>{
   const v=attr(node,'rgb')||theme[attr(node,'theme')];
   if(!/^(?:[a-f0-9]{2})?[a-f0-9]{6}$/i.test(v))return null;
   const rgb=v.slice(-6),t=bounded(attr(node,'tint'),-1,1,0);
   if(!t)return '#'+rgb;
   // Éclaircir ou assombrir en préservant la teinte (luminance HSL).
   const channels=rgb.match(/../g).map(q=>parseInt(q,16)/255);
   const l=(Math.max(...channels)+Math.min(...channels))/2;
   const next=t<0?l*(1+t):l+(1-l)*t;
   const scale=l===0||l===1?0:Math.min(next,1-next)/Math.min(l,1-l);
   return 'rgb('+channels.map(c=>Math.round(255*(next+(c-l)*scale))).join(',')+')';
 };
 if(!text)return [];
 const doc=layoutXml(text);
 const list=(name,child)=>nodes(first(doc,name),child);
 const fonts=list('fonts','font'),fills=list('fills','fill'),edges=list('borders','border');
 return list('cellXfs','xf').slice(0,4096).map(xf=>{
   const font=fonts[attr(xf,'fontId')],fill=fills[attr(xf,'fillId')],border=edges[attr(xf,'borderId')],align=first(xf,'alignment');
   const bg=color(first(fill,'fgColor')),fg=color(first(font,'color'));
   const style={};
   if(bg)style.backgroundColor=bg;
   if(fg)style.color=fg;
   if(first(font,'b') && attr(first(font,'b'),'val')!=='0')style.fontWeight='bold';
   if(first(font,'i')&&attr(first(font,'i'),'val')!=='0')style.fontStyle='italic';
   style.fontSize=bounded(attr(first(font,'sz'),'val'),7,26,10)+'pt';
   const h=attr(align,'horizontal');
   if(['center','left','right'].includes(h))style.textAlign=h;
   if(['1','true'].includes(attr(align,'wrapText')))style.whiteSpace='pre-wrap';
   const vertical=attr(align,'vertical');
   if(['top','bottom','center'].includes(vertical))style.verticalAlign=vertical==='center'?'middle':vertical;
   for(const dir of ['Top','Bottom','Left','Right']){
     const side=first(border,dir.toLowerCase()),kind=attr(side,'style');
     if(kind&&kind!=='none')style['border'+dir]=(kind==='thick'?3:kind==='medium'?2:1)+'px solid '+(color(first(side,'color'))||'#35495e');
   }
   return style;
 });
}
export function mergePlan(doc){
 const spans=new Map(),covered=new Set();
 for(const el of nodes(doc,'mergeCell')){
   const p=attr(el,'ref').split(':');
   if(p.length!==2)throw Error('MERGE');
   const [x,y]=point(p[0]),[u,v]=point(p[1]);
   if(u<x||v<y||u>160||v>1500||(v-y+1)*(u-x+1)+covered.size>26000)throw Error('MERGE');
   for(let a=x;a<=u;a++)for(let b=y;b<=v;b++){
     const key=a+','+b;
     if(spans.has(key)||covered.has(key))throw Error('MERGE');
     if(a===x&&b===y)spans.set(key,{w:u-x+1,h:v-y+1,u,v});else covered.add(key);
   }
 }
 return {spans,covered};
}
async function links(read,file){
 const dir=file.slice(0,file.lastIndexOf('/')+1),name=file.slice(dir.length);
 const rels=await read(dir+'_rels/'+name+'.rels',true);
 const out=new Map();
 if(rels)for(const rel of nodes(layoutXml(rels),'Relationship')){
   const target=attr(rel,'Target');
   if(attr(rel,'TargetMode')||!target||!/^\/?[\w./-]+$/.test(target))continue;
   const path=new URL(target,'https://invalid.test/'+file);
   if(path.origin==='https://invalid.test'&&path.pathname.startsWith('/xl/'))out.set(attr(rel,'Id'),path.pathname.slice(1));
 }
 return out;
}
const relation=(node,k)=>Array.from(node?.attributes||[]).find(a=>a.localName===k)?.value;
async function pictures(read,file,doc){
 const drawing=first(doc,'drawing');
 if(!drawing)return [];
 const part=(await links(read,file)).get(relation(drawing,'id'));
 if(!/^xl\/drawings\/[\w.-]+\.xml$/i.test(part))return [];
 const shape=layoutXml(await read(part)),rels=await links(read,part),images=[];
 let bytes=0;
 for(const anchor of [...nodes(shape,'twoCellAnchor'),...nodes(shape,'oneCellAnchor')].slice(0,12)){
   const target=rels.get(relation(first(anchor,'blip'),'embed'));
   if(!/^xl\/media\/[\w.-]+\.(?:png|jpe?g)$/i.test(target)||!(read.size(target)>0)||(bytes+=read.size(target))>2500000)continue;
   const from=first(anchor,'from'),to=first(anchor,'to'),ext=first(anchor,'ext');
   if(!from)continue;
   const get=(n,k)=>Number(first(n,k)?.textContent||0);
   const mark=n=>({x:get(n,'col'),y:get(n,'row'),dx:get(n,'colOff')/9525,dy:get(n,'rowOff')/9525});
   const buf=await read.bytes(target);
   const png=buf[0]===137&&buf[1]===80&&buf[2]===78&&buf[3]===71;
   if(!png&&!(buf[0]===255&&buf[1]===216&&buf[2]===255))continue;
   let data='';
   for(let i=0;i<buf.length;i+=8192)data+=String.fromCharCode(...buf.subarray(i,i+8192));
   images.push({from:mark(from),to:to&&mark(to),w:Number(attr(ext,'cx'))/9525,h:Number(attr(ext,'cy'))/9525,
     src:'data:image/'+(png?'png':'jpeg')+';base64,'+btoa(data)});
 }
 return images;
}
// Une ancre OOXML est indexée à partir de zéro. La fin à décalage nul
// désigne le bord de la cellule précédente, y compris au bout de la grille.
// Ne jamais rabattre une ancre hors limites sur la dernière cellule visible.
function imageExtent(sizes,start,offset,stop,endOffset,length){
 if(!Number.isInteger(start)||start<0||start>=sizes.length)return 0;
 if(stop!=null&&(!Number.isInteger(stop)||stop<0||stop>sizes.length))return 0;
 // Certains exports décalent un bord vers la cellule précédente.
 const position=(index,delta)=>sizes.slice(0,index).reduce((sum,n)=>sum+n,0)+delta;
 const from=position(start,offset),to=stop==null?from+length:position(stop,endOffset);
 if(!Number.isFinite(to)||!(from>=0&&from<to))return 0;
 let remaining=to;
 for(let i=0;i<sizes.length;i++){
   remaining-=sizes[i];
   if(remaining<=0.001)return Math.max(i+1,start+1,stop??0);
 }
 return 0;
}
// Laisser les formulaires à leurs coordonnées et replier uniquement les
// grands vides qui séparent des valeurs situées au-delà de la grille.
// Les zéros matérialisent une coupure, jamais une cellule du classeur.
function extraAxis(numbers,edge,limit){
 const tail=[];
 for(const n of Array.from(numbers).sort((a,b)=>a-b)){
   if(n>edge+1)tail.push(0);
   tail.push(n);edge=n;
   if(tail.length>limit)return null;
 }
 return tail;
}
export async function layout3088(bytes,sheet){
 const read=openArchive(bytes),doc=layoutXml(await read(sheet.file));
 const styles=await read('xl/styles.xml',true);
 const theme=await read('xl/theme/theme1.xml',true).then(themeColors).catch(()=>[]);
 const style=palette(styles,theme),numbers=numberFormats(styles),{spans,covered}=mergePlan(doc);
 const cells=new Map(),formats=new Map(),farX=new Set(),farY=new Set();
 let cols=0,rows=0;
 for(const r of sheet.rows)for(const c of r.cells){
   const key=c.column+','+r.number;
   if(covered.has(key))throw Error('MERGE');
   if(c.column>160)farX.add(c.column);else cols=Math.max(cols,c.column);
   if(r.number>1500)farY.add(r.number);else rows=Math.max(rows,r.number);
   if(farX.size>160||farY.size>1500||cells.size>=26000)return null;
   cells.set(key,c);
 }
 for(const s of spans.values()){cols=Math.max(cols,s.u);rows=Math.max(rows,s.v);}
 // Les modèles ont aussi des champs expressément vides, parfois fusionnés.
 // N'inventer ni coordonnées absentes, ni valeurs pour des dates, des
 // pourcentages ou les cases recouvertes par une fusion.
 const blanks=[];
 let endCol=cols,endRow=rows;
 for(const node of nodes(first(doc,'sheetData'),'c')){
   const ref=attr(node,'r'),index=attr(node,'s');
   if(!ref||index==null||node.childElementCount||node.hasAttribute('cm')||node.hasAttribute('vm'))continue;
   const type=attr(node,'t')||'n',fmt=numbers[index];
   if(!['n','inlineStr','str'].includes(type)||!fmt||fmt.date||fmt.time||fmt.percent!=null)continue;
   const [x,y]=point(ref),id=x+','+y;
   if(x>160||y>1500||covered.has(id)||cells.has(id))continue;
   blanks.push({id,address:ref,column:x,row:y,type,blank:true,value:'',raw:null,hasFormula:false,formula:null});
   endCol=Math.max(endCol,x);endRow=Math.max(endRow,y);
 }
 if(endCol*endRow<=26000){cols=endCol;rows=endRow;}
 if(cols>160||rows>1500||cols*rows>26000)return null;
 for(const c of blanks)if(c.column<=cols&&c.row<=rows)cells.set(c.id,c);
 const defaults=first(doc,'sheetFormatPr');
 const colWidth=(v,fallback)=>v==null?fallback:bounded(Number(v)*7+5,11,575,fallback);
 const rowHeight=bounded(attr(defaults,'defaultRowHeight'),9,180,15.75);
 const defaultWidth=colWidth(attr(defaults,'defaultColWidth'),74);
 const width=Array(160).fill(defaultWidth);
 const outsideWidths=new Map(),outsideHeights=new Map();
 const height=Array(1500).fill(rowHeight*4/3);
 const hidden=el=>['1','true'].includes(attr(el,'hidden'));
 for(const el of nodes(doc,'col')){
   const a=Number(attr(el,'min')),b=Number(attr(el,'max'));
   if(!Number.isInteger(a)||!Number.isInteger(b)||a<1||a>b)continue;
   if(!hidden(el)&&!el.hasAttribute('width'))continue;
   const value=hidden(el)?0:colWidth(attr(el,'width'),74);
   width.fill(value,a-1,b);
   if(b>width.length)for(const x of farX)if(x>=a&&x<=b)outsideWidths.set(x,value);
 }
 for(const r of nodes(doc,'row')){
   const y=Number(attr(r,'r'));
   const value=hidden(r)?0:bounded(attr(r,'ht'),9,180,rowHeight)*4/3;
   if(Number.isInteger(y)&&y>=1&&y<=height.length)height[y-1]=value;
   else if(farY.has(y))outsideHeights.set(y,value);
 }
 // Les logos sont souvent posés sur des cellules vides. Agrandir la zone
 // de dessin sans créer de champs éditables ni déborder le budget de la vue.
 const images=[];
 for(const image of await pictures(read,sheet.file,doc).catch(()=>[])){
   const {from,to,w,h}=image;
   const x=imageExtent(width,from.x,from.dx,to?.x,to?.dx,w);
   const y=imageExtent(height,from.y,from.dy,to?.y,to?.dy,h);
   if(!x||!y||Math.max(cols,x)*Math.max(rows,y)>26000)continue;
   cols=Math.max(cols,x);rows=Math.max(rows,y);images.push(image);
 }
 const tailX=extraAxis(farX,cols,160-cols),tailY=extraAxis(farY,rows,1500-rows);
 if(!tailX||!tailY||!(cols+tailX.length)||!(rows+tailY.length)||
     (cols+tailX.length)*(rows+tailY.length)>26000)return null;
 width.length=cols;height.length=rows;
 const axisX=width.map((_,i)=>i+1).concat(tailX),axisY=height.map((_,i)=>i+1).concat(tailY);
 for(const x of tailX)width.push(x?(outsideWidths.get(x)??defaultWidth):30);
 for(const y of tailY)height.push(y?(outsideHeights.get(y)??rowHeight*4/3):20);
 for(const c of nodes(doc,'c'))if(c.hasAttribute('s')&&c.hasAttribute('r'))formats.set(point(attr(c,'r')).join(','),style[attr(c,'s')]);
 // Les exports tableur peuvent porter les traits de droite et du bas
 // sur la dernière colonne ou la dernière ligne de la fusion. Ces cellules
 // ne sont pas dessinées. Ne pas modifier le style partagé d'autres champs.
 for(const [anchor,span] of spans){
   const [x,y]=anchor.split(',').map(Number);
   const merged={...formats.get(anchor)};
   const corner=formats.get(span.u+','+span.v);
   if(span.w>1&&!merged.borderRight){
     const edge=formats.get(span.u+','+y)?.borderRight||corner?.borderRight;
     if(edge)merged.borderRight=edge;
   }
   if(span.h>1&&!merged.borderBottom){
     const edge=formats.get(x+','+span.v)?.borderBottom||corner?.borderBottom;
     if(edge)merged.borderBottom=edge;
   }
   formats.set(anchor,merged);
 }
 const gridLines=!['0','false'].includes(attr(first(doc,'sheetView'),'showGridLines'));
 return {spans,covered,cells,formats,width,height,images,gridLines,axisX,axisY,compact:!!(tailX.length||tailY.length)};
}
const add=(p,tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;p.append(n);return n;};
export function renderGrid3088(area,layout,sheet,decorate,scale){
 const {width,height,spans,covered,cells,formats,images,axisX,axisY}=layout;
 const root=add(area,'div');root.className='cdq-grid-3088';
 Object.assign(root.style,{position:'relative',width:'max-content',minHeight:'100%',background:'#fff',color:'#182b3d',zoom:String(scale)});
 const table=add(root,'table');table.setAttribute('aria-label',sheet.title);
 Object.assign(table.style,{tableLayout:'fixed',width:(width.reduce((a,b)=>a+b,0)+42)+'px',borderCollapse:'collapse',font:'13px Arial,sans-serif'});
 const colgroup=add(table,'colgroup');
 for(const w of [42,...width]){const c=add(colgroup,'col');c.style.width=w+'px';if(!w)c.style.visibility='collapse';}
 const header=(tr,v)=>{const n=add(tr,'th',v);Object.assign(n.style,{background:'#e6edf4',color:'#274665',border:'1px solid #c2cfdb',height:'23px',overflow:'hidden',fontSize:'12px'});return n;};
 const line=add(add(table,'thead'),'tr');header(line,'');
 Object.assign(line.parentNode.style,{position:'sticky',top:'0',zIndex:'2'});
 Object.assign(line.cells[0].style,{position:'sticky',left:'0'});
 width.forEach((w,x)=>{const th=header(line,columnLabel(axisX[x])||'…');if(!w)th.textContent='';});
 const body=add(table,'tbody'),trList=[];
 let richBudget=12000;
 for(let y=1;y<=height.length;y++){
   const tr=add(body,'tr');trList.push(tr);tr.style.height=height[y-1]+'px';
   if(!height[y-1]){tr.style.visibility='collapse';continue;}
   const sourceRow=axisY[y-1];
   const rowLabel=header(tr,sourceRow?String(sourceRow):'…');rowLabel.style.height='auto';rowLabel.scope='row';Object.assign(rowLabel.style,{position:'sticky',left:'0',zIndex:'1'});
   for(let x=1;x<=width.length;x++){
     const sourceCol=axisX[x-1],k=sourceCol+','+sourceRow;
     if(!sourceCol||!sourceRow){
       const gap=add(tr,'td');gap.style.background='#e6edf4';
       gap.title=sourceCol?'Lignes vides repliées':'Colonnes vides repliées';
       continue;
     }
     if(covered.has(k))continue;
     const td=add(tr,'td'),c=cells.get(k),span=spans.get(k);
     if(span){td.colSpan=span.w;td.rowSpan=span.h;}
     Object.assign(td.style,{padding:'0 3px',boxSizing:'border-box',border:layout.gridLines===false?'none':'1px solid #dde5ed',overflow:'hidden',whiteSpace:'pre',verticalAlign:'middle',textAlign:c?.type==='n'?'right':'left'},formats.get(k));
     if(!c||!width[x-1])continue;
     td.dataset.address=c.address;
     td.textContent=c.hasFormula&&!c.cached?'À recalculer':c.value;
     td.title=c.address+' · '+(c.hasFormula?'='+c.formula:c.value);
     if(!c.hasFormula&&c.runs&&c.runs.length<=richBudget&&c.runs.map(r=>r.text).join('')===c.value){
       richBudget-=c.runs.length;
       td.replaceChildren();
       for(const run of c.runs)Object.assign(add(td,'span',run.text).style,run.style);
     }
     if(c.type==='b'&&!c.hasFormula&&/^[01]$/.test(c.raw)){
       td.textContent='';
       const check=add(td,'input');
       check.type='checkbox';check.checked=c.raw==='1';check.disabled=true;
       check.setAttribute('aria-label',sheet.title+' · '+c.address);
       td.style.textAlign='center';
     }
     decorate?.(td,sheet,c);
     const input=td.querySelector('input');
     // Un libellé peut s'étendre vers la droite dans les colonnes vides.
     // Le couper avant le prochain champ, style, masquage ou groupe fusionné.
     let textWidth='100%';
     if((!input||input.type==='text')&&!span&&!c.hasFormula&&c.value&&['s','str','inlineStr'].includes(c.type)&&
       td.style.textAlign==='left'&&td.style.whiteSpace==='pre'){
       let extra=0;
       for(let i=x+1;i<=width.length;i++){
         if(!axisX[i-1])break;
         const id=axisX[i-1]+','+sourceRow;
         if(!width[i-1]||cells.has(id)||formats.has(id)||spans.has(id)||covered.has(id))break;
         extra+=width[i-1];
       }
       if(extra){
         td.style.overflow='visible';
         // En édition, le champ doit pouvoir occuper le même espace que le
         // texte en lecture. Ne pas empiéter sur la prochaine cellule utile.
         if(input)textWidth='calc(100% + '+extra+'px)';
         td.style.clipPath='inset(0 -'+(extra-3)+'px 0 0)';
       }
     }
     if(input?.type==='checkbox'){
       Object.assign(input.style,{margin:'auto',display:'block',width:'18px',height:'18px',accentColor:'#1263a5'});
       // À faible zoom la coche seule devient une cible minuscule sur téléphone.
       if(!input.disabled){
         const label=add(td,'label');
         Object.assign(label.style,{display:'block',width:'100%',cursor:'pointer',margin:'0',padding:'0'});
         label.append(input);
       }
     }
     else if(input)Object.assign(input.style,{boxSizing:'border-box',display:'block',width:textWidth,minWidth:'0',padding:'0',background:'transparent',color:'inherit',textAlign:'inherit',border:'none',font:'inherit',boxShadow:'inset 0 -1px #3490cf'});
   }
 }
 const pos=m=>[(line.cells[m.x+1]?.offsetLeft??table.offsetWidth)+m.dx,(trList[m.y]?.offsetTop??table.offsetHeight)+m.dy];
 for(const img of images){
   const [x,y]=pos(img.from),[xx,yy]=img.to?pos(img.to):[x+img.w,y+img.h];
   if(!(x>=0&&y>=0&&xx>x&&yy>y&&xx<=table.offsetWidth+2&&yy<=table.offsetHeight+2))continue;
   const n=add(root,'img');n.alt='Illustration du classeur';n.src=img.src;
   Object.assign(n.style,{position:'absolute',left:x+'px',top:y+'px',width:(xx-x)+'px',height:(yy-y)+'px',objectFit:'contain',pointerEvents:'none'});
 }
 return root;
}
