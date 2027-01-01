// Testo formattato: pulizia, estrazione, calcoli e cifratura.
const BLOCK = 'h1 h2 h3 div pre blockquote ul ol li table tbody tr td'.split(' '), INLINE = 'b i u s mark br a img'.split(' ');
const ALIAS = { P: 'div', STRONG: 'b', EM: 'i', STRIKE: 's', DEL: 's', INS: 'u', TH: 'td', H4: 'h3', H5: 'h3', H6: 'h3', SECTION: 'div', ARTICLE: 'div' };
const DROP = new Set('SCRIPT STYLE TEMPLATE IFRAME OBJECT EMBED SVG MATH NOSCRIPT TITLE HEAD META LINK INPUT BUTTON SELECT TEXTAREA VIDEO AUDIO CANVAS FORM'.split(' '));
const parse = s => new DOMParser().parseFromString('<body>' + s, 'text/html').body;
export const clear = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Ricostruisce l'HTML da zero con i soli elementi e attributi ammessi
export function clean(html) {
  const walk = node => {
    let o = '';
    for (const c of node.childNodes) {
      if (c.nodeType === 3) { o += clear(c.data.replace(/\u200b/g, '')); continue; }
      if (c.nodeType !== 1 || DROP.has(c.nodeName.toUpperCase())) continue;
      const t = ALIAS[c.nodeName] || c.nodeName.toLowerCase();
      if (t === 'br') { o += '<br>'; continue; }
      if (t === 'img') { if (/^[\w-]+$/.test(c.dataset.id || '')) o += `<img data-id="${c.dataset.id}">`; continue; }
      let inner = walk(c), a = '';
      if (t === 'span') { const s = c.style; if (s.fontWeight >= 600 || s.fontWeight === 'bold') inner = `<b>${inner}</b>`; if (s.fontStyle === 'italic') inner = `<i>${inner}</i>`; const d = s.textDecorationLine || s.textDecoration || ''; if (d.includes('underline')) inner = `<u>${inner}</u>`; if (d.includes('line-through')) inner = `<s>${inner}</s>`; o += inner; continue; }
      if (!BLOCK.includes(t) && !INLINE.includes(t)) { o += inner; continue; }
      if (t === 'a') { const u = c.getAttribute('href') || ''; if (!/^(https?:\/\/|mailto:|tel:|#n-[\w-]+$)/i.test(u)) { o += inner; continue; } a = ` href="${clear(u)}"`; }
      if (t === 'ul' && ['check', 'dash'].includes(c.classList[0])) a = ` class="${c.classList[0]}"`;
      if (t === 'td' && /^\d{2,3}$/.test(c.dataset.w || '')) a = ` data-w="${c.dataset.w}"`; // larghezza della colonna
      if (t === 'li' && c.hasAttribute('data-d')) a = ' data-d=""';
      if (t === 'li' && /^\d{12,14}$/.test(c.dataset.r || '')) a += ` data-r="${c.dataset.r}"`; // scadenza della voce
      if (t[0] === 'h' && c.hasAttribute('data-c')) a = ' data-c=""';
      if (t === 'mark') { const k = [...c.classList].find(x => /^m[1-5]$/.test(x)); a = ` class="${k || 'm1'}"`; }
      o += `<${t}${a}>${inner}</${t}>`;
    }
    return o;
  };
  return walk(parse(html));
}
export function text(html) {
  let o = '';
  const w = n => { for (const c of n.childNodes) { if (c.nodeType === 3) o += c.data; else if (c.nodeName === 'BR') o += '\n'; else { const b = /^(H\d|DIV|PRE|BLOCKQUOTE|LI|TR|TABLE|UL|OL)$/.test(c.nodeName); if (b && o && !o.endsWith('\n')) o += '\n'; if (c.nodeName === 'LI' && c.parentNode.className === 'check') o += c.hasAttribute('data-d') ? '☑ ' : '☐ '; w(c); if (c.nodeName === 'TD') o += '\t'; if (b && !o.endsWith('\n')) o += '\n'; } } };
  w(parse(html)); return o.replace(/\u00a0/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}
export const title = html => text(html).split('\n').find(x => x.trim())?.replace(/^[☑☐] /, '').trim().slice(0, 120) || '';
export const TAG = /(^|[\s(])(#[\p{L}\d_-]*\p{L}[\p{L}\d_-]*)/gu;
export const tagsOf = html => [...new Set([...text(html).matchAll(TAG)].map(m => m[2].toLowerCase()))];

// Note matematiche: "12*3=" viene completato con il risultato
export function calc(s) {
  const m = s.match(/((?:[\d(]|[-−]\s*[\d(])[\d\s.,+\-−*×x/÷:^()%]*)=$/); if (!m) return null;
  const t = m[1].replace(/\s/g, '').replace(/,/g, '.').replace(/−/g, '-').replace(/[×x]/g, '*').replace(/[÷:]/g, '/');
  if (!/[\d)%][+\-*/^]/.test(t)) return null;
  let i = 0;
  const prim = () => { if (t[i] === '(') { i++; const v = sum(); if (t[i++] !== ')') throw 0; return v; } const n = /^\d+(\.\d+)?|^\.\d+/.exec(t.slice(i)); if (!n) throw 0; i += n[0].length; return +n[0]; };
  const post = () => { let v = prim(); while (t[i] === '%') { i++; v /= 100; } return v; };
  const un = () => t[i] === '-' ? (i++, -un()) : t[i] === '+' ? (i++, un()) : pow();
  const pow = () => { const v = post(); return t[i] === '^' ? (i++, v ** un()) : v; };
  const mul = () => { let v = un(); while ('*/'.includes(t[i]) && t[i]) v = t[i++] === '*' ? v * un() : v / un(); return v; };
  const sum = () => { let v = mul(); while ('+-'.includes(t[i]) && t[i]) v = t[i++] === '+' ? v + mul() : v - mul(); return v; };
  try { const v = sum(); return i === t.length && isFinite(v) ? v.toLocaleString('it-IT', { maximumFractionDigits: 6, useGrouping: false }) : null; } catch { return null; }
}

// AES-GCM con chiave derivata dalla password
const b64 = b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s); }, un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const keys = new Map();
async function key(p, s) {
  const k = s + '\0' + p; if (keys.has(k)) return keys.get(k);
  const m = await crypto.subtle.importKey('raw', new TextEncoder().encode(p), 'PBKDF2', false, ['deriveKey']);
  const r = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: un64(s), iterations: 600000, hash: 'SHA-256' }, m, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  if (keys.size > 40) keys.clear(); keys.set(k, r); return r;
}
export async function seal(t, p, s = b64(crypto.getRandomValues(new Uint8Array(16)))) { const iv = crypto.getRandomValues(new Uint8Array(12)); return { s, iv: b64(iv), d: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(p, s), new TextEncoder().encode(t))) }; }
export async function unseal(l, p) { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(l.iv) }, await key(p, l.s), un64(l.d))); }
