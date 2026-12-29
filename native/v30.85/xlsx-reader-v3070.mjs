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
  check(![...files.keys()].some(n => /(?:vbaProject\.bin$|^xl\/(?:macrosheets|activeX)\/)/i.test(n)), 'XLSX_MACRO');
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
function sharedStrings(xml) {
  const result = [];
  if (!xml) return result;
  let phonetic = false, s = null;
  parse(xml, 'sst', tag => {
    if (tag === 'si') s = '';
    if (tag === 'rPh') phonetic = true;
  }, (tag, text) => {
    if (tag === 'rPh') phonetic = false;
    if (tag === 't' && s !== null && !phonetic) { s += decode(text); limit(s.length <= 32768); }
    if (tag === 'si') { limit(result.length < 100000); result.push(s); s = null; }
  });
  return result;
}
function formats(xml) {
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
      const code = (custom.get(id) || '').replace(/"[^"]*"|\\.|\[[^\]]*\]/g,'').split(';')[0].toLowerCase();
      const date = [14,15,16,17,22].includes(id) || /[dy]/.test(code);
      limit(styles.length < 32768);
      styles.push({ general: id === 0 || code === 'general', date, month: (id === 17 || (code.includes('y') && code.includes('m') && !code.includes('d'))),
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
function display(c, state) {
  const s = c.value;
  if (s === null || s === '') return '';
  limit(s.length <= 32768);
  if (c.a.t === 's') {
    check(/^\d+$/.test(s) && +s < state.strings.length, 'XLSX_SHARED');
    return state.strings[+s];
  }
  if (c.a.t === 'b') { check(/^[01]$/.test(s)); return s === '1' ? 'TRUE' : 'FALSE'; }
  if (c.a.t === 'd') { check(/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(s)); return s.slice(0,10); }
  if (['str','inlineStr','e'].includes(c.a.t)) return s;
  check(!c.a.t || c.a.t === 'n', 'XLSX_CELL');
  const fmt = state.styles[c.a.s ?? 0], n = Number(s);
  check(Number.isFinite(n), 'XLSX_NUMBER');
  if (fmt?.date && n >= 0 && n < 2958466) {
    const serial = Math.floor(n);
    check(state.date1904 || serial !== 60, 'XLSX_FICTITIOUS_DATE');
    const day = state.date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, serial < 60 ? 31 : 30);
    return new Date(day + serial * 86400000).toISOString().slice(0, fmt.month ? 7 : 10);
  }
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
      current = { number, cells: [] };
      x = 0;
      y = number;
    } else if (tag === 'c' && current) {
      const a = attrs(raw), pos = a.r ? coord(a.r) : {x:x+1,y};
      check(!cell && pos.y === y && x < pos.x && pos.x <= 16384, 'XLSX_COORD');
      x = pos.x;
      cell = { a, value:null, formula:null };
    } else if (tag === 'rPh') phonetic = true;
  }, (tag, text) => {
    if (tag === 'rPh') phonetic = false;
    if (tag === 'row') {
      check(current && !cell, 'XLSX_ROW');
      if (current.cells.length) rows.push(current);
      current = null;
    }
    if (!cell) return;
    if (tag === 'f') {
      check(cell.formula === null, 'XLSX_CELL');
      cell.formula = decode(text);
      limit(cell.formula.length <= 32768);
    } else if (tag === 'v') cell.value = decode(text);
    else if (tag === 't' && cell.a.t === 'inlineStr' && !phonetic) {
      cell.value = (cell.value || '') + decode(text);
      limit(cell.value.length <= 32768);
    } else if (tag === 'c') {
      const {formula, value:raw} = cell, type = cell.a.t || 'n';
      const hasFormula = formula !== null;
      if (hasFormula || raw !== null) {
        const value = display(cell, state);
        const cached = raw !== null && (raw !== '' || type === 'str');
        limit(--state.cells >= 0 && (state.chars -= value.length + (formula?.length || 0)) >= 0);
        current.cells.push({address:address(x,y),column:x,type,raw,value,formula,hasFormula,cached});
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
  const {list,date1904} = await workbook(read);
  const state = {date1904, cells:120000, chars:3 * MiB,
    strings:sharedStrings(await read('xl/sharedStrings.xml', true)),
    styles:formats(await read('xl/styles.xml', true))};
  const sheets = [];
  for (const sheet of list) {
    const rows = sheetRows(await read(sheet.file), state);
    sheets.push({...sheet,rows});
  }
  check(sheets.some(s=>!s.hidden), 'XLSX_SHEET');
  return {sheets};
}
