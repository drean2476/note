// Lettura di archivi zip, note di Google Keep (Takeout) e file di testo. Solo trasformazioni: il salvataggio sta in app.js
import { clear } from './text.js';

// Elenco dei file di uno zip senza caricarlo tutto in memoria
export async function zip(file) {
  const tail = new DataView(await file.slice(Math.max(0, file.size - 65557)).arrayBuffer()); let e = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) if (tail.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('zip');
  const size = tail.getUint32(e + 12, true), off = tail.getUint32(e + 16, true); if (off === 0xffffffff) throw new Error('zip64');
  const d = new DataView(await file.slice(off, off + size).arrayBuffer()), out = new Map(), td = new TextDecoder();
  for (let p = 0; p + 46 <= d.byteLength && d.getUint32(p, true) === 0x02014b50;) {
    const m = d.getUint16(p + 10, true), cs = d.getUint32(p + 20, true), us = d.getUint32(p + 24, true), nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), cl = d.getUint16(p + 32, true), at = d.getUint32(p + 42, true);
    const name = td.decode(new Uint8Array(d.buffer, d.byteOffset + p + 46, nl)); p += 46 + nl + xl + cl;
    if (!name.endsWith('/')) out.set(name, { size: us, blob: async (max = 3e7) => {
      if (us > max) throw new Error('grande');
      const l = new DataView(await file.slice(at, at + 30).arrayBuffer()), s = at + 30 + l.getUint16(26, true) + l.getUint16(28, true), b = file.slice(s, s + cs);
      return m === 0 ? b : m === 8 ? new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : Promise.reject(new Error('zip'));
    } });
  }
  return out;
}

const link = s => clear(s).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)]/g, u => `<a href="${u}">${u}</a>`);
const div = s => `<div>${s || '<br>'}</div>`;
const hash = s => { let a = 5381, b = 52711; for (const c of s) { a = (a * 33 ^ c.codePointAt(0)) >>> 0; b = (b * 31 + c.codePointAt(0)) >>> 0; } return a.toString(36) + b.toString(36); };

// Una nota di Keep; null se il file non lo è o se la nota era nel cestino
export function keep(j) {
  if (!j || typeof j !== 'object' || !('userEditedTimestampUsec' in j) || !(typeof j.textContent === 'string' || Array.isArray(j.listContent) || Array.isArray(j.attachments))) return null;
  if (j.isTrashed) return null;
  const m = Math.round(j.userEditedTimestampUsec / 1e3) || Date.now(), cr = Math.round(j.createdTimestampUsec / 1e3) || m;
  let L = String(j.textContent || '').split('\n'), t = String(j.title || '').trim(); const items = Array.isArray(j.listContent) ? j.listContent : [];
  if (!t && L[0].trim() && L[0].length <= 120) t = L.shift().trim(); while (L.length && !L[0].trim()) L.shift(); while (L.length && !L.at(-1).trim()) L.pop();
  let h = `<h1>${clear(t || (items.length ? 'Lista' : 'Nota di Keep'))}</h1>` + L.map(x => div(link(x))).join('');
  if (items.length) h += '<ul class="check">' + items.map(x => `<li${x.isChecked ? ' data-d=""' : ''}>${link(String(x.text || '')) || '<br>'}</li>`).join('') + '</ul>';
  for (const a of Array.isArray(j.annotations) ? j.annotations : []) if (/^https?:\/\//.test(a?.url || '') && !h.includes(clear(a.url))) h += div(`<a href="${clear(a.url)}">${clear(a.title || a.url)}</a>`);
  const tags = (Array.isArray(j.labels) ? j.labels : []).map(l => '#' + String(l?.name || '').trim().replace(/[^\p{L}\d_-]+/gu, '-').replace(/^-+|-+$/g, '')).filter(x => /\p{L}/u.test(x));
  if (tags.length) h += div(clear(tags.join(' ')));
  return { id: 'keep-' + hash(cr + '|' + t + '|' + (j.createdTimestampUsec || '')), h, m, cr, p: !!j.isPinned, arch: !!j.isArchived, files: (Array.isArray(j.attachments) ? j.attachments : []).filter(a => /^image\//.test(a?.mimetype || '')).map(a => String(a.filePath || '')) };
}

const inline = s => link(s).replace(/`([^`]+)`/g, '$1').replace(/\*\*(.+?)\*\*|__(.+?)__/g, (_, a, b) => `<b>${a || b}</b>`).replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>').replace(/~~(.+?)~~/g, '<s>$1</s>');
// Testo semplice o Markdown
export function plain(name, text, when) {
  const base = name.replace(/^.*\//, '').replace(/\.(txt|md|markdown)$/i, '').trim(), md = /\.(md|markdown)$/i.test(name), L = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').split('\n');
  let h = '', list = '', pre = null, has = false;
  const end = () => { if (list) { h += list === 'ol' ? '</ol>' : '</ul>'; list = ''; } }, li = (k, x) => { if (list !== k) { end(); h += k === 'ol' ? '<ol>' : k ? `<ul class="${k}">` : '<ul>'; list = k || 'ul'; } h += x; };
  for (const l of L) {
    if (!md) { h += div(link(l)); continue; }
    let m;
    if (/^```/.test(l)) { if (pre === null) { end(); pre = []; } else { h += `<pre>${clear(pre.join('\n'))}</pre>`; pre = null; } continue; }
    if (pre !== null) { pre.push(l); continue; }
    if (m = l.match(/^(#{1,6})\s+(.*)/)) { end(); const n = Math.min(3, m[1].length); if (n === 1 && !h) has = true; h += `<h${n}>${inline(m[2])}</h${n}>`; }
    else if (m = l.match(/^\s*[-*+]\s+\[([ xX])\]\s+(.*)/)) li('check', `<li${m[1] === ' ' ? '' : ' data-d=""'}>${inline(m[2])}</li>`);
    else if (m = l.match(/^\s*[-*+]\s+(.*)/)) li(list === 'ul' ? 'ul' : '', `<li>${inline(m[1])}</li>`);
    else if (m = l.match(/^\s*\d+[.)]\s+(.*)/)) li('ol', `<li>${inline(m[1])}</li>`);
    else if (m = l.match(/^>\s?(.*)/)) { end(); h += `<blockquote>${inline(m[1])}</blockquote>`; }
    else { end(); if (l.trim() || (h && !/<\/h\d>$/.test(h))) h += div(inline(l)); }
  }
  if (pre) h += `<pre>${clear(pre.join('\n'))}</pre>`; end();
  h = h.replace(/(<div><br><\/div>)+$/, '');
  return { id: 'file-' + hash(name + '|' + text), h: (has ? '' : `<h1>${clear(base || 'Testo')}</h1>`) + h, m: when || Date.now(), cr: when || Date.now() };
}
