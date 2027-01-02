import icons from './icons.js';
import fileCfg from './config.js';
import * as S from './store.js';
import * as G from './google.js';
import * as I from './importa.js';
import { clean, clear, text, title, tagsOf, calc, seal, unseal } from './text.js';

// Versione del sito; nell'app Android si legge dall'APK installato
const APP = { v: '6.0', b: 27 };
const PREVIEW = !!self.PREVIEW, APK = window.Android || null;   // APK: ponte con l'app Android
const $ = id => document.getElementById(id);
const svg = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 -960 960 960'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', icons[n]); s.append(p); return s; };
// Crea elementi senza mai interpretare il testo come HTML
const h = (tag, a = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(a)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v; else if (k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter(x => x != null && x !== false)); return e;
};
document.querySelectorAll('[data-i]').forEach(e => e.append(svg(e.dataset.i)));
const btn = (i, l, f, c = '') => h('button', { class: 'ib ' + c, 'aria-label': l, title: l, onclick: f }, svg(i));

const SEEDS = { viola: '#7b4dff', blu: '#0a6cff', verde: '#2e9e4f', corallo: '#ff5a3c', ambra: '#b98500', rosa: '#e0287d' };
const read = (k, d) => { try { return JSON.parse(localStorage[k]) ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage[k] = JSON.stringify(v); } catch { } };
let firstRun = false; try { firstRun = !localStorage.prefs; } catch { }
const prefs = { theme: 'auto', seed: 'blu', view: 'list', sort: 'u', group: true, size: 'm', sink: true, ...read('prefs', {}) };
if (prefs.view === 'grid') prefs.view = 'gallery';
if (!read('stile5', 0)) { if (prefs.seed === 'viola') prefs.seed = 'blu'; keep('stile5', 1); } // dalla 5.0 il colore di partenza è il blu; chi ne ha scelto un altro lo conserva
const DAY = 864e5;
const ICO = { rosso: '#ff453a', arancio: '#ff8a1f', giallo: '#e8a800', verde: '#2fb457', acqua: '#12a8b8', blu: '#2f86ff', viola: '#9a5cff', rosa: '#ff4f8b', grigio: '#8e8e93' };
const spot = c => h('i', { class: 'spot', style: ICO[c] ? 'background:' + ICO[c] : null });
const FI = {home: 'Casa', work: 'Lavoro', flight: 'Viaggi', restaurant: 'Cucina', shopping_cart: 'Spesa', school: 'Studio', fitness_center: 'Palestra', favorite: 'Cuore', star: 'Stella', music_note: 'Musica', movie: 'Film', book_2: 'Libri', pets: 'Animali', savings: 'Risparmi', payments: 'Soldi', directions_car: 'Auto', sports_esports: 'Giochi', code: 'Codice', event: 'Calendario', group: 'Persone', child_care: 'Bambini', local_florist: 'Piante', celebration: 'Feste', medical_services: 'Salute', photo_camera: 'Foto', key: 'Chiavi', build: 'Lavori', checkroom: 'Vestiti', lightbulb: 'Idee', palette: 'Arte'};
// Segno della cartella: l'icona scelta oppure un puntino, nel suo colore
const sign = f => Object.hasOwn(FI, f.i || '') ? tint(svg(f.i + '-fill'), f.c) : spot(f.c);
const iconPick = (val, col, set) => h('div', { class: 'ipick' }, ['', ...Object.keys(FI)].map(k => h('button', { type: 'button', 'aria-label': FI[k] || 'Nessuna icona', title: FI[k] || 'Nessuna icona', 'aria-pressed': String(k === (val || '')), onclick: () => set(k) }, sign({ i: k, c: col }))));
const tint = (e, c) => { if (ICO[c]) e.style.color = ICO[c]; return e; };
const swatches = (val, set, first) => h('div', { class: 'sw' }, [['', first], ...Object.entries(ICO)].map(([k, c]) => h('button', { type: 'button', 'aria-label': k || 'Predefinito', 'aria-pressed': String(k === (val || '')), style: 'background:' + c, onclick: () => set(k) }, k === (val || '') ? svg('check') : '')));
let where = 'all', cur = null, clientId = '', sel = null;   // where: 'all', 'x', '#tag' oppure id cartella ('' = Note)

/* ---------- Tema ---------- */
const mq = matchMedia('(prefers-color-scheme:dark)');
function theme() {
  keep('prefs', prefs);
  const r = document.documentElement, host = PREVIEW && r.dataset.theme;
  r.toggleAttribute('data-amoled', prefs.theme === 'amoled'); r.toggleAttribute('data-noglass', prefs.glass === false);
  const ic = prefs.icon === 'tema' ? 'var(--primary)' : ICO[prefs.icon]; ic ? r.style.setProperty('--ic', ic) : r.style.removeProperty('--ic');
  r.toggleAttribute('data-dark', prefs.theme === 'amoled' || prefs.theme === 'dark' || (prefs.theme === 'auto' && (APK ? APK.isDark() : host ? host === 'dark' : mq.matches)));
  r.dataset.seed = prefs.seed; r.dataset.size = prefs.size;
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = getComputedStyle(r).getPropertyValue('--surface').trim(); if (m) m.content = getComputedStyle(document.body).backgroundColor; paintBars(); if (cur) hydrate(ed);
}
mq.addEventListener('change', theme);
function paintBars() { if (!APK) return; const c = getComputedStyle(document.body.classList.contains('open') && innerWidth < 640 ? $('editor') : document.body).backgroundColor, v = c.match(/[\d.]+/g), k = /^color\(/.test(c) ? 255 : 1; if (v) APK.setBars(document.documentElement.hasAttribute('data-dark'), ...v.slice(0, 3).map(x => Math.round(x * k))); }
if (APK) { const bo = new MutationObserver(paintBars); bo.observe(document.body, { attributeFilter: ['class'] }); }
if (PREVIEW) { const mo = new MutationObserver(theme); mo.observe(document.documentElement, { attributeFilter: ['data-theme'] }); }

/* ---------- Tasto Indietro: ogni livello aperto è una voce della cronologia ---------- */
const layers = [];
const openLayer = close => { layers.push(close); if (!PREVIEW) history.pushState({ n: layers.length }, ''); };
const back = () => PREVIEW ? layers.pop()?.() : history.back();
addEventListener('popstate', () => layers.pop()?.());
addEventListener('keydown', e => { if (e.key === 'Escape' && layers.length) { e.preventDefault(); back(); } });
const closeThen = f => { if (PREVIEW) { back(); setTimeout(f); } else { addEventListener('popstate', () => setTimeout(f), { once: true }); back(); } };

/* ---------- Dati ---------- */
const all = () => [...S.notes.values()].filter(n => !n.del);
const live = () => all().filter(n => !n.k);
const folders = () => all().filter(n => n.k === 'f').sort((a, b) => (a.o ?? 1e9) - (b.o ?? 1e9) || a.name.localeCompare(b.name, 'it'));
const cache = new Map();
const ownText = li => { const c = li.cloneNode(true); c.querySelectorAll('ul,ol').forEach(x => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
const openOf = x => { const t = h('template'); t.innerHTML = x; return [...t.content.querySelectorAll('ul.check>li')].map((li, i) => ({ i, d: li.hasAttribute('data-d'), x: ownText(li), at: +li.getAttribute('data-r') || 0 })).filter(o => !o.d && o.x); };
function info(n) { // testo e tag ricavati una sola volta per versione
  let c = cache.get(n.id);
  if (!c || c.u !== n.u) cache.set(n.id, c = { u: n.u, x: n.lock ? '' : text(n.h), tags: n.lock ? [] : tagsOf(n.h), check: /class="check"/.test(n.h), tot: n.lock ? 0 : (n.h.match(/<ul class="check">[\s\S]*?<\/ul>/g) || []).join('').split('<li').length - 1, open: n.lock || !/class="check"/.test(n.h) ? [] : openOf(n.h), att: /<img|<table/.test(n.h), img: /<img data-id="(?!a-)/.test(n.h), aud: /<img data-id="a-/.test(n.h), tab: /<table/.test(n.h) });
  return c;
}
const flat = s => (s || '').toLowerCase().replace(/[\u00c0-\u024f]/g, c => c.normalize('NFD')[0]); // senza accenti, stessa lunghezza
const norm = s => (s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const allTags = () => [...new Set(live().filter(n => n.s !== 'x' && !shutLk(n)).flatMap(n => info(n).tags))].sort((a, b) => a.localeCompare(b, 'it'));
const inside = id => { const o = [id], fs = folders(); for (let i = 0; i < o.length; i++) fs.forEach(f => { if (f.pa === o[i] && o[i] && !o.includes(f.id)) o.push(f.id); }); return o; };
const homeOf = n => S.notes.get(n.f)?.del || !S.notes.has(n.f) ? '' : n.f;
function within(w) {
  const L = live().filter(n => !shutLk(n));
  if (w === 'x') return L.filter(n => n.s === 'x');
  const A = L.filter(n => n.s !== 'x');
  if (w === 'all') return A; if (isR(w)) return [];
  if (w[0] === '#') return A.filter(n => info(n).tags.includes(w));
  const q = S.notes.get(w)?.q;
  if (q) return A.filter(n => { const i = info(n), t = [...q.tags.map(x => i.tags.includes(x)), ...(q.has || []).map(k => k === 'lock' ? !!n.lock : k === 'pin' ? !!n.p : i[k])]; return t.length && (q.any ? t.some(Boolean) : t.every(Boolean)); });
  const ids = inside(w); return A.filter(n => ids.includes(homeOf(n)));
}
const nameOf = w => w === 'all' ? 'Note' : isR(w) ? RV.find(v => v[0] === w)[2] : w === 'x' ? 'Cestino' : w === '' ? 'Nessuna cartella' : w[0] === '#' ? w : S.notes.get(w)?.name || 'Note';
const real = w => w && w !== 'all' && !isR(w) && w !== 'x' && w[0] !== '#' && !S.notes.get(w)?.q ? w : '';

/* ---------- Cartelle ---------- */
const chain0 = id => { const o = []; for (let f = S.notes.get(id); f?.k === 'f' && !o.includes(f.id); f = S.notes.get(f.pa)) o.push(f.id); return o; };
function drawFolders() {
  if (isR(where)) { const n = agenda(), c = { oggi: n.late.length + n.today.length, 'r-prog': n.all.length, 'r-tutti': n.all.length + tasks().filter(t => !t.dn && !t.r).length }; $('folders').replaceChildren(...RV.map(([w, , t]) => h('button', { 'aria-pressed': String(where === w), onclick: () => go(w) }, t, c[w] ? h('em', {}, String(c[w])) : ''))); return; }
  const fs = folders(), path = chain0(where), kids = pa => fs.filter(f => !f.q && (pa ? f.pa === pa : !f.pa || !S.notes.has(f.pa) || S.notes.get(f.pa).del));
  const chip = (w, i, t, sub) => { const f = S.notes.get(w), e = h('button', { class: sub ? 'sub' : '', 'aria-pressed': String(where === w) }, f && sign(f), t, f?.lk && svg(pws.length ? 'lock_open' : 'lock-fill')); if (f) press(e, () => folderMenu(f)); e.addEventListener('click', () => go(w)); return e; };
  // Le sottocartelle compaiono accanto alla cartella quando la si apre
  const tree = (pa, d) => kids(pa).flatMap(f => [chip(f.id, 'folder', f.name, d), ...(path.includes(f.id) ? tree(f.id, d + 1) : [])]);
  const trashChip = () => { const e = chip('x', 'delete', 'Cestino'); e.classList.add('bin'); return e; };
  const box = $('folders'), x = box.scrollLeft;
  box.replaceChildren(chip('all', '', 'Tutte'), ...tree('', 0), trashChip(), ...fs.filter(f => f.q).map(f => chip(f.id, 'folder_special', f.name)), ...allTags().map(t => chip(t, '', t)),
    h('button', { class: 'plus', 'aria-label': 'Nuova cartella', onclick: newFolder }, svg('add')));
  box.scrollLeft = x;
}
const newFolder = () => sheet(h('h2', {}, 'Nuova cartella'), h('div', { class: 'group', style: 'margin-top:14px' }, item('create_new_folder', 'Cartella', 'Ci sposti le note che vuoi', () => folderSheet()), item('folder_special', 'Cartella smart', 'Raccoglie da sola le note con certi tag o contenuti', () => smartSheet())));
function go(w) { if (isR(where) !== isR(w)) { const L = $('list'); L.classList.remove('swap'); void L.offsetWidth; L.classList.add('swap'); } lastW[isR(w) ? 'r' : 'n'] = w; where = w; if (sel) back(); $('q').value = ''; filt.clear(); finding = false; $('main').scrollTop = 0; render(); { const b = $('folders'), c = b.querySelector('[aria-pressed=true]'); if (c) b.scrollTo({ left: c.offsetLeft - b.offsetLeft - (b.clientWidth - c.offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth' }); } auto(); }
const blank = (k, o) => ({ id: S.uid(), k, cr: Date.now(), ...o });
// Modifica di una cartella: ogni scelta si applica subito, senza salvare
const liveEdit = (f, get) => { let t; const now = () => { clearTimeout(t); const c = S.notes.get(f.id), o = get(); if (!c || c.del || !o || Object.keys(o).every(k => JSON.stringify(o[k]) === JSON.stringify(c[k]))) return; S.save({ ...c, ...structuredClone(o) }, true); }; return { now, soon: () => { clearTimeout(t); t = setTimeout(now, 350); } }; };
const sheetHead = (t, live) => live ? h('div', { class: 'shead' }, h('h2', {}, t), btn('close', 'Chiudi', back)) : h('h2', {}, t);
function folderSheet(f) {
  let c = f?.c || '', ico = f?.i || '';
  const i = h('input', { class: 'field', id: 'fname', placeholder: 'Nome', 'aria-label': 'Nome della cartella', maxlength: 60, value: f?.name || '' });
  const no = f ? inside(f.id) : [], par = h('select', { class: 'field', id: 'fpar', 'aria-label': 'Posizione' }, h('option', { value: '' }, 'Nessuna cartella superiore'), folders().filter(x => !x.q && !no.includes(x.id)).map(x => h('option', { value: x.id }, 'Dentro ' + x.name)));
  par.value = f ? f.pa || '' : real(where); if (par.selectedIndex < 0) par.value = '';
  const get = () => ({ ...(i.value.trim() ? { name: i.value.trim() } : {}), pa: par.value, c, i: ico }), live = f && liveEdit(f, get);
  const cols = h('div'), dc = () => cols.replaceChildren(h('h3', {}, 'Icona'), iconPick(ico, c, k => { ico = k; dc(); live?.now(); }), h('h3', {}, 'Colore'), swatches(c, k => { c = k; dc(); live?.now(); }, 'var(--outline)')); dc();
  if (live) { i.oninput = live.soon; i.onchange = par.onchange = live.now; }
  sheet(sheetHead(f ? 'Modifica cartella' : 'Nuova cartella', live), h('form', { onsubmit: e => { e.preventDefault(); if (live) { live.now(); return back(); } if (!i.value.trim()) return i.focus(); S.save({ ...blank('f'), ...get() }, true); back(); } }, i, par, cols,
    live ? '' : h('div', { class: 'acts end' }, h('button', { class: 'btn text', type: 'button', onclick: back }, 'Annulla'), h('button', { class: 'btn fill' }, 'Crea'))));
  if (!f) i.focus();
}
function smartSheet(f) {
  let c = f?.c || '', ico = f?.i || '';
  const q = f ? structuredClone(f.q) : { tags: [], has: [], any: false }; q.has ||= [];
  const i = h('input', { class: 'field', id: 'fname', placeholder: 'Nome', 'aria-label': 'Nome della cartella smart', maxlength: 60, value: f?.name || '' }), box = h('div');
  const full = () => q.tags.length || q.has.length, get = () => ({ ...(i.value.trim() ? { name: i.value.trim() } : {}), ...(full() ? { q } : {}), c, i: ico }), live = f && liveEdit(f, get);
  const cols = h('div'), dc = () => cols.replaceChildren(h('h3', {}, 'Icona'), iconPick(ico, c, k => { ico = k; dc(); live?.now(); }), h('h3', {}, 'Colore'), swatches(c, k => { c = k; dc(); live?.now(); }, 'var(--outline)')); dc();
  const upd = () => { draw(); live?.now(); if (live && !full()) snack('Serve almeno un filtro'); };
  const tog = (arr, v, l) => h('button', { type: 'button', 'aria-pressed': String(arr.includes(v)), onclick: () => { const k = arr.indexOf(v); k < 0 ? arr.push(v) : arr.splice(k, 1); upd(); } }, l);
  const tags = [...new Set([...allTags(), ...q.tags])];
  const draw = () => box.replaceChildren(h('h3', {}, 'Includi le note che soddisfano'), seg([[false, 'Tutti i filtri'], [true, 'Almeno uno']], q.any, v => { q.any = v; upd(); }),
    tags.length ? h('h3', {}, 'Tag') : h('p', {}, 'Scrivi #parola in una nota per creare un tag.'), h('div', { class: 'tagbox' }, tags.map(t => tog(q.tags, t, t))),
    h('h3', {}, 'Contenuto'), h('div', { class: 'tagbox' }, [['check', 'Liste da spuntare'], ['att', 'Allegati e tabelle'], ['pin', 'Fissate'], ['lock', 'Bloccate']].map(([k, l]) => tog(q.has, k, l))));
  draw(); if (live) { i.oninput = live.soon; i.onchange = live.now; }
  sheet(sheetHead(f ? 'Modifica cartella smart' : 'Nuova cartella smart', live), i, box, cols,
    !live && h('div', { class: 'acts end' }, h('button', { class: 'btn text', onclick: back }, 'Annulla'), h('button', { class: 'btn fill', onclick: () => { if (!i.value.trim()) return i.focus(); if (!full()) return snack('Scegli almeno un filtro'); S.save({ ...blank('f'), ...get() }, true); back(); } }, 'Crea')));
}
const lkMenu = f => sheet(h('h2', {}, f.name), h('div', { class: 'group', style: 'margin-top:14px' }, item('lock_open', 'Sblocca', f.lk ? 'Poi potrai modificarla o eliminarla' : 'Contiene una cartella bloccata', () => closeThen(() => openFolder()))));
function folderMenu(f) {
  if (!f.q && !pws.length && inside(f.id).some(i => S.notes.get(i)?.lk)) return lkMenu(f);
  sheet(h('h2', {}, f.name), h('div', { class: 'group', style: 'margin-top:14px' }, item('edit', 'Modifica', null, () => f.q ? smartSheet(f) : folderSheet(f)),
    folders().filter(x => !x.q === !f.q && (x.pa || '') === (f.pa || '')).length > 1 && item('swap_vert', 'Riordina le cartelle', null, () => orderSheet('Ordina le cartelle', folders().filter(x => !x.q === !f.q && (x.pa || '') === (f.pa || '')).map(x => [x.id, x.name, sign(x)]), 'o')),
    !f.q && (f.lk ? item('lock_open', 'Rimuovi il blocco', 'Le note tornano normali', () => closeThen(() => unlockFolder(f))) : !lkOf(f.pa) && item('lock', 'Blocca cartella', 'Cifra e nasconde le note', () => lockFolder(f))),
    item('delete', 'Elimina cartella', f.q ? 'Le note restano dove sono' : 'Le note vanno nel Cestino', () => closeThen(async () => {
      const ids = f.q ? [f.id] : inside(f.id);
      if (!f.q) for (const n of within(f.id)) await S.save({ ...n, s: 'x', dx: Date.now() }, true);
      for (const i of ids) await S.destroy(S.notes.get(i));
      if (ids.includes(where)) where = 'all'; render();
    }), 'danger')));
}

/* ---------- Illustrazioni per gli elenchi vuoti ---------- */
const SHEET = '<ellipse class="sh" cx="120" cy="182" rx="62" ry="6"/><g class="fl"><rect class="b" x="74" y="40" width="92" height="120" rx="18" transform="rotate(-9 120 100)"/><rect class="f" x="74" y="36" width="92" height="124" rx="18"/>';
const ART = {
  note: SHEET + '<path class="t" d="M90 62h34"/><path class="ln l1" pathLength="1" d="M90 86h60"/><path class="ln l2" pathLength="1" d="M90 104h54"/><path class="ln l3" pathLength="1" d="M90 122h34"/></g><g class="pen"><path class="p1" d="M0 0l5-15 11 8z"/><path class="p2" d="M5-15L33-55a7 7 0 0 1 11 8L16-7z"/><path class="p3" d="M28-48l11 8 5-7a7 7 0 0 0-11-8z"/></g>',
  search: SHEET + '<path class="t" d="M90 62h34"/><path class="ln" d="M90 86h60M90 104h54M90 122h34"/></g><g class="lens"><circle class="g" cx="0" cy="0" r="24"/><path class="h" d="M18 18l19 19"/></g>',
  bin: '<ellipse class="sh" cx="120" cy="182" rx="50" ry="6"/><path class="f" d="M82 76h76l-7 84a14 14 0 0 1-14 13h-34a14 14 0 0 1-14-13z"/><path class="ln" d="M106 98l3 50M134 98l-3 50"/><g class="lid"><rect class="r" x="74" y="60" width="92" height="14" rx="7"/><path class="rl" d="M106 60v-5a8 8 0 0 1 8-8h12a8 8 0 0 1 8 8v5"/></g><path class="sp" d="M178 44v12M172 50h12M62 88v8M58 92h8"/>'
};
const art = k => { const t = h('template'); t.innerHTML = `<svg class="art a-${k}" viewBox="40 14 160 178" aria-hidden="true">${ART[k]}</svg>`; return t.content.firstChild; };

/* ---------- Ricerca ---------- */
let finding = false; const filt = new Set();
const FILT = [['img', 'image', 'Foto', n => info(n).img], ['aud', 'graphic_eq', 'Audio', n => info(n).aud], ['check', 'checklist', 'Liste', n => info(n).check], ['tab', 'table', 'Tabelle', n => info(n).tab], ['rem', 'notifications', 'Promemoria', n => !!effR(n)], ['lock', 'lock', 'Bloccate', n => !!n.lock], ['pin', 'keep', 'Fissate', n => !!n.p]];
let fdate = null; // [etichetta, dal, al]
FILT.unshift(['date', 'calendar_month', 'Data', n => !fdate || (mod(n) >= fdate[1] && mod(n) < fdate[2])]);
const photoText = n => n.lock ? '' : imgIds(n.h).map(i => { const o = S.notes.get('o-' + i); return o?.del ? '' : o?.tx || ''; }).filter(Boolean).join('\n');
function dateSheet() {
  const day = k => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + k); return +d; }, y = new Date().getFullYear(), set = v => closeThen(() => { fdate = v; v ? filt.add('date') : filt.delete('date'); finding = !!filt.size || !!$('q').value.trim(); render(); });
  const L = [['Oggi', day(0), 9e15], ['Ultimi 7 giorni', day(-6), 9e15], ['Ultimi 30 giorni', day(-29), 9e15], ['Quest’anno', +new Date(y, 0, 1), 9e15], ['Anno scorso', +new Date(y - 1, 0, 1), +new Date(y, 0, 1)]], iso = t => t && t < 9e15 ? new Date(t - new Date(t).getTimezoneOffset() * 6e4).toISOString().slice(0, 10) : '';
  const a = h('input', { type: 'date', class: 'field', 'aria-label': 'Dal', value: iso(fdate?.[1]) }), b = h('input', { type: 'date', class: 'field', 'aria-label': 'Al', value: fdate?.[2] < 9e15 ? iso(fdate[2] - DAY / 2) : '' }), at = v => { const [Y, M, D] = v.split('-').map(Number); return +new Date(Y, M - 1, D); }, f = t => dt(t, { day: 'numeric', month: 'short' });
  sheet(h('h2', {}, 'Data della nota'), h('p', {}, 'Conta l’ultima modifica.'), h('div', { class: 'group', style: 'margin-top:12px' }, item(fdate ? 'history' : 'check', 'Qualsiasi data', null, () => set(null)), L.map(v => item(fdate?.[0] === v[0] ? 'check' : 'today', v[0], null, () => set(v)))),
    h('h3', {}, 'Scegli il periodo'), h('div', { class: 'two' }, h('label', {}, 'Dal', a), h('label', {}, 'Al', b)), h('div', { class: 'acts end' }, h('button', { class: 'btn fill', onclick: () => { let x = a.value ? at(a.value) : 0, z = b.value ? at(b.value) : 0; if (!x && !z) return snack('Scegli almeno una data'); if (x && z && z < x) [x, z] = [z, x]; const e = z ? new Date(z) : 0; if (e) e.setDate(e.getDate() + 1); set([x && z ? `${f(x)} – ${f(z)}` : x ? 'Dal ' + f(x) : 'Fino al ' + f(z), x, e ? +e : 9e15]); } }, 'Applica')));
}
const words = () => flat($('q').value).split(/\s+/).filter(Boolean);
// Evidenzia le parole cercate; il testo resta testo
function hl(t, ws) {
  if (!ws.length) return [t]; const f = flat(t), on = new Uint8Array(t.length);
  for (const w of ws) for (let i = -1; (i = f.indexOf(w, i + 1)) >= 0;) on.fill(1, i, i + w.length);
  const o = []; for (let i = 0; i < t.length;) { let j = i; while (j < t.length && on[j] === on[i]) j++; const x = t.slice(i, j); o.push(on[i] ? h('mark', { class: 'hit' }, x) : x); i = j; } return o;
}
function drawFilters() {
  $('folders').replaceChildren(...FILT.map(([k, i, l]) => h('button', { 'aria-pressed': String(filt.has(k)), onclick: () => { if (k === 'date') return dateSheet(); filt.has(k) ? filt.delete(k) : filt.add(k); render(); } }, svg(i), k === 'date' && fdate ? fdate[0] : l))); $('folders').scrollLeft = 0;
}
$('folders').addEventListener('pointerdown', e => { if (finding && e.pointerType === 'mouse') e.preventDefault(); });
$('q').addEventListener('focus', () => { if (!finding) { finding = true; render(); } });
$('q').addEventListener('blur', () => setTimeout(() => { if (finding && !$('q').value.trim() && !filt.size && document.activeElement !== $('q')) { finding = false; render(); } }, 250));

/* ---------- Elenco ---------- */
const dt = (u, o) => new Date(u).toLocaleString('it-IT', o);
function period(u) {
  const t = new Date(); t.setHours(0, 0, 0, 0); const d = (t - u) / DAY;
  if (d <= 0) return 'Oggi'; if (d <= 1) return 'Ieri'; if (d <= 7) return 'Ultimi 7 giorni'; if (d <= 30) return 'Ultimi 30 giorni';
  const y = new Date(u), s = y.getFullYear() === t.getFullYear() ? dt(u, { month: 'long' }) : String(y.getFullYear()); return s[0].toUpperCase() + s.slice(1);
}
const short = u => { const p = period(u); return p === 'Oggi' ? dt(u, { hour: '2-digit', minute: '2-digit' }) : p === 'Ieri' ? 'Ieri' : p === 'Ultimi 7 giorni' ? dt(u, { weekday: 'long' }) : dt(u, { day: '2-digit', month: '2-digit', year: '2-digit' }); };
const imgSrc = id => { const r = S.notes.get(id), d = r?.lock ? imgMem.get(id) : r?.d; return r?.k === 'i' && /^data:image\/(png|jpeg|webp);base64,/.test(d || '') ? d : ''; };
const hydrate = root => root.querySelectorAll('img[data-id]').forEach(i => { const a = i.dataset.id.startsWith('a-'), s = a ? recArt(i.dataset.id) : imgSrc(i.dataset.id); if (a) i.alt = 'Registrazione ' + (audio(i.dataset.id)?.name || ''); if (s && i.getAttribute('src') !== s) i.src = s; if (!i.alt) i.alt = 'Allegato'; });
function press(el, f) { // pressione prolungata o tasto destro
  let t, x, y, fired;
  el.addEventListener('pointerdown', e => { fired = false; x = e.clientX; y = e.clientY; clearTimeout(t); if (e.pointerType !== 'mouse') t = setTimeout(() => { fired = true; f(); }, 480); });
  el.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - x, e.clientY - y) > 8) clearTimeout(t); });
  for (const k of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(k, () => clearTimeout(t));
  el.addEventListener('contextmenu', e => { e.preventDefault(); clearTimeout(t); if (!fired) { fired = !desk(); popup([e.clientX, e.clientY], f); } });
  el.addEventListener('click', e => { if (fired) { e.stopImmediatePropagation(); fired = false; } }, true);
}
const mod = n => n.m || n.u, dateOf = n => prefs.sort === 'cr' ? n.cr : mod(n);
function row(n, q) {
  const i = info(n), d = dateOf(n);
  const prog = !n.lock && i.tot > 0 && !q ? h('span', { class: 'prog' }, h('i', {}, h('b', { style: `width:${(i.tot - i.open.length) / i.tot * 100}%` })), i.open.length ? `${i.tot - i.open.length} di ${i.tot}` : 'Completata') : null;
  let sn = n.lock ? 'Bloccata' : i.x.split('\n').slice(1).filter(x => x && (q || !/^[☐☑]/.test(x))).join(' ').slice(0, 160);
  const ws = q ? words() : [];
  if (ws.length && !n.lock) { const b = i.x.split('\n').slice(1).join(' '), k = Math.min(...ws.map(w => { const j = flat(b).indexOf(w); return j < 0 ? 1e9 : j; })); if (k > 34 && k < 1e9) sn = '…' + b.slice(k - 18, k + 130);
    if (k === 1e9 && !ws.some(w => flat(n.t).includes(w))) { const f = photoText(n).replace(/\n/g, ' '), j = Math.min(...ws.map(w => { const a = flat(f).indexOf(w); return a < 0 ? 1e9 : a; })); if (j < 1e9) sn = 'Nella foto: ' + (j > 4 ? '…' : '') + f.slice(j > 4 ? j : 0, j + 130); } }
  const left = n.s === 'x' ? Math.max(0, 30 - Math.floor((Date.now() - n.dx) / DAY)) : 0;
  const cv = coverOf(n), im = !n.lock && n.h.match(/<img data-id="((?!a-)[^"]+)"/)?.[1], src = im && imgSrc(im);
  const meta = h('small', {}, n.s === 'x' ? `${left} ${left === 1 ? 'giorno rimasto' : 'giorni rimasti'}` : short(d), n.cf ? ' · Copia da unire' : '', (where === 'all' || q || where[0] === '#') && homeOf(n) ? h('span', {}, svg('folder'), nameOf(homeOf(n))) : null);
  let e;
  if (prefs.view === 'gallery') {
    const th = h('div', { class: 'thumb doc' });
    if (n.lock) th.append(h('div', { class: 'big' }, svg('lock-fill')));
    else { const t = h('template'); t.innerHTML = clean(n.h); th.append(...[...t.content.childNodes].slice(0, 14)); hydrate(th); th.querySelectorAll('a').forEach(a => a.removeAttribute('href')); }
    if (cv) th.prepend(coverEl(cv));
    e = h('button', { class: 'gal' }, th, h('b', {}, n.p && svg('keep-fill'), n.t || 'Nuova nota'), meta);
  } else {
    const fo = S.notes.get(homeOf(n)), sh = (where === 'all' || q || where[0] === '#') && fo;
    e = h('button', { class: 'row' }, h('div', {}, h('b', {}, n.lock && svg('lock-fill'), h('span', {}, hl(n.t || 'Nuova nota', ws))), h('p', {}, h('time', {}, meta.firstChild.textContent), ...(sn ? hl(sn, ws) : [prog ? 'Lista' : 'Nessun altro testo'])), n.cf || sh || effR(n) || prog ? h('small', {}, sh && sign(fo), [sh && fo.name, n.cf && 'Copia da unire'].filter(Boolean).join(' · '), prog, effR(n) > 0 && h('span', { class: 'bell' }, svg(n.rr ? 'event_repeat' : 'notifications-fill'), whenR(effR(n)))) : null), cv ? coverEl(cv) : src && h('img', { src, alt: '' }));
  }
  if (ICO[n.co]) { e.classList.add('tinto'); e.style.setProperty('--tinta', ICO[n.co]); }
  e.dataset.id = n.id; if (cur?.id === n.id) e.setAttribute('aria-current', 'true');
  if (sel) {
    const on = sel.has(n.id); e.classList.add('pick'); e.setAttribute('aria-pressed', String(on)); e.prepend(h('span', { class: 'tickc' }, svg(on ? 'check_circle-fill' : 'radio_button_unchecked')));
    e.addEventListener('click', () => { on ? sel.delete(n.id) : sel.add(n.id); render(); }); return desk() ? deskRow(e, n) : e;
  }
  press(e, () => noteMenu(n.id)); e.addEventListener('click', () => openFrom(n.id, e));
  return desk() ? deskRow(e, n) : prefs.view === 'gallery' ? e : swipe(e, n);
}
// Swipe: a sinistra elimina, a destra fissa (nel Cestino: recupera)
function swipe(e, n) {
  const bin = n.s === 'x', L = h('div', { class: 'act l' }, svg(bin ? 'restore_from_trash' : n.p ? 'keep' : 'keep-fill'), bin ? 'Recupera' : n.p ? 'Togli' : 'Fissa'), R = h('div', { class: 'act r' }, bin ? 'Per sempre' : 'Elimina', svg('delete-fill'));
  const w = h('div', { class: 'swipe', 'aria-hidden': null }, L, R, e); let x0 = null, y0, dx = 0, on = false, done = false;
  const LIM = 88, set = v => { dx = v; e.style.transform = v ? `translateX(${v}px)` : ''; L.hidden = v <= 0; R.hidden = v >= 0; const far = Math.abs(v) >= LIM; if (far !== w.classList.contains('far')) { w.classList.toggle('far', far); if (far) navigator.vibrate?.(12); } };
  set(0);
  e.addEventListener('pointerdown', v => { if (v.button) return; x0 = v.clientX; y0 = v.clientY; on = done = false; });
  e.addEventListener('pointermove', v => {
    if (x0 === null) return; const a = v.clientX - x0, b = v.clientY - y0;
    if (!on) { if (Math.abs(b) > 10 && Math.abs(b) > Math.abs(a)) return x0 = null; if (Math.abs(a) < 12) return; on = true; e.setPointerCapture(v.pointerId); w.classList.add('mov'); }
    const s = Math.sign(a), m = Math.abs(a) - 12; set(s * Math.max(0, m > 160 ? 160 + (m - 160) * .3 : m));
  });
  const end = v => {
    if (x0 === null) return; x0 = null; if (!on) return; done = true; w.classList.remove('mov');
    const d = dx; if (v.type === 'pointercancel' || Math.abs(d) < LIM) return set(0);
    const act = async () => {
      if (d < 0) return bin ? (set(0), confirmSheet('Eliminare per sempre?', 'La nota sparirà da tutti i dispositivi.', 'Elimina', async () => { if (cur?.id === n.id) leave(); await wipe(S.notes.get(n.id)); render(); })) : trash(n.id);
      const now = S.notes.get(n.id); if (!now) return;
      if (bin) { if (cur?.id === n.id) leave(); await S.save({ ...now, s: '' }, true); snack('Nota recuperata'); }
      else { if (cur?.id === n.id) { await commit(); cur.p = !n.p; } await S.save({ ...S.notes.get(n.id), p: !n.p }, true); }
      render();
    };
    if (d < 0 && !bin) { e.style.transform = 'translateX(-105%)'; setTimeout(act, 380); } else { set(0); setTimeout(act, 120); }
  };
  e.addEventListener('pointerup', end); e.addEventListener('pointercancel', end);
  e.addEventListener('click', v => { if (done) { v.stopImmediatePropagation(); done = false; } }, true);
  return w;
}
function render() {
  const ws = words(), q = ws.length || filt.size ? ws.join(' ') || ' ' : '', k = prefs.sort; finding ||= !!q; finding && !isR(where) ? drawFilters() : drawFolders(); drawSide(); drawDock();
  if (where && where[0] !== '#' && !['all', 'x'].includes(where) && !isR(where) && (!S.notes.has(where) || S.notes.get(where).del)) where = 'all';
  if (R) placeRec(); if (cur) backlinks();
  if (isR(where)) { $('fab').hidden = !!sel; drawSel(); return drawTasks(ws.length ? ws.join(' ') : ''); }
  if (!q && !pws.length && lkOf(where)) { $('title').textContent = nameOf(where); $('count').textContent = ''; $('fab').hidden = true; drawSel(); return $('list').replaceChildren(h('div', { class: 'none lkd' }, h('div', {}, svg('lock-fill')), h('h2', {}, 'Cartella bloccata'), h('p', {}, 'Le note sono cifrate e nascoste.'), h('button', { class: 'btn fill', onclick: () => openFolder(auto) }, 'Sblocca'))); }
  const list = (q ? within(where === 'x' ? 'x' : 'all') : within(where)).filter(n => { if (!q) return true; const t = flat(n.t + '\n' + info(n).x + (ws.length ? '\n' + photoText(n) : '')); return ws.every(w => t.includes(w)) && FILT.every(([k, , , f]) => !filt.has(k) || f(n)); })
    .sort((a, b) => k === 't' ? (a.t || '').localeCompare(b.t || '', 'it') : dateOf(b) - dateOf(a));
  $('title').textContent = q ? 'Risultati' : where === 'all' && desk() ? 'Tutte le note' : nameOf(where);
  $('count').textContent = list.length === 1 ? '1 nota' : list.length + ' note';
  $('fab').hidden = where === 'x' || !!sel; drawSel();
  const wrap = l => h('div', { class: prefs.view === 'gallery' ? 'gals' : 'group' }, l.map(n => row(n, q))), out = [];
  if (!q && lkOf(where)) out.push(h('div', { class: 'lkbar' }, svg('lock_open'), h('span', {}, 'Cartella sbloccata'), h('button', { onclick: lockAll }, 'Blocca ora')));
  if (where === 'x' && list.length) out.push(h('p', { class: 'hint' }, 'Le note vengono eliminate per sempre dopo 30 giorni.'), h('button', { class: 'btn err', onclick: () => confirmSheet('Svuotare il Cestino?', 'Le note spariranno per sempre da tutti i dispositivi.', 'Svuota', async () => { for (const n of within('x')) await wipe(n); render(); }) }, svg('delete-fill'), 'Svuota Cestino'));
  const pin = where === 'x' ? [] : list.filter(n => n.p).sort((a, b) => (a.po ?? -1) - (b.po ?? -1)), rest = list.filter(n => !pin.includes(n));
  if (pin.length) out.push(h('h3', {}, 'Fissate'), wrap(pin));
  if (rest.length) {
    if (prefs.group && k !== 't' && where !== 'x' && !q) { const g = new Map(); for (const n of rest) { const p = period(dateOf(n)); g.has(p) ? g.get(p).push(n) : g.set(p, [n]); } for (const [t, l] of g) out.push(h('h3', {}, t), wrap(l)); }
    else out.push(pin.length ? h('h3', {}, 'Note') : '', wrap(rest));
  }
  if (!list.length) {
    const k = q ? 'search' : where === 'x' ? 'bin' : 'note', [t, d] = { search: ['Nessun risultato', 'Prova con un’altra parola.'], bin: ['Il Cestino è vuoto', 'Le note eliminate restano qui per 30 giorni.'], note: ['Nessuna nota', where === 'all' ? 'Tocca il pulsante e scrivi la prima.' : 'Qui è ancora tutto da scrivere.'] }[k];
    const old = $('list').querySelector('.art'); // non riavvia l'animazione a ogni aggiornamento
    out.push(h('div', { class: 'none' }, old?.classList.contains('a-' + k) ? old : art(k), h('h2', {}, t), d));
  }
  if (PREVIEW) out.push(h('p', { class: 'hint' }, 'Anteprima con note di esempio. Quello che scrivi resta solo in questo browser.'));
  $('list').replaceChildren(...out);
}
$('q').addEventListener('input', render);
{ let y0 = 0; $('main').addEventListener('scroll', () => { // scorrendo giù la ricerca si nasconde e il titolo si riduce
  const y = $('main').scrollTop, B = document.body.classList; B.toggle('mini', y > 36);
  if (y < 50 || document.activeElement === $('q')) B.remove('hidebar'); else if (y > y0 + 6) B.add('hidebar'); else if (y < y0 - 6) B.remove('hidebar'); y0 = y;
}, { passive: true }); }
async function wipe(n) { // con la nota spariscono anche le sue immagini, se nessun'altra le usa
  if (S.notes.has('v-' + n.id)) await S.destroy(S.notes.get('v-' + n.id));
  const ids = [...new Set([...[...(n.h || '').matchAll(/<img data-id="([^"]+)"/g)].map(m => m[1]), ...(n.im || []), ...(isPic(n.cv) ? [n.cv] : [])])];
  await S.destroy(n);
  for (const i of ids) if (S.notes.get(i) && !live().some(o => o.h?.includes(i) || o.im?.includes(i) || o.cv === i)) i.startsWith('a-') ? await dropAudio(i) : await dropImg(i);
}
const dropImg = async i => { const r = S.notes.get(i), o = S.notes.get('o-' + i); if (r && !r.del) await S.destroy(r); if (o && !o.del) await S.destroy(o); };
async function trash(id) {
  const n = S.notes.get(id); if (!n) return;
  const L = desk() && cur?.id === id ? order() : [], nx = L[L.indexOf(id) + 1] || L[L.indexOf(id) - 1];
  if (cur?.id === id) leave();
  await S.save({ ...n, s: 'x', dx: Date.now(), p: false }, true); render(); if (nx && !grid()) peek(nx);
  snack('Nota eliminata', 'Annulla', () => { const x = S.notes.get(id); if (x) S.save({ ...x, s: '', p: n.p }, true); });
}
function noteMenu(id) {
  const n = S.notes.get(id), here = cur?.id === id; if (!n) return;
  const set = o => closeThen(async () => { if (here) { await commit(); Object.assign(cur, o); } await S.save({ ...S.notes.get(id), ...o }, true); render(); if (here) bar(); });
  if (n.s === 'x') return sheet(h('h2', {}, n.t || 'Nuova nota'), h('div', { class: 'group', style: 'margin-top:14px' },
    item('restore_from_trash', 'Recupera', null, () => closeThen(async () => { if (here) leave(); await S.save({ ...n, s: '' }, true); render(); snack('Nota recuperata'); })),
    item('delete_forever', 'Elimina per sempre', null, () => closeThen(async () => { if (here) leave(); await wipe(n); render(); }), 'danger')));
  const open = !n.lock || (here && !cur.shut), q = (ic, l, f, c = '') => h('button', { class: c, onclick: f }, svg(ic), l), G = (...k) => { const a = k.filter(Boolean); return a.length ? h('div', { class: 'group', style: 'margin-top:12px' }, a) : null; };
  sheet(h('h2', {}, n.t || 'Nuova nota'), h('div', { class: 'quick' }, q(n.p ? 'keep-fill' : 'keep', n.p ? 'Togli' : 'Fissa', () => set({ p: !n.p })), q('drive_file_move', 'Sposta', () => moveSheet(id, f => { set({ f }); guardMove(f); })), open && q('share', 'Condividi', () => share(here ? cur.h : n.h)), q('delete', 'Elimina', () => closeThen(() => trash(id)), 'danger')),
    G(here && !cur.shut && item('find_in_page', 'Trova nella nota', null, () => closeThen(() => findBar())), here && !cur.shut && heads().length > 1 && item('toc', 'Indice', null, tocSheet)),
    G(item(effR(n) ? 'notifications-fill' : 'notifications', 'Promemoria', effR(n) ? whenR(effR(n)) + repL(n) : null, () => remindSheet(id)), n.lock ? item('lock_open', 'Rimuovi il blocco', null, () => closeThen(() => unlockForever(id))) : item('lock', 'Blocca con password', null, () => closeThen(() => lockNote(id))), APK?.actions && !n.lock && !n.isNew && item(pinned().includes(id) ? 'close' : 'call_received', pinned().includes(id) ? 'Togli dalla barra notifiche' : 'Tieni nella barra notifiche', null, () => closeThen(async () => { if (here) await commit(); const on = pinned().includes(id); if (!on) APK.askNotify(); keep('inbarra', on ? pinned().filter(x => x !== id) : [...pinned(), id].slice(-5)); native(); }))),
    G(n.p && !here && within('all').filter(x => x.p).length > 1 && item('swap_vert', 'Riordina le fissate', null, () => orderSheet('Ordina le note fissate', within('all').filter(x => x.p).sort((a, b) => (a.po ?? -1) - (b.po ?? -1) || dateOf(b) - dateOf(a)).map(x => [x.id, x.t || 'Nuova nota', svg('keep')]), 'po')), item('palette', 'Aspetto', 'Colore, copertina e foglio', () => paperSheet(id)), S.notes.get('v-' + id)?.list?.length > 0 && open && item('history', 'Cronologia', null, () => historySheet(id)), open && item('picture_as_pdf', 'Esporta in PDF', null, () => closeThen(() => toPdf(n.t, here ? cur.h : n.h))), !here && item('check_circle-fill', 'Seleziona più note', null, () => closeThen(() => startSel(id)))),
    here && h('p', {}, `Creata ${dt(n.cr, { day: 'numeric', month: 'long', year: 'numeric' })}, ${text(cur.h).split(/\s+/).filter(Boolean).length} parole`));
}
function moveSheet(id, pick) {
  if (sheetOpen && $('sheetwrap').classList.contains('pop')) popAt = popLast;
  const at = homeOf(S.notes.get(id));
  sheet(h('h2', {}, 'Sposta in'), h('div', { class: 'group', style: 'margin-top:14px' }, [{ id: '', name: 'Nessuna cartella' }, ...folders().filter(f => !f.q)].map(f => h('button', { class: 'item', 'aria-current': f.id === at ? 'page' : null, onclick: () => pick(f.id) }, svg('folder'), h('span', {}, f.name))))); popAt = null;
}
async function share(html) {
  const t = text(html);
  if (APK) { APK.share(t); return back(); }
  if (navigator.share && !PREVIEW) { try { await navigator.share({ text: t }); return back(); } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(t); back(); snack('Testo della nota copiato'); } catch { snack('Copia non riuscita'); }
}

/* ---------- Blocco con password ---------- */
let pws = [], hiddenAt = 0; // password in memoria finché l'app resta aperta
const lockAll = () => { const go = () => { pws = []; imgMem.clear(); if (cur && !cur.shut && (cur.lock || inLk(cur))) show(S.notes.get(cur.id)); render(); }; cur && !cur.shut ? commit().then(go) : go(); };
addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else if (hiddenAt && Date.now() - hiddenAt > 18e4) lockAll(); });
async function open(n) { for (const p of pws) { try { const x = await unseal(n.lock, p); await openImgs(x, p); return { p, h: x }; } catch { } } return null; }
function askPw(t, d, ok, f, twice) {
  const mk = (id, p) => h('input', { class: 'field', id, type: 'password', placeholder: p, 'aria-label': p, autocomplete: 'off' });
  const a = mk('pw1', 'Password'), b = twice && mk('pw2', 'Ripeti la password'), m = h('p', { class: 'msg', role: 'alert' });
  sheet(h('h2', {}, t), h('p', {}, d), h('form', { onsubmit: async e => { e.preventDefault(); if (!a.value) return a.focus(); if (b && a.value !== b.value) return m.textContent = 'Le due password non coincidono.'; const r = await f(a.value); if (r) m.textContent = r; } }, a, b || '', m,
    h('div', { class: 'acts end' }, h('button', { class: 'btn text', type: 'button', onclick: back }, 'Annulla'), h('button', { class: 'btn fill' }, ok)))); a.focus();
}
const lockNote = id => { const n = S.notes.get(id); if (!n) return; if (hasAudio(n) || (cur?.id === id && hasAudio(cur))) return snack('Le note con registrazioni non si possono bloccare'); return withPw('Blocca la nota', 'Inserisci la password delle note bloccate.', 'Blocca', async p => { const due = / data-r="/.test(n.h); await sealNote(id, p); render(); snack(due ? 'Nota bloccata: le scadenze delle voci non avviseranno' : 'Nota bloccata', 'Blocca ora', lockAll); }); };
async function withOpen(n, f) {
  const o = await open(n); if (o) return f(o);
  if (APK?.bioState?.() === 'saved') { const p = await bio(); if (p) { try { const x = await unseal(n.lock, p); pws.push(p); await openImgs(x, p); render(); sweep(); return f({ p, h: x }); } catch { } } }
  askPw('Nota bloccata', 'Inserisci la password per leggerla.', 'Sblocca', async p => { try { const x = await unseal(n.lock, p); pws.push(p); await openImgs(x, p); closeThen(() => { render(); sweep(); f({ p, h: x }); if (APK?.bioState?.() === 'ready') snack('Vuoi usare l’impronta la prossima volta?', 'Attiva', () => APK.bioSave(p)); }); } catch { return 'Password errata.'; } });
}
const unlockForever = id => { const n = S.notes.get(id); if (inLk(n)) return snack('La nota è in una cartella bloccata: spostala prima altrove'); return withOpen(n, async o => { await unsealNote(id, o.p); render(); snack('Blocco rimosso'); }); };

/* ---------- Cartelle bloccate e immagini cifrate ---------- */
const imgIds = x => [...new Set([...(x || '').matchAll(/<img data-id="((?!a-)[^"]+)"/g)].map(m => m[1]))], imgMem = new Map(); // immagini decifrate: solo in memoria
const lkOf = id => { const seen = new Set(); for (let f = S.notes.get(id); f?.k === 'f' && !f.del && !seen.has(f.id); f = S.notes.get(f.pa)) { if (f.lk) return true; seen.add(f.id); } return false; };
const inLk = n => !n.k && lkOf(n.f), shutLk = n => !pws.length && inLk(n), hasAudio = n => /<img data-id="a-/.test(n.h || ''), salt = () => S.notes.get('blocco')?.v?.s;
// Password unica di tutte le note bloccate: già in memoria, con l'impronta, digitata o creata la prima volta
async function withPw(t, d, ok, f) {
  const cfg = S.notes.get('blocco');
  if (!cfg || cfg.del) return askPw('Crea una password', 'Vale per tutte le note e le cartelle bloccate. Se la dimentichi non c’è modo di recuperare il testo. I titoli restano leggibili nel tuo Drive.', 'Crea', async p => { if (p.length < 6) return 'Usa almeno 6 caratteri.'; await S.save({ id: 'blocco', k: 'c', cr: Date.now(), v: await seal('ok', p) }, true); pws.push(p); closeThen(() => f(p)); }, true);
  const good = async p => { try { await unseal(cfg.v, p); return true; } catch { return false; } };
  for (const p of pws) if (await good(p)) return f(p);
  if (APK?.bioState?.() === 'saved') { const p = await bio(); if (p && await good(p)) { pws.push(p); return f(p); } }
  askPw(t, d, ok, async p => { if (!await good(p)) return 'Password errata.'; pws.push(p); closeThen(() => { f(p); if (APK?.bioState?.() === 'ready') snack('Vuoi usare l’impronta la prossima volta?', 'Attiva', () => APK.bioSave(p)); }); });
}
async function openImgs(x, p) { for (const i of imgIds(x)) { const r = S.notes.get(i); if (r?.lock && !imgMem.has(i)) try { imgMem.set(i, await unseal(r.lock, p)); } catch { } } }
async function sealImgs(x, p, own) {
  for (const i of imgIds(x)) {
    const r = S.notes.get(i); if (!r || r.del || r.lock || !r.d) continue;
    const shared = live().some(o => o.id !== own && (o.h?.includes(`"${i}"`) || o.im?.includes(i))), id = shared ? S.uid() : i;
    await S.save({ id, k: 'i', cr: r.cr || Date.now(), d: '', lock: await seal(r.d, p, salt()) }, true); imgMem.set(id, r.d); if (!shared && S.notes.has('o-' + i) && !S.notes.get('o-' + i).del) await S.destroy(S.notes.get('o-' + i)); if (shared) x = x.replaceAll(`data-id="${i}"`, `data-id="${id}"`);
  } return x;
}
async function sealNote(id, p, byFolder) {
  if (cur?.id === id && !cur.shut) await commit(); const n = S.notes.get(id); if (!n || n.del || n.lock || hasAudio(n)) return false;
  const x = await sealImgs(n.h, p, id), l = await seal(x, p, salt()); if (S.notes.has('v-' + id)) await S.destroy(S.notes.get('v-' + id));
  const now = S.notes.get(id); if (!now || now.del || now.lock || now.h !== n.h) return false; // cambiata nel frattempo: si riprova al prossimo giro
  const pic = isPic(now.cv) ? now.cv : ''; // la copertina con foto si toglie: resterebbe visibile
  await S.save({ ...now, h: '', lock: l, im: imgIds(x), lf: byFolder ? 1 : null, ...(pic ? { cv: null } : {}) }, true);
  if (pic) { if (cur?.id === id) { cur.cv = null; paper(); } if (!live().some(o => o.cv === pic || o.h?.includes(pic) || o.im?.includes(pic))) await dropImg(pic); }
  if (cur?.id === id) { if (x !== n.h) show(S.notes.get(id), { h: x, p }); else { cur.lock = l; cur.pw = p; cur.u = S.notes.get(id).u; bar(); } } return true;
}
async function unsealNote(id, p) {
  if (cur?.id === id && !cur.shut) await commit(); const n = S.notes.get(id); if (!n?.lock || n.del) return; const x = await unseal(n.lock, p);
  for (const i of imgIds(x)) { const r = S.notes.get(i); if (r?.lock) await S.save({ id: i, k: 'i', cr: r.cr, d: await unseal(r.lock, p) }, true); }
  if (S.notes.has('v-' + id)) await S.destroy(S.notes.get('v-' + id)); await S.save({ ...S.notes.get(id), h: x, lock: null, im: null, lf: null }, true); if (cur?.id === id) show(S.notes.get(id));
}
// Cifra le note che si trovano in una cartella bloccata: nuove, spostate o arrivate da un altro dispositivo
let sweeping = false, sweepT = 0;
function sweep() { clearTimeout(sweepT); sweepT = setTimeout(async () => { if (sweeping || !pws.length) return; sweeping = true; try { const cfg = S.notes.get('blocco'); let p = null; for (const x of pws) try { await unseal(cfg.v, x); p = x; break; } catch { } if (p) for (const n of live()) if (inLk(n) && !n.lock && n.h && !hasAudio(n)) await sealNote(n.id, p, true); } catch (e) { console.error(e); } sweeping = false; }, 120); }
const guardMove = f => { if (lkOf(f)) pws.length ? sweep() : setTimeout(() => withPw('Cartella bloccata', 'Inserisci la password per cifrare ciò che hai spostato.', 'Cifra', () => { render(); sweep(); }), 350); };
const openFolder = f => withPw('Cartella bloccata', 'Inserisci la password per vedere le note.', 'Sblocca', () => { render(); sweep(); f?.(); });
function lockFolder(f) {
  sheet(h('h2', {}, 'Blocca “' + f.name + '”'), h('p', {}, 'Le note dentro, comprese le sottocartelle, vengono cifrate e spariscono da elenchi, ricerca e widget finché non sblocchi.'), h('p', {}, 'I titoli restano leggibili nel tuo Drive. Le note con registrazioni si nascondono ma non si cifrano, e le scadenze delle singole voci non avvisano più.'),
    h('div', { class: 'acts end' }, h('button', { class: 'btn text', onclick: back }, 'Annulla'), h('button', { class: 'btn fill', onclick: () => closeThen(() => withPw('Blocca la cartella', 'Inserisci la password delle note bloccate.', 'Blocca', async p => {
      await S.save({ ...S.notes.get(f.id), lk: 1 }, true); const ids = inside(f.id), L = live().filter(n => ids.includes(n.f)); snack('Cifro le note…'); for (const n of L) await sealNote(n.id, p, true); render();
      const a = L.filter(hasAudio).length; snack('Cartella bloccata' + (a ? a === 1 ? ': 1 nota con audio è solo nascosta' : `: ${a} note con audio sono solo nascoste` : ''), 'Chiudi ora', lockAll);
    })) }, 'Blocca')));
}
const unlockFolder = f => withPw('Rimuovi il blocco', 'Inserisci la password: le note torneranno normali.', 'Rimuovi', async p => { const ids = inside(f.id); await S.save({ ...S.notes.get(f.id), lk: null }, true); for (const n of live()) if (n.lf && ids.includes(n.f) && !inLk(n)) await unsealNote(n.id, p); render(); snack('Blocco della cartella rimosso'); });

/* ---------- Editor ---------- */
const ed = $('ed'), narrow = () => innerWidth < 640;
let saveT = 0, edLayer = false, rng = null;
const cmd = (c, v) => { ed.focus({ preventScroll: true }); document.execCommand(c, false, v); };
try { document.execCommand('defaultParagraphSeparator', false, 'div'); } catch { }
const nodeAt = () => { const s = getSelection(); let n = s.rangeCount ? s.anchorNode : null; if (n && !ed.contains(n)) n = null; return n?.nodeType === 3 ? n.parentElement : n; };
const up = sel => { const e = nodeAt()?.closest?.(sel); return e && ed.contains(e) && e !== ed ? e : null; };

async function edit(id, html) {
  if (cur?.id === id) return;
  const n = S.notes.get(id) || { id, h: html || '<h1><br></h1>', t: '', f: real(where), cr: Date.now(), u: Date.now(), p: false, s: '', isNew: true };
  if (cur) { await commit(); drop(); }
  if (narrow() && !edLayer) { edLayer = true; openLayer(() => { edLayer = false; closeEditor(); }); }
  show(n);
  if (n.lock) withOpen(n, o => { if (cur?.id === id) show(S.notes.get(id), o); }); else if (shutLk(n)) openFolder(() => { if (cur?.id === id) show(S.notes.get(id)); });
}
function show(n, o) {
  closing?.cancel(); closing = null; $('editor').style.pointerEvents = '';
  cur = { ...n }; cur.shut = (!!n.lock || shutLk(n)) && !o; if (o) { cur.h = o.h; cur.pw = o.p; }
  document.body.classList.add('open'); $('fmt').hidden = $('tpick').hidden = true; $('find').hidden = true; CSS.highlights?.delete('trova');
  const ro = cur.shut || n.s === 'x';
  ed.innerHTML = cur.shut ? '' : clean(cur.h); ed.contentEditable = String(!ro); $('locked').hidden = !cur.shut;
  if (P && !cur.h?.includes(P.id)) stopPlay(); flat1(ed); if (!cur.shut) cur.h = clean(ed.innerHTML); hydrate(ed); dues(); cells(); fold(); marks(); bar(); render(); if (!ro && hid !== cur.id || o || !hist.length || hist[hi]?.h !== clean(ed.innerHTML)) histStart(); tableUi(); tplRow(); paper(); deskState();
  $('pane').scrollTop = 0;
}
function bar() {
  const n = cur; if (!n) return; const ro = n.shut || n.s === 'x';
  $('stamp').textContent = dt(mod(n), { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  $('edTools').hidden = $('dbar').hidden = ro; $('undoBtn').hidden = $('redoBtn').hidden = ro; $('relock').hidden = (!n.lock && !inLk(n)) || n.shut; $('edMore').hidden = !!n.isNew;
}
function drop() { const n = cur; stopPlay(); cur = null; if (n && !n.isNew && !n.shut && !n.lock && n.s !== 'x' && !text(n.h) && !/<img|<table/.test(n.h)) S.destroy(n); }
function closeEditor() { if (!cur) return; const p = commit(), n = cur; p.then(() => { if (cur === n) { drop(); shrinkTo(n.id); } }); }
// La nota si apre allargandosi dalla sua scheda e si richiude tornandoci
let closing = null;
const calm = matchMedia('(prefers-reduced-motion:reduce)'), canMove = () => narrow() && !calm.matches && !!$('editor').animate;
const still = () => { $('editor').style.transition = 'none'; }, moving = () => requestAnimationFrame(() => requestAnimationFrame(() => { $('editor').style.transition = ''; }));
// Si muove un riquadro vuoto, leggero da disegnare; la nota vi appare sopra già completa
function box(A, B, c0, c1, ms, last = 1) {
  const b = h('div', { class: 'box' }), at = (R, r, c) => ({ left: R.left + 'px', top: R.top + 'px', width: R.width + 'px', height: R.height + 'px', borderRadius: r + 'px', backgroundColor: c });
  $('app').insertBefore(b, $('editor'));
  const o = { duration: ms, easing: 'cubic-bezier(.3,.2,.1,1)', fill: 'forwards' }, [ra, rb] = last ? [20, 0] : [0, 20], a = b.animate([at(A, ra, c0), at(B, rb, c1)], o);
  if (!last) b.animate([{ opacity: 1 }, { opacity: 1, offset: .55 }, { opacity: 0 }], { duration: ms, fill: 'forwards' });
  a.finished.catch(() => { }).finally(() => b.remove()); return a;
}
const bgOf = e => getComputedStyle(e).backgroundColor;
function growFrom(F, c0, ms) { const E = $('editor'), R = E.getBoundingClientRect(); box(F, { left: 0, top: 0, width: R.width, height: Math.max(tall, innerHeight) }, c0, bgOf(E), ms); E.animate([{ opacity: 0 }, { opacity: 0, offset: .46 }, { opacity: 1, offset: .86 }, { opacity: 1 }], { duration: ms }); }
function openFrom(id, el) {
  const ws = words(); if (ws.length) setTimeout(() => { if (cur?.id === id && !cur.shut) { findBar(ws.length > 1 && flat(text(cur.h)).includes(ws.join(' ')) ? ws.join(' ') : ws[0]); } }, 700);
  if (!canMove() || cur) return edit(id);
  const F = el.getBoundingClientRect(), c = bgOf(el.querySelector('.thumb') || el); still(); edit(id); growFrom(F, c, 620); moving();
}
function shrinkTo(id) {
  const B = document.body.classList, end = () => { if (!cur) { B.remove('open'); setTimeout(() => !cur && !B.contains('open') && ed.replaceChildren(), 620); } };
  render();
  const F = $('list').querySelector(`[data-id="${CSS.escape(id)}"]`)?.getBoundingClientRect();
  if (!canMove() || !F || F.bottom < 60 || F.top > innerHeight - 20) return end();
  still(); $('editor').style.pointerEvents = 'none';
  const E = $('editor'), R = E.getBoundingClientRect(), k = box(R, F, bgOf(E), bgOf($('list').querySelector('.row') || document.body), 520, 0), a = closing = E.animate([{ opacity: 1 }, { opacity: 0, offset: .24 }, { opacity: 0 }], { duration: 520, fill: 'forwards' });
  a.oncancel = () => k.cancel();
  a.finished.then(() => { end(); $('editor').style.pointerEvents = ''; a.cancel(); moving(); }).catch(() => moving());
}
const leave = () => { if (edLayer) { edLayer = false; const i = layers.length - 1; layers[i] = () => { }; back(); } stopPlay(); cur = null; document.body.classList.remove('open'); ed.replaceChildren(); };
$('edBack').onclick = () => edLayer ? back() : closeEditor();
$('edMore').onclick = e => cur && popup(under(e.currentTarget), () => noteMenu(cur.id));
$('relock').onclick = lockAll;
$('unlockBtn').onclick = () => { const n = cur; if (!n.lock) return openFolder(() => { if (cur?.id === n.id) show(S.notes.get(n.id)); }); withOpen(n, o => { if (cur?.id === n.id) show(S.notes.get(n.id), o); }); };
// Il pulsante si allarga fino a diventare la nota
function fabOpen(F) { if (canMove()) growFrom(F, bgOf($('editor')), 460); }
async function newNote(html) {
  if (lkOf(real(where)) && !pws.length) return openFolder(() => newNote(html));
  const F = $('fab').getBoundingClientRect(); still();
  await edit(S.uid(), html || (real(where) || where[0] !== '#' ? null : `<h1><br></h1><div>${clear(where)}</div>`));
  if (html) { cur.h = ''; touch(true); }
  const r = document.createRange(); r.setStart(ed.firstChild, 0); const s = getSelection(); s.removeAllRanges(); s.addRange(r); ed.focus(); fabOpen(F); moving();
}
$('fab').onclick = () => create();
const tplSheet = () => sheet(h('h2', {}, 'Nuova da modello'), h('div', { class: 'group', style: 'margin-top:14px' }, item('document_scanner', 'Scansione di un documento', null, () => scan(true)), TPL.map(([i, t, , f]) => item(i, t, null, () => closeThen(() => newNote(f()))))));
press($('fab'), () => isR(where) ? taskSheet() : tplSheet());
// Modelli: proposti finché la nota nuova è vuota
const ul = (c, a) => `<ul class="${c}">${a.map(x => `<li>${x}</li>`).join('')}</ul>`, B0 = '<br>';
const TPL = [
  ['shopping_cart-fill', 'Spesa', 's', () => `<h1>Spesa</h1>${ul('check', ['Pane', 'Latte', 'Uova', 'Frutta', B0])}`],
  ['groups', 'Riunione', 'r', () => `<h1>Riunione del ${dt(Date.now(), { day: 'numeric', month: 'long' })}</h1><h2>Partecipanti</h2><div><br></div><h2>Argomenti</h2>${ul('dash', [B0])}<h2>Decisioni</h2><div><br></div><h2>Da fare</h2>${ul('check', [B0])}`],
  ['luggage', 'Viaggio', 'v', () => `<h1>Viaggio a&nbsp;</h1><h2>Da portare</h2>${ul('check', ['Documenti', 'Caricabatterie', 'Medicine', B0])}<h2>Programma</h2><table><tbody><tr><td>Giorno</td><td>Cosa fare</td></tr><tr><td>1</td><td><br></td></tr><tr><td>2</td><td><br></td></tr></tbody></table><h2>Prenotazioni</h2><div><br></div>`],
  ['menu_book', 'Diario', 'd', () => { const t = dt(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' }); return `<h1>${t[0].toUpperCase() + t.slice(1)}</h1><h2>Com’è andata</h2><div><br></div><h2>Tre cose belle</h2><ol><li><br></li><li><br></li><li><br></li></ol><div>#diario</div>`; }],
  ['flag', 'Progetto', 'p', () => `<h1>Progetto&nbsp;</h1><h2>Obiettivo</h2><div><br></div><h2>Passi</h2>${ul('check', [B0])}<h2>Scadenze</h2><table><tbody><tr><td>Cosa</td><td>Entro</td></tr><tr><td><br></td><td><br></td></tr></tbody></table>`]
];
$('tpl').append(...TPL.map(([i, t, , f]) => h('button', { onclick: () => { ed.innerHTML = clean(f()); $('tpl').hidden = true; caret(ed.firstChild); fold(); marks(); touch(true); } }, svg(i), t)));
function tplRow() { $('tpl').hidden = !(cur?.isNew && ed.isContentEditable && !text(ed.innerHTML) && !ed.querySelector('img,table,ul,ol')); }

let chain = Promise.resolve();
let histT = 0;
function touch(now) { if (Date.now() - histT > 2500 && histT) histPush(clean(ed.innerHTML)), histT = Date.now(); clearTimeout(saveT); saveT = setTimeout(commit, now ? 0 : 450); }
function commit() {
  clearTimeout(saveT); saveT = 0;
  const n = cur; if (!n || n.shut || n.s === 'x') return chain;
  const x = clean(ed.innerHTML); histPush(x); histT = Date.now();
  if (x === n.h) return chain;
  if (n.isNew && !text(x) && !/<img|<table/.test(x)) return chain;
  n.h = x; n.t = title(x); n.m = Date.now(); delete n.isNew; delete n.cf;
  const { shut, pw, ...d } = n, fresh = !d.lock && !S.notes.has(d.id) && lkOf(d.f) && pws.length && !hasAudio(d);
  return chain = chain.then(async () => {
    const base = S.notes.get(d.id) || {}; await keepVersion(base); if (fresh && base.id === undefined) { const q = pws.at(-1); d.lock = await seal(d.h, q, salt()); d.lf = 1; n.pw ??= q; n.lock ??= d.lock; }
    const v = await S.save({ ...base, ...d, p: base.p ?? d.p, f: base.f ?? d.f, po: base.po ?? null, cf: null, ...(d.lock ? { h: '', lock: await seal(d.h, pw || n.pw, d.lock.s), im: imgIds(d.h) } : {}) });
    if (cur?.id === v.id) { cur.u = v.u; if (v.lock) cur.lock = v.lock; bar(); }
  }).catch(e => { console.error(e); snack('Impossibile salvare: spazio del dispositivo esaurito?'); });
}
addEventListener('pagehide', commit); addEventListener('visibilitychange', () => document.hidden && commit());

// Titoli comprimibili
function fold() {
  let lv = 0;
  for (const e of ed.children) { const l = /^H[1-3]$/.test(e.nodeName) ? +e.nodeName[1] : 9; if (lv && l <= lv) lv = 0; e.classList.toggle('hid', !!lv); if (!lv && l < 9 && e.hasAttribute('data-c')) lv = l; if (!e.className) e.removeAttribute('class'); }
}
// Tag evidenziati senza modificare il testo
function marks() {
  if (!CSS.highlights) return; const R = [], w = document.createTreeWalker(ed, 4);
  for (let n; n = w.nextNode();) for (const m of n.data.matchAll(/(^|[\s(])(#[\p{L}\d_-]*\p{L}[\p{L}\d_-]*)/gu)) { const r = new Range(); r.setStart(n, m.index + m[1].length); r.setEnd(n, m.index + m[0].length); R.push(r); }
  CSS.highlights.set('tag', new Highlight(...R));
}
ed.addEventListener('input', e => {
  if (e.inputType === 'insertParagraph') { const li = up('li'); if (li && !li.textContent.trim()) li.removeAttribute('data-d'); { const b = li?.previousElementSibling; if (b && li.dataset.r && b.dataset.r === li.dataset.r) (b.textContent.trim() ? li : b).removeAttribute('data-r'); dues(); } const H = up('h1,h2,h3'); if (H && !H.textContent) { H.removeAttribute('data-c'); cmd('formatBlock', 'div'); } }
  if (!ed.firstChild) { ed.innerHTML = '<h1><br></h1>'; const r = new Range(); r.setStart(ed.firstChild, 0); getSelection().removeAllRanges(); getSelection().addRange(r); }
  const s = getSelection(), t = s.anchorNode;
  if (e.data === '=' && t?.nodeType === 3) { const v = calc(t.data.slice(0, s.anchorOffset)); if (v !== null) document.execCommand('insertText', false, ' ' + v); }
  // Scorciatoie a inizio riga: "- ", "* ", "1. ", "[] "
  if (e.data === ' ' && t?.nodeType === 3 && !up('li,pre,td,h1')) {
    const m = t.data.slice(0, s.anchorOffset).replace(/\u00a0/g, ' ').match(/^(-|\*|1\.|\[\]) $/), b = t.parentElement;
    if (m && !t.previousSibling && (b === ed || b.parentElement === ed)) { const r = new Range(); r.setStart(t, 0); r.setEnd(t, s.anchorOffset); s.removeAllRanges(); s.addRange(r); document.execCommand('delete'); listAs({ '-': 'dash', '*': '', '1.': 'ol', '[]': 'check' }[m[1]]); }
  }
  fold(); marks(); touch(); tableUi(); tplRow();
});
ed.addEventListener('paste', e => {
  const c = e.clipboardData, f = [...c.files].filter(x => x.type.startsWith('image/')); e.preventDefault();
  if (f.length && !c.getData('text/html')) return addFiles(f);
  const H = c.getData('text/html'), t = c.getData('text/plain');
  if (H && !up('pre') && pasteHtml(H)) return after();
  if (/^https?:\/\/\S+$/.test(t.trim())) cmd('insertHTML', `<a href="${clear(t.trim())}">${clear(t.trim())}</a>`);
  else cmd('insertText', t);
  cells(); touch();
});
ed.addEventListener('drop', e => { const f = [...e.dataTransfer.files].filter(x => x.type.startsWith('image/')); if (f.length) { e.preventDefault(); addFiles(f); } });
ed.addEventListener('keydown', e => {
  if (e.key === 'Tab') { e.preventDefault(); const td = up('td'); if (td) { const a = [...td.closest('table').querySelectorAll('td:not(.lg)')], t = a[a.indexOf(td) + (e.shiftKey ? -1 : 1)]; if (t) caret(t); else if (!e.shiftKey) tableDo('R+'); } else if (up('li')) cmd(e.shiftKey ? 'outdent' : 'indent'); }
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { const q = up('blockquote,pre'); if (q) { const b = nodeAt(); if ((b === q ? !q.textContent : !b.textContent) || (q.nodeName === 'PRE' && /\n\n?$/.test(q.textContent) && atEnd(q))) { e.preventDefault(); const d = h('div', {}, h('br')); if (b !== q) b.remove(); else if (q.nodeName === 'PRE') q.textContent = q.textContent.replace(/\n+$/, ''); q.after(d); if (!q.textContent) q.remove(); caret(d); touch(); } } }
  if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'l') { e.preventDefault(); listAs('check'); }
});
const atEnd = el => { const r = getSelection().getRangeAt(0).cloneRange(); r.setEndAfter(el.lastChild); return !r.toString().trim(); };
const caret = el => { const r = new Range(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); ed.focus({ preventScroll: true }); };
// Clic sul cerchietto di una lista, sulla freccia di un titolo, su link e immagini
const gutter = e => { const li = e.target.closest?.('ul.check>li'), H = e.target.closest?.('h1,h2,h3'), x = e.clientX; if (li && x < li.getBoundingClientRect().left) return li; if (H && H !== ed.firstElementChild && x < H.getBoundingClientRect().left) return H; return null; };
const side = e => { if (e.target !== ed && !['UL', 'OL'].includes(e.target.nodeName)) return gutter(e); const r = ed.getBoundingClientRect(), t = document.elementFromPoint(Math.min(r.right - 40, Math.max(e.clientX + 46, r.left + 60)), e.clientY)?.closest('#ed li,#ed h1,#ed h2,#ed h3'); return t ? gutter({ target: t, clientX: e.clientX }) : null; };
ed.addEventListener('mousedown', e => { if (side(e) || e.target.closest('img,a')) e.preventDefault(); });
ed.addEventListener('click', e => {
  if (!cur || cur.shut) return;
  const g = side(e), a = e.target.closest('a'), im = e.target.closest('img'), du = !g && !a && !im && cur.s !== 'x' && onDue(e);
  if (g && cur.s !== 'x') { if (g.nodeName === 'LI') { if (g.toggleAttribute('data-d')) { g.classList.add('pop'); navigator.vibrate?.(8); setTimeout(() => g.classList.remove('pop'), 700); } sinkItem(g); } else g.toggleAttribute('data-c'); fold(); touch(true); }
  else if (a) { e.preventDefault(); const u = a.getAttribute('href'); if (u.startsWith('#n-')) { const id = u.slice(3), n = S.notes.get(id); n && !n.del ? edit(id) : snack('La nota collegata non esiste più'); } else APK ? APK.openUrl(u) : window.open(u, '_blank', 'noopener'); }
  else if (du) { ed.blur(); dueSheet(du); }
  else if (im?.dataset.id?.startsWith('a-')) play(im.dataset.id);
  else if (im) sheet(h('img', { src: im.src, alt: 'Allegato', class: 'full' }), !PREVIEW && !cur.lock && h('div', { class: 'group', style: 'margin-top:12px' }, item('text_snippet', 'Copia il testo della foto', null, () => copyText(im.dataset.id))), cur.s !== 'x' && h('div', { class: 'acts end' }, h('button', { class: 'btn err', onclick: () => closeThen(() => { im.remove(); touch(true); }) }, 'Rimuovi'), h('button', { class: 'btn fill', onclick: back }, 'Chiudi')));
});

// La voce completata scivola in fondo alla lista; se la riapri torna su
function sinkItem(li) {
  if (!prefs.sink) return; const id = cur.id, list = li.parentElement;
  clearTimeout(li._t); li._t = setTimeout(() => {
    if (cur?.id !== id || li.parentElement !== list) return;
    const all = [...list.children], is = x => x.hasAttribute('data-d'), at = all.indexOf(li), open = all.filter(x => !is(x)), top = new Map(all.map(x => [x, x.getBoundingClientRect().top]));
    const s = getSelection(), keepSel = s.rangeCount && li.contains(s.anchorNode) ? [s.anchorNode, s.anchorOffset] : null;
    if (is(li)) { const l = open.at(-1); if (!l || all.indexOf(l) < at) return; l.after(li); } else { const d = all.find(is); if (!d || all.indexOf(d) > at) return; d.before(li); }
    if (keepSel) s.collapse(...keepSel);
    if (!calm.matches) for (const x of all) { const d = top.get(x) - x.getBoundingClientRect().top; if (d) x.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.3,0,.1,1)' }); }
    touch();
  }, 380);
}

/* ---------- Formattazione ---------- */
function listAs(k) {
  const l = up('ul,ol'), now = !l ? null : l.nodeName === 'OL' ? 'ol' : l.className || '';
  if (now === k) cmd(k === 'ol' ? 'insertOrderedList' : 'insertUnorderedList');
  else if (k === 'ol') cmd('insertOrderedList');
  else { if (up('h1,h2,h3,pre,blockquote')) cmd('formatBlock', 'div'); 
    let b = nodeAt(); while (b && b.parentElement !== ed && b !== ed) b = b.parentElement;
    const pv = b?.previousElementSibling, nx = b?.nextElementSibling;
    if (!l || now === 'ol') cmd('insertUnorderedList');
    const it = up('li');
    if (!l && it) { // il browser fonde gli elenchi vicini: se sono di tipo diverso si separano
      const u0 = it.parentElement, i = [...u0.children].indexOf(it), after = [...u0.children].slice(i + 1);
      const part = (els, c) => { const x = h('ul', { class: c || null }); x.append(...els); return x; };
      if (after.length && nx?.nodeName === 'UL' && nx.className !== k) u0.after(part(after, nx.className));
      if (i > 0 && pv?.nodeName === 'UL' && pv.className !== k) { u0.after(part([it, ...it.parentElement.children].filter((x, j, a) => a.indexOf(x) === j && (x === it || [...u0.children].indexOf(x) > i)), k)); caret(it); }
    }
    const u = up('ul'); if (u) { u.className = k; if (!k) u.removeAttribute('class'); if (u.parentElement !== ed && /^(DIV|H\d)$/.test(u.parentElement.nodeName)) { const p = u.parentElement, a = nodeAt(); p.replaceWith(...p.childNodes); if (a) caret(a); } } }
  fold(); touch(); state();
}
function block(t) { if (up('ul,ol')) { const k = up('ul,ol'); cmd(k.nodeName === 'OL' ? 'insertOrderedList' : 'insertUnorderedList'); } const c = up('blockquote'); if (t === 'blockquote' && c) { c.replaceWith(...c.childNodes); } else { if (c) cmd('outdent'); cmd('formatBlock', t); } fold(); touch(); state(); }
function mark(k) {
  const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return snack('Seleziona prima il testo da evidenziare');
  const old = [...ed.querySelectorAll('mark')].filter(m => s.containsNode(m, true));
  if (old.length && old.every(m => m.classList.contains(k) || !k)) { old.forEach(m => m.replaceWith(...m.childNodes)); return touch(); }
  document.execCommand('styleWithCSS', false, true); cmd('hiliteColor', 'rgb(1, 2, 3)'); document.execCommand('styleWithCSS', false, false);
  for (const e of ed.querySelectorAll('[style]')) if (/rgb\(1, 2, 3\)/.test(e.style.backgroundColor)) { const m = h('mark', { class: k }); m.append(...e.childNodes); m.querySelectorAll('mark').forEach(x => x.replaceWith(...x.childNodes)); if (e.nodeName === 'SPAN') { const p = e.closest('mark'); p ? p.replaceWith(m) : e.replaceWith(m); } else { e.style.backgroundColor = ''; e.append(m); } }
  touch();
}
const TX = [['h1', 'Titolo'], ['h2', 'Intestazione'], ['h3', 'Sottointestazione'], ['div', 'Corpo'], ['pre', 'Codice']];
const FM = [['bold', 'format_bold', 'Grassetto'], ['italic', 'format_italic', 'Corsivo'], ['underline', 'format_underlined', 'Sottolineato'], ['strikeThrough', 'strikethrough_s', 'Barrato']];
$('fmt').append(h('div', { class: 'styles' }, TX.map(([t, l]) => h('button', { 'data-t': t, onclick: () => block(t) }, l)), btn('close', 'Chiudi formato', () => { $('fmt').hidden = true; })),
  h('div', { class: 'seg' }, FM.map(([c, i, l]) => h('button', { 'data-c': c, 'aria-label': l, onclick: () => { cmd(c); touch(); state(); } }, svg(i)))),
  h('div', { class: 'seg' }, [['', 'format_list_bulleted', 'Elenco puntato'], ['dash', 'notes', 'Elenco con trattini'], ['ol', 'format_list_numbered', 'Elenco numerato']].map(([k, i, l]) => h('button', { 'data-l': k || 'ul', 'aria-label': l, onclick: () => listAs(k) }, svg(i))),
    h('button', { 'data-t': 'blockquote', 'aria-label': 'Citazione', onclick: () => block('blockquote') }, svg('format_quote')), [['outdent', 'format_indent_decrease', 'Riduci rientro'], ['indent', 'format_indent_increase', 'Aumenta rientro']].map(([c, i, l]) => h('button', { 'aria-label': l, onclick: () => { if (up('li')) { cmd(c); touch(); } } }, svg(i)))),
  h('div', { class: 'hl' }, svg('ink_highlighter'), [1, 2, 3, 4, 5].map(i => h('button', { class: 'm' + i, 'aria-label': 'Evidenzia ' + ['viola', 'rosa', 'arancione', 'menta', 'blu'][i - 1], onclick: () => mark('m' + i) }))));
function state() {
  if (!cur) return; const l = up('ul,ol'), k = !l ? '' : l.nodeName === 'OL' ? 'ol' : l.className || 'ul', b = up('h1,h2,h3,pre,blockquote'), t = b ? b.nodeName.toLowerCase() : 'div';
  $('dueBtn').hidden = !up('ul.check>li');
  $('fmt').querySelectorAll('[data-t]').forEach(e => e.setAttribute('aria-pressed', String(e.dataset.t === t && !l)));
  $('fmt').querySelectorAll('[data-l]').forEach(e => e.setAttribute('aria-pressed', String(e.dataset.l === k)));
  $('fmt').querySelectorAll('[data-c]').forEach(e => { let v = false; try { v = document.queryCommandState(e.dataset.c); } catch { } e.setAttribute('aria-pressed', String(v)); });
  deskState(); tableUi();
}
document.addEventListener('selectionchange', () => { const s = getSelection(); if (s.rangeCount && ed.contains(s.anchorNode)) { rng = s.getRangeAt(0).cloneRange(); state(); } });
const restore = () => { ed.focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); if (rng && ed.contains(rng.startContainer)) s.addRange(rng); else { const r = new Range(); r.selectNodeContents(ed); r.collapse(false); s.addRange(r); } };
// I pulsanti dell'editor non tolgono la selezione al testo
for (const i of ['fmt', 'edTools', 'edTop', 'tov', 'tmenu', 'tpl']) $(i).addEventListener('pointerdown', e => { if (e.target.closest('button')) e.preventDefault(); }), $(i).addEventListener('mousedown', e => e.preventDefault());
const tool = f => () => { if (!ed.contains(getSelection().anchorNode)) restore(); f(); };
$('undoBtn').onclick = () => histGo(-1); $('redoBtn').onclick = () => histGo(1);


/* ---------- Struttura della nota, incolla e annulla ---------- */
const BL = /^(H[1-3]|DIV|PRE|BLOCKQUOTE|UL|OL|TABLE)$/, isB = e => e.nodeType === 1 && BL.test(e.nodeName);
// Nella nota i blocchi stanno uno sotto l'altro: se uno è finito dentro un altro (per esempio incollando in un titolo) lo si riporta fuori
function flat1(box) {
  for (let e = box.firstChild; e;) {
    const next = e.nextSibling;
    if (e.nodeType === 3 && !e.data.trim()) { e.remove(); e = next; continue; }
    if (e.nodeType === 1 && /^(H[1-3]|DIV)$/.test(e.nodeName) && [...e.childNodes].some(isB)) {
      const out = []; let run = null;
      for (const c of [...e.childNodes]) { if (isB(c)) { run = null; out.push(c); } else if (run || c.nodeType !== 3 || c.data.trim()) { if (!run) out.push(run = h(e.nodeName)); run.append(c); } }
      const k = out.filter(x => x.nodeName !== e.nodeName || x.textContent.trim() || x.querySelector('img') || !out.some(y => y !== x)); e.replaceWith(...k); e = k[0] || next; continue;
    }
    if (e.nodeType === 3 || !isB(e)) { const d = h('div'); e.before(d); let c = e; while (c && !isB(c)) { const n = c.nextSibling; d.append(c); c = n; } e = d.nextSibling; continue; }
    e = next;
  }
  return box;
}
const empty = e => !e.textContent.trim() && !e.querySelector('img,table');
const topOf = n => { while (n && n.parentElement !== ed) n = n.parentElement; return n; };
const plainOf = box => { const o = []; for (const e of box.children) for (const l of text(e.outerHTML).split('\n')) o.push(l.replace(/\t$/, '')); return o; };
function pasteHtml(H) {
  const d = h('div'); d.innerHTML = clean(H); const here = location.href.split('#')[0];
  d.querySelectorAll('a').forEach(a => { const u = a.getAttribute('href'); if (u.startsWith(here + '#n-')) a.setAttribute('href', u.slice(here.length)); });
  d.querySelectorAll('img').forEach(i => { const a = audio(i.dataset.id), q = S.notes.get(i.dataset.id); if (a ? cur.lock : !imgSrc(i.dataset.id) || (!!q.lock !== !!cur.lock)) i.remove(); });
  const blocks = [...d.childNodes].some(isB); if (blocks) flat1(d); if (!d.hasChildNodes()) return false;
  if (!getSelection().isCollapsed) document.execCommand('delete');
  if (!ed.firstChild) ed.append(h('h1', {}, h('br')));
  const td = up('td'), li = up('li'), one = d.children.length === 1 && blocks ? d.firstElementChild : null;
  if (!blocks || (one && /^(H[1-3]|DIV)$/.test(one.nodeName) && !one.querySelector('img'))) { cmd('insertHTML', one ? one.innerHTML : d.innerHTML); return true; }
  if (td) {
    if (one?.nodeName === 'TABLE') { // da un foglio di calcolo: riempie le celle a partire da questa
      const t = td.closest('table'), r0 = td.parentElement.rowIndex, c0 = td.cellIndex, src = [...one.rows], W = Math.max(...[...t.rows].map(r => r.cells.length), c0 + Math.max(...src.map(r => r.cells.length)));
      while (t.rows.length < r0 + src.length) t.tBodies[0].append(h('tr')); for (const r of t.rows) while (r.cells.length < W) r.append(cell());
      src.forEach((r, y) => [...r.cells].forEach((c, x) => { t.rows[r0 + y].cells[c0 + x].innerHTML = c.innerHTML || '<br>'; }));
    } else { const L = plainOf(d); cmd('insertHTML', L.map(clear).join('<br>')); }
    return true;
  }
  const kids = [...d.children], r = getSelection().getRangeAt(0);
  if (li && kids.every(e => /^(UL|OL)$/.test(e.nodeName))) { const a = kids.flatMap(e => [...e.children]); li.after(...a); if (empty(li)) li.remove(); caret(a.at(-1)); return true; }
  const b = topOf(r.startContainer) || ed.lastElementChild; let tail = null;
  if (empty(b)) b.replaceWith(...kids);
  else { if (/^(H[1-3]|DIV)$/.test(b.nodeName)) { const x = new Range(); x.setStart(r.startContainer, r.startOffset); x.setEndAfter(b.lastChild); const f = x.extractContents(); if (f.textContent.trim() || f.querySelector?.('img')) { tail = h('div'); tail.append(f); } } if (empty(b)) b.replaceWith(...kids); else b.after(...kids); }
  const last = kids.at(-1); if (tail) last.after(tail); let to = last; if (last.nodeName === 'TABLE') { to = last.nextElementSibling; if (!to || to.nodeName === 'TABLE') last.after(to = h('div', {}, h('br'))); const c = new Range(); c.setStart(to, 0); c.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(c); ed.focus({ preventScroll: true }); } else caret(to);
  return true;
}
function after() { hydrate(ed); dues(); cells(); fold(); marks(); tableUi(); tplRow(); touch(true); }
// Dopo una tabella, una citazione o del codice in fondo alla nota c'è sempre modo di scrivere
function below() { const l = ed.lastElementChild; if (l && !/^(TABLE|PRE|BLOCKQUOTE)$/.test(l.nodeName)) return false; const d = h('div', {}, h('br')); ed.append(d); caret(d); return true; }
ed.addEventListener('click', e => { if (!cur || !ed.isContentEditable || e.target !== ed) return; const l = ed.lastElementChild; if (l && e.clientY > l.getBoundingClientRect().bottom + ($('tov').hidden ? 0 : 50)) below(); });
ed.addEventListener('keydown', e => { if (e.key !== 'ArrowDown' || e.shiftKey) return; const td = up('td'), t = td?.closest('table'); if (t && td.parentElement === t.rows[t.rows.length - 1] && !t.nextElementSibling) { const c = caretBox(); if (!c || td.getBoundingClientRect().bottom - c.bottom < 24) { e.preventDefault(); below(); } } });

// Annulla e ripeti: valgono per tutto, anche tabelle e testo incollato
let hist = [], hi = -1, hid = '';
const spot1 = () => { const s = getSelection(); if (!s.rangeCount || !ed.contains(s.anchorNode)) return null; const r = new Range(); r.setStart(ed, 0); r.setEnd(s.anchorNode, s.anchorOffset); return r.toString().length; };
function histStart() { hist = [{ h: clean(ed.innerHTML), o: null }]; hi = 0; hid = cur.id; }
function histPush(x) { if (!cur || hid !== cur.id || hist[hi]?.h === x) return; hist.length = hi + 1; hist.push({ h: x, o: spot1() }); if (hist.length > 150) hist.shift(); hi = hist.length - 1; }
function histGo(d) {
  if (!cur || !ed.isContentEditable) return; commit(); const s = hist[hi + d]; if (!s) return; const at = s.o ?? hist[hi].o; hi += d;
  ed.innerHTML = s.h; after(); let n, left = Math.min(at ?? 0, ed.textContent.length); const w = document.createTreeWalker(ed, 4); while ((n = w.nextNode()) && left > n.length) left -= n.length;
  const lg = n?.parentElement.closest('td.lg'); if (lg) { n = null; left = 0; } const base = lg ? [...lg.closest('table').querySelectorAll('td:not(.lg)')].at(-1) || lg.closest('table').nextElementSibling || ed.firstChild : ed.firstChild;
  const r = new Range(); n ? r.setStart(n, Math.min(left, n.length)) : r.setStart(base || ed, 0); r.collapse(true); const q = getSelection(); q.removeAllRanges(); q.addRange(r); ed.focus({ preventScroll: true });
  const b = caretBox(), p = $('pane').getBoundingClientRect(); if (b && (b.top < p.top + 10 || b.bottom > p.bottom - 20)) $('pane').scrollTop += b.top - p.top - p.height / 3;
}
ed.addEventListener('beforeinput', e => { if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') { e.preventDefault(); histGo(e.inputType === 'historyUndo' ? -1 : 1); } });
ed.addEventListener('keydown', e => { if (!(e.ctrlKey || e.metaKey) || e.altKey) return; const k = e.key.toLowerCase(); if (k === 'z' || k === 'y') { e.preventDefault(); histGo(k === 'y' || e.shiftKey ? 1 : -1); } });

/* ---------- Avviso di aggiornamento ---------- */
const SITE = 'https://drean2476.github.io/note/app/'; let updAt = 0, updNew = null;
async function checkUpdate() {
  if (PREVIEW || !navigator.onLine || Date.now() - updAt < 36e5) return; updAt = Date.now();
  try { const r = await fetch((APK ? SITE : './') + 'version.json?' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; const d = await r.json(); if (!(Number.isInteger(d.b) && d.b > +ver().b) || read('nonora', 0) === d.b) return; updNew = d; $('updv').textContent = 'Nuova versione ' + String(d.v).slice(0, 12); $('updgo').textContent = APK ? 'Scarica' : 'Aggiorna'; $('upd').hidden = false; } catch { }
}
$('updgo').onclick = async () => {
  if (APK) { APK.openUrl(SITE.replace('app/', 'Note.apk')); snack('A fine scaricamento apri il file e tocca Installa: le note restano'); return; }
  $('updgo').disabled = true; await commit(); if (cur) try { sessionStorage.riapri = cur.id; } catch { }
  try { const g = await navigator.serviceWorker?.getRegistration(); await Promise.race([g?.update(), new Promise(k => setTimeout(k, 4000))]); await new Promise(k => setTimeout(k, 600)); } catch { } location.reload();
};
$('updno').onclick = () => { keep('nonora', updNew?.b); $('upd').hidden = true; };
addEventListener('visibilitychange', () => document.hidden || checkUpdate()); setInterval(checkUpdate, 216e5); setTimeout(checkUpdate, 4000);

/* ---------- Larghezza delle colonne ---------- */
// La larghezza sta nella prima riga (data-w) e vale per tutta la colonna
function colw(t) {
  const R = [...t.rows], n = Math.max(0, ...R.map(r => r.cells.length)); let any = false;
  for (let i = 0; i < n; i++) { const w = R.map(r => +r.cells[i]?.dataset.w).find(Boolean) || 0; if (w) any = true; R.forEach((r, y) => { const c = r.cells[i]; if (!c) return; y || !w ? c.removeAttribute('data-w') : c.dataset.w = w; c.style.width = c.style.minWidth = c.style.maxWidth = w ? w + 'px' : ''; if (!c.getAttribute('style')) c.removeAttribute('style'); }); }
  t.classList.toggle('cw', any);
}
function keepW(t) { const f = t.rows[0]; if (f) for (const r of t.rows) [...r.cells].forEach((c, i) => { const w = f.cells[i]?.dataset.w; if (w) c.dataset.w = w; }); } // prima di spostare righe o colonne
const edge = e => { const td = e.target.closest?.('#ed td'); if (!td || !ed.isContentEditable) return null; const b = td.getBoundingClientRect(); return e.clientX > b.right - 6 ? td : e.clientX < b.left + 5 ? td.previousElementSibling : null; };
function resize(td, e) {
  e.preventDefault(); e.stopPropagation(); const t = td.closest('table'), i = td.cellIndex, x = e.clientX, id = cur.id; let moved = false, w0;
  const go = v => { if (!moved) { if (Math.abs(v.clientX - x) < 3) return; moved = true; if (!t.classList.contains('cw')) [...t.rows[0].cells].map(c => c.offsetWidth).forEach((w, k) => { t.rows[0].cells[k].dataset.w = Math.max(60, Math.min(900, w)); }); w0 = +t.rows[0].cells[i].dataset.w || td.offsetWidth; document.body.classList.add('csize'); } t.rows[0].cells[i].dataset.w = Math.round(Math.max(60, Math.min(900, w0 + v.clientX - x))); colw(t); tableUi(); };
  const end = () => { removeEventListener('pointermove', go); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); document.body.classList.remove('csize'); if (moved && cur?.id === id) touch(true); };
  addEventListener('pointermove', go); addEventListener('pointerup', end); addEventListener('pointercancel', end);
}
ed.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) ed.classList.toggle('csz', !!edge(e)); });
ed.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; const td = edge(e); if (td) { edgeDown = true; resize(td, e); } else edgeDown = false; }, true);
let edgeDown = false; ed.addEventListener('mousedown', e => { if (edgeDown) { e.preventDefault(); e.stopImmediatePropagation(); } }, true); ed.addEventListener('click', e => { if (edgeDown) { edgeDown = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
$('tsize').addEventListener('pointerdown', e => { const td = curTd(); if (td) resize(td, e); });

/* ---------- Celle lunghe ---------- */
// Nella tabella si vedono le prime righe; un tocco apre il testo intero in una finestra, dove si legge e si modifica
let tdPick = null; const curTd = () => up('td') || (tdPick?.isConnected ? tdPick : null);
const isLong = td => { const t = td.textContent; return t.length > 130 || td.querySelectorAll('br,div,li').length > 4; };
const inner = td => td.querySelector(':scope>.cx')?.innerHTML ?? td.innerHTML;
function wrapTd(td, html) { td.removeAttribute('contenteditable'); td.classList.remove('lg'); if (html !== undefined) td.innerHTML = html || '<br>'; else if (td.querySelector(':scope>.cx')) td.innerHTML = inner(td); if (isLong(td)) { const s = h('span', { class: 'cx' }); s.append(...td.childNodes); td.append(s); td.classList.add('lg'); td.contentEditable = 'false'; } }
function cells() { const on = document.activeElement === ed ? up('td') : null; for (const td of ed.querySelectorAll('td')) if (td !== on && td.classList.contains('lg') !== isLong(td)) wrapTd(td); ed.querySelectorAll('table').forEach(colw); }
document.addEventListener('selectionchange', () => { const s = getSelection(); if (s.rangeCount && ed.contains(s.anchorNode)) { const td = up('td'); if (td) tdPick = null; if (cells.on && cells.on !== td) cells(); cells.on = td; } });
ed.addEventListener('mousedown', e => { if (e.target.closest?.('td.lg')) e.preventDefault(); });
ed.addEventListener('click', e => { const td = e.target.closest?.('td.lg'); if (!td || !cur || cur.shut || e.target.closest('a')) return; e.stopImmediatePropagation(); if (up('td')) getSelection().removeAllRanges(); tdPick = td; tableUi(); cellSheet(td); }, true);
function cellSheet(td) {
  const t = td.closest('table'), ro = !ed.isContentEditable, id = cur.id, L = [...t.querySelectorAll('td')], i = L.indexOf(td), y = td.parentElement.rowIndex, x = td.cellIndex, name = c => c.textContent.trim().slice(0, 60);
  const head = y && t.rows[0].cells[x] && !t.rows[0].cells[x].classList.contains('lg') ? name(t.rows[0].cells[x]) : '', first = x && t.rows[y].cells[0] && !t.rows[y].cells[0].classList.contains('lg') ? name(t.rows[y].cells[0]) : '';
  const E = h('div', { class: 'doc celled', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Testo della cella', spellcheck: 'true' }); E.innerHTML = inner(td); E.contentEditable = String(!ro); hydrate(E);
  let T; const put = () => { clearTimeout(T); T = 0; if (ro || cur?.id !== id || !td.isConnected) return; const v = clean(E.innerHTML); if (v !== clean(inner(td))) { wrapTd(td, v); hydrate(td); tableUi(); touch(true); } };
  E.addEventListener('input', () => { clearTimeout(T); T = setTimeout(put, 400); }); E.addEventListener('blur', put);
  E.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
  const go = d => { put(); const n = L[i + d]; if (n) { tdPick = n; tableUi(); cellSheet(n); } }, nav = (ic, l, d) => { const b = btn(ic, l, () => go(d)); b.disabled = !L[i + d]; return b; };
  sheet(h('div', { class: 'shead' }, h('h2', {}, head || first || `Riga ${y + 1}, colonna ${x + 1}`), nav('chevron_left', 'Cella precedente', -1), nav('chevron_right', 'Cella successiva', 1), btn('close', 'Chiudi', () => { put(); back(); })),
    h('p', { class: 'where' }, [head && first, `Riga ${y + 1} di ${t.rows.length}`, `colonna ${x + 1} di ${t.rows[y].cells.length}`].filter(Boolean).join(' · ')), E,
    h('div', { class: 'acts end' }, h('button', { class: 'btn text', onclick: async () => { const v = text(E.innerHTML); try { APK ? APK.copy(v) : await navigator.clipboard.writeText(v); snack('Testo copiato'); } catch { snack('Copia non riuscita'); } } }, 'Copia testo'), h('button', { class: 'btn fill', onclick: () => { put(); back(); } }, 'Fine')));
  $('sheetwrap').classList.add('wide');
}
function tableSheet(t) { // l'intera tabella, senza testi tagliati
  const c = t.cloneNode(true); c.removeAttribute('class'); c.querySelectorAll('td').forEach((d, i) => { const o = t.querySelectorAll('td')[i]; d.className = o.classList.contains('lg') ? 'wd' : ''; d.removeAttribute('contenteditable'); d.removeAttribute('style'); d.innerHTML = inner(o); d.addEventListener('click', e => { if (!e.target.closest('a') && o.isConnected) { tdPick = o; cellSheet(o); } }); });
  sheet(h('div', { class: 'shead' }, h('h2', {}, cur.t || 'Tabella'), btn('close', 'Chiudi', back)), h('p', { class: 'where' }, `${t.rows.length} righe, ${t.rows[0].cells.length} colonne. Tocca una cella per modificarla.`), h('div', { class: 'doc bigt' }, c)); $('sheetwrap').classList.add('wide', 'max');
}

/* ---------- Tabelle ---------- */
const cell = () => h('td', {}, h('br'));
const putBlock = e => { let b = nodeAt(); while (b && b.parentElement !== ed && b !== ed) b = b.parentElement; const d = h('div', {}, h('br')); b && b !== ed ? b.after(e, d) : ed.append(e, d); if (b && b !== ed && b !== ed.firstElementChild && !b.textContent && !b.querySelector('img')) b.remove(); return d; };
function addTable(rows, cols) {
  if (up('td')) return;
  const t = h('table', {}, h('tbody', {}, Array.from({ length: rows }, () => h('tr', {}, Array.from({ length: cols }, cell)))));
  putBlock(t); caret(t.querySelector('td')); touch(); tableUi();
}
// Scelta della dimensione: si tocca o si trascina sulla griglia
{
  const R = 5, C = 5, lab = h('b', {}, 'Tabella'), g = h('div', { class: 'tgrid' }, Array.from({ length: R * C }, (_, i) => h('button', { type: 'button', 'data-rc': `${i / C + 1 | 0},${i % C + 1}`, 'aria-label': `${i / C + 1 | 0} righe per ${i % C + 1} colonne` })));
  const at = e => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-rc]'); return b && g.contains(b) ? b.dataset.rc.split(',').map(Number) : null; };
  const show = rc => { lab.textContent = rc ? `${rc[0]} ${rc[0] > 1 ? 'righe' : 'riga'} × ${rc[1]} ${rc[1] > 1 ? 'colonne' : 'colonna'}` : 'Scegli la dimensione'; [...g.children].forEach(b => { const [y, x] = b.dataset.rc.split(','); b.classList.toggle('on', !!rc && y <= rc[0] && x <= rc[1]); }); };
  let last = null, down = false;
  const pick = rc => { $('tpick').hidden = true; if (!ed.contains(getSelection().anchorNode)) restore(); addTable(...rc); };
  g.addEventListener('pointerdown', e => { down = true; show(last = at(e)); }); g.addEventListener('pointermove', e => { if (down || e.pointerType === 'mouse') { const x = at(e); if (x) show(last = x); } });
  addEventListener('pointerup', () => { if (down) { down = false; if (last) pick(last); } }); addEventListener('pointercancel', () => { down = false; });
  g.addEventListener('click', e => { if (!e.detail) pick(e.target.dataset.rc.split(',').map(Number)); }); // tastiera
  $('tpick').append(h('div', { class: 'thead' }, lab, btn('close', 'Chiudi', () => { $('tpick').hidden = true; })), g); $('tpick').show = () => { show(null); $('tpick').hidden = false; $('fmt').hidden = true; };
}
function tableDo(a, td = curTd()) {
  if (!td) return; const tr = td.parentElement, t = tr.closest('table'), rows = [...t.rows], i = td.cellIndex, n = rows.indexOf(tr), was = t.cloneNode(true); let to = td, msg = '';
  const swap = d => rows.forEach(r => { const c = r.cells[i], o = r.cells[i + d]; if (c && o) d < 0 ? o.before(c) : o.after(c); });
  const addR = k => { const x = h('tr', {}, [...tr.cells].map(cell)); k < 0 ? tr.before(x) : tr.after(x); to = x.cells[i]; };
  const addC = k => { rows.forEach(r => { const c = r.cells[i]; if (c) k < 0 ? c.before(cell()) : c.after(cell()); }); to = tr.cells[k < 0 ? i : i + 1]; };
  if (a === 'c0') { t.querySelectorAll('td').forEach(c => c.removeAttribute('data-w')); colw(t); tableUi(); return touch(true); }
  keepW(t); if (a === 'r-' && rows.length === 1 || a === 'c-' && tr.cells.length === 1) a = 'x';
  ({ 'r+': () => addR(1), 'r<': () => addR(-1), 'c+': () => addC(1), 'c<': () => addC(-1),
    // i pulsanti sotto la tabella aggiungono sempre in fondo
    'R+': () => { const x = h('tr', {}, [...rows.at(-1).cells].map(cell)); rows.at(-1).after(x); to = x.cells[0]; }, 'C+': () => { rows.forEach(r => r.append(cell())); to = rows[0].cells[rows[0].cells.length - 1]; },
    'r^': () => tr.previousElementSibling?.before(tr), rv: () => tr.nextElementSibling?.after(tr), 'c^': () => swap(-1), cv: () => swap(1),
    'r-': () => { to = (tr.nextElementSibling || tr.previousElementSibling).cells[i]; tr.remove(); msg = 'Riga eliminata'; }, 'c-': () => { to = tr.cells[i ? i - 1 : 1]; rows.forEach(r => r.cells[i]?.remove()); msg = 'Colonna eliminata'; },
    x: () => { const d = h('div', {}, h('br')); t.replaceWith(d); to = d; msg = 'Tabella eliminata'; } })[a]();
  if (a !== 'x') colw(t);
  const id = cur?.id, now = a === 'x' ? to : t;
  caret(to); to.scrollIntoView({ block: 'nearest', inline: 'nearest' }); touch(); tableUi();
  if (msg) snack(msg, 'Annulla', () => { if (cur?.id === id && now.isConnected) { was.classList.remove('tact'); was.querySelectorAll('.on,.sel').forEach(c => c.removeAttribute('class')); now.replaceWith(was); caret(was.querySelector('td')); touch(); tableUi(); } });
}
const TM = { c: [['c<', 'Inserisci a sinistra'], ['c+', 'Inserisci a destra'], ['c^', 'Sposta a sinistra'], ['cv', 'Sposta a destra'], ['c0', 'Larghezza automatica'], ['c-', 'Elimina colonna']], r: [['r<', 'Inserisci sopra'], ['r+', 'Inserisci sotto'], ['r^', 'Sposta su'], ['rv', 'Sposta giù'], ['r-', 'Elimina riga']] };
const unsel = () => { $('tmenu').hidden = true; ed.querySelectorAll('td.sel').forEach(c => c.classList.remove('sel')); };
function tableMenu(k, el) {
  const td = curTd(), was = !$('tmenu').hidden && $('tmenu').dataset.k === k; unsel(); if (!td || was) return;
  const t = td.closest('table'), i = td.cellIndex, n = td.parentElement.rowIndex, end = k === 'c' ? td.parentElement.cells.length - 1 : t.rows.length - 1, at = k === 'c' ? i : n;
  (k === 'c' ? [...t.rows].map(x => x.cells[i]) : [...td.parentElement.cells]).forEach(c => c?.classList.add('sel'));
  const m = $('tmenu'); m.dataset.k = k;
  m.replaceChildren(...TM[k].filter(([a]) => !(a === 'c0' && !t.classList.contains('cw')) && !(a[1] === '^' && !at) && !(a[1] === 'v' && at === end)).map(([a, l]) => h('button', { class: a[1] === '-' ? 'del' : '', onclick: () => { unsel(); tableDo(a, td); } }, l)));
  m.hidden = false; const E = $('editor').getBoundingClientRect(), b = el.getBoundingClientRect(), low = desk() ? E.height - 8 : $('edTools').getBoundingClientRect().top - E.top - 8;
  m.style.left = Math.max(10, Math.min(E.width - m.offsetWidth - 10, b.left - E.left)) + 'px';
  m.style.top = Math.max(8, Math.min(low - m.offsetHeight, b.bottom - E.top + 6)) + 'px';
}
$('tcol').onclick = e => tableMenu('c', e.currentTarget); $('trow').onclick = e => tableMenu('r', e.currentTarget);
$('tfoot').append(h('button', { onclick: () => tableDo('R+') }, svg('add'), 'Riga'), h('button', { onclick: () => tableDo('C+') }, svg('add'), 'Colonna'), h('button', { class: 'zoom', 'aria-label': 'Ingrandisci la tabella', title: 'Ingrandisci la tabella', onclick: () => { const t = curTd()?.closest('table'); if (t) tableSheet(t); } }, svg('open_in_full')), h('button', { class: 'del', 'aria-label': 'Elimina tabella', title: 'Elimina tabella', onclick: () => tableDo('x') }, svg('delete')));
// I controlli stanno sopra la nota, non dentro: non finiscono mai nel testo salvato
function tableUi() {
  const td = cur && ed.isContentEditable ? curTd() : null, t = td?.closest('table') || null;
  ed.querySelectorAll('td.on').forEach(c => c !== td && c.classList.remove('on')); ed.querySelectorAll('table.tact').forEach(x => x !== t && x.classList.remove('tact'));
  $('tov').hidden = !t; if (!t) return unsel();
  if (!td.classList.contains('on')) { td.classList.add('on'); unsel(); } t.classList.add('tact');
  const p = $('pane'), P = p.getBoundingClientRect(), T = t.getBoundingClientRect(), C = td.getBoundingClientRect(), ox = p.scrollLeft - P.left, oy = p.scrollTop - P.top, set = (e, o) => { for (const k in o) e.style[k] = Math.round(o[k]) + 'px'; };
  const l = Math.max(C.left, T.left), w = Math.min(C.right, T.right) - l; $('tcol').hidden = w < 24;
  set($('tcol'), { left: l + ox, top: T.top + oy - 25, width: w }); $('tsize').hidden = C.right > T.right + 2 || C.right < T.left; set($('tsize'), { left: C.right + ox - 9, top: T.top + oy, height: T.height }); set($('trow'), { left: T.left + ox - 25, top: C.top + oy, height: C.height }); set($('tfoot'), { left: T.left + ox, top: T.bottom + oy + 8, width: T.width });
}
ed.addEventListener('scroll', e => e.target.nodeName === 'TABLE' && tableUi(), true); addEventListener('resize', () => tableUi());
{ const tro = new ResizeObserver(() => tableUi()); tro.observe(ed); }

/* ---------- Allegati, disegni e collegamenti ---------- */
async function shrink(src) { // al massimo 1600 px e circa 700 KB, per stare nei limiti del database
  let max = 1600, q = .82, d;
  do { const k = Math.min(1, max / Math.max(src.width, src.height)), c = h('canvas', { width: Math.round(src.width * k), height: Math.round(src.height * k) }), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height); d = c.toDataURL('image/jpeg', q); max *= .8; q = Math.max(.6, q - .06); } while (d.length > 7e5 && max > 300);
  return d;
}
async function putImage(d) { const r = blank('i', cur?.lock ? { d: '', lock: await seal(d, cur.pw, cur.lock.s) } : { d }); if (r.lock) imgMem.set(r.id, d); await S.save(r, true); restore(); const i = h('img', { 'data-id': r.id, src: d, alt: 'Allegato' }), b = h('div', {}, i), n = putBlock(b); caret(n); touch(true); }
async function addFiles(fs) {
  for (const f of fs) { const u = URL.createObjectURL(f); try { const i = new Image(); i.src = u; await i.decode(); await putImage(await shrink(i)); } catch (e) { console.error(e); snack('Immagine non leggibile'); } URL.revokeObjectURL(u); }
}
const pickImg = cam => { const f = h('input', { type: 'file', accept: 'image/*', multiple: !cam, capture: cam ? 'environment' : null }); f.onchange = () => addFiles([...f.files]); f.click(); };
function attach() {
  sheet(h('h2', {}, 'Aggiungi'), h('div', { class: 'group', style: 'margin-top:14px' },
    item('image', 'Foto o immagine', null, () => { pickImg(); back(); }), item('photo_camera', 'Scatta una foto', null, () => { pickImg(true); back(); }), item('document_scanner', 'Scansiona un documento', 'Ritaglia, raddrizza e pulisce il foglio', () => scan()),
    item('draw', 'Disegno', null, sketch), item('mic', 'Registra audio', 'Continua anche a schermo spento', () => closeThen(record)), item('link', 'Link web', null, linkSheet), item('edit_note', 'Collega un’altra nota', null, noteLink)));
}
/* ---------- Scansione ---------- */
async function saveBlob(name, blob) {
  if (APK?.fileChunk) { if (cacheBusy) return snack('Attendi la fine del backup'); cacheBusy = true; try { await toCache(blob); APK.fileSave(name, blob.type); } finally { cacheBusy = false; } return; }
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function scan(fresh) { // ogni pagina: foto, quattro angoli, giri di 90°
  const X = await import('./scan.js'), pages = []; let mode = 'doc', busy = false; if (!fresh && cur) await commit();
  const choose = cam => { const f = h('input', { type: 'file', accept: 'image/*', multiple: !cam, capture: cam ? 'environment' : null }); f.onchange = () => load([...f.files]); f.click(); };
  const load = async fs => {
    const add = []; for (const f of fs) { const u = URL.createObjectURL(f); try { const i = new Image(); i.src = u; await i.decode(); const src = X.fit(i, 2400); add.push({ src, q: X.detect(src) || X.FULL(), r: 0 }); } catch (e) { console.error(e); snack('Immagine non leggibile'); } URL.revokeObjectURL(u); }
    if (!add.length || !sheetOpen) return; pages.push(...add); add.length === 1 ? crop(pages.length - 1, true) : list();
  };
  const wait = () => new Promise(k => setTimeout(k, 30)), make = async p => { const k = JSON.stringify([p.q, p.r, mode]); if (p.k !== k) { p.out = X.clean(X.turn(X.warp(p.src, p.q), p.r), mode); p.k = k; await wait(); } return p.out; };
  const start = () => sheet(h('h2', {}, 'Scansiona un documento'), h('p', {}, 'Inquadra il foglio intero su uno sfondo scuro: i bordi si trovano da soli.'), h('div', { class: 'group', style: 'margin-top:14px' }, !desk() && item('photo_camera', 'Fotografa', null, () => choose(true)), item('image', 'Scegli una foto', 'Anche più di una', () => choose(false))));
  const crop = (i, isNew) => {
    const p = pages[i], q0 = p.q.map(x => [...x]); sheet(h('h2', {}, 'Regola i bordi'), X.cropper(h, p.src, p.q), h('div', { class: 'acts end' }, h('button', { class: 'btn text', onclick: () => { p.q.splice(0, 4, ...X.FULL()); crop(i, isNew); } }, 'Foto intera'), h('button', { class: 'btn fill', onclick: list }, 'Continua')));
    $('sheetwrap').classList.add('wide'); $('sheet').firstChild.prepend(btn('arrow_back', isNew && pages.length === 1 ? 'Ricomincia' : 'Indietro', () => { if (isNew) pages.splice(i, 1); else p.q.splice(0, 4, ...q0); pages.length ? list() : start(); }));
  };
  const list = async () => {
    const box = h('div', { class: 'pgs' }), n = pages.length;
    sheet(h('h2', {}, n === 1 ? '1 pagina' : n + ' pagine'), h('div', { class: 'seg', style: 'margin-top:14px' }, [['doc', 'Documento'], ['bw', 'B/N'], ['col', 'Originale']].map(([k, l]) => h('button', { 'aria-pressed': String(mode === k), onclick: () => { mode = k; list(); } }, l))), box,
      h('div', { class: 'group' }, !desk() && item('photo_camera', 'Fotografa un’altra pagina', null, () => choose(true)), item('add_photo_alternate', 'Aggiungi foto', null, () => choose(false))),
      h('div', { class: 'acts end' }, h('button', { class: 'btn tonal', onclick: () => act(toFile) }, 'Salva PDF'), h('button', { class: 'btn fill', onclick: () => act(toNote) }, 'Metti nella nota')));
    $('sheetwrap').classList.add('wide');
    const m = mode; for (const p of [...pages]) { const pic = h('button', { class: 'pg', 'aria-label': 'Regola i bordi', onclick: () => crop(pages.indexOf(p)) }); box.append(h('div', {}, pic, h('div', {}, btn('rotate_right', 'Ruota', () => { p.r++; list(); }), btn('delete', 'Togli la pagina', () => { pages.splice(pages.indexOf(p), 1); pages.length ? list() : start(); })))); p.pic = pic; }
    for (const p of [...pages]) { await wait(); if (m !== mode || !box.isConnected) return; const t = X.fit(await make(p), 420); p.pic.replaceChildren(t); }
  };
  const act = async f => { if (busy) return; busy = true; snack('Preparo le pagine…'); try { await f(); } catch (e) { console.error(e); snack('Scansione non riuscita: prova con meno pagine'); } busy = false; };
  const day = () => dt(Date.now(), { day: 'numeric', month: 'long' });
  const toFile = async () => { const o = []; for (const p of pages) o.push(await make(p)); const b = await X.pdf(o); await saveBlob(`Scansione ${new Date().toLocaleDateString('sv')}.pdf`, b); snack('PDF pronto'); };
  const toNote = async () => {
    const d = []; for (const p of pages) d.push(await shrink(await make(p)));
    closeThen(async () => {
      if (fresh || !cur || cur.shut) { if (lkOf(real(where)) && !pws.length) return openFolder(() => snack('Ripeti la scansione')); await edit(S.uid(), `<h1>Scansione del ${clear(day())}</h1><div><br></div>`); cur.h = ''; await commit(); caret(ed.lastElementChild); rng = null; }
      for (const x of d) await putImage(x); snack(d.length === 1 ? 'Pagina aggiunta' : d.length + ' pagine aggiunte');
    });
  };
  start();
}
function insertLink(u, l) { restore(); cmd('insertHTML', `<a href="${clear(u)}">${clear(l)}</a>&nbsp;`); touch(true); }
function linkSheet() {
  const sel = rng && !rng.collapsed ? rng.toString() : '', u = h('input', { class: 'field', id: 'lu', type: 'text', inputmode: 'url', placeholder: 'Indirizzo', 'aria-label': 'Indirizzo', autocapitalize: 'off' }), t = h('input', { class: 'field', id: 'lt', placeholder: 'Testo (facoltativo)', 'aria-label': 'Testo', value: sel });
  sheet(h('h2', {}, 'Link web'), h('form', { onsubmit: e => { e.preventDefault(); let v = u.value.trim(); if (!v) return; if (!/^(https?:\/\/|mailto:|tel:)/i.test(v)) v = 'https://' + v; closeThen(() => insertLink(v, t.value.trim() || u.value.trim())); } }, u, t, h('div', { class: 'acts end' }, h('button', { class: 'btn text', type: 'button', onclick: back }, 'Annulla'), h('button', { class: 'btn fill' }, 'Inserisci')))); u.focus();
}
function noteLink() {
  const box = h('div', { class: 'group', style: 'margin-top:12px' }), q = h('input', { class: 'field', id: 'nl', placeholder: 'Cerca una nota', 'aria-label': 'Cerca una nota', oninput: () => draw() });
  const draw = () => box.replaceChildren(...within('all').filter(n => n.id !== cur?.id && norm(n.t).includes(norm(q.value))).sort((a, b) => mod(b) - mod(a)).slice(0, 12).map(n => item('notes', n.t || 'Nuova nota', null, () => closeThen(() => insertLink('#n-' + n.id, n.t || 'Nota')))));
  draw(); sheet(h('h2', {}, 'Collega una nota'), q, box);
}
function sketch() {
  const c = h('canvas', { width: 1200, height: 1200, class: 'draw', 'aria-label': 'Area di disegno' }), g = c.getContext('2d'), hist = []; let col = '#1d1a24', t = 'pen', p;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 1200, 1200); g.lineCap = g.lineJoin = 'round';
  const at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * 1200 / r.width, (e.clientY - r.top) * 1200 / r.height]; };
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); hist.push(g.getImageData(0, 0, 1200, 1200)); if (hist.length > 12) hist.shift(); p = at(e); c.onpointermove(e); };
  c.onpointermove = e => { if (!p) return; for (const v of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const n = at(v); g.globalAlpha = 1; g.globalCompositeOperation = t === 'hi' ? 'multiply' : 'source-over'; g.strokeStyle = t === 'rub' ? '#fff' : t === 'hi' ? { '#1d1a24': '#e4e0ea', '#6821ff': '#ddccff', '#d3224f': '#ffc9d6', '#0a7f45': '#c4f0d3', '#0a5bd8': '#c9deff' }[col] : col; g.lineWidth = t === 'rub' ? 70 : t === 'hi' ? 44 : 6 + (v.pointerType === 'pen' ? v.pressure * 10 : 3); g.beginPath(); g.moveTo(...p); g.lineTo(...n); g.stroke(); p = n; } };
  c.onpointerup = c.onpointercancel = () => p = null;
  const tools = h('div', { class: 'acts', style: 'justify-content:space-between' });
  const draw = () => tools.replaceChildren(...[['pen', 'ink_pen', 'Penna'], ['hi', 'ink_highlighter', 'Evidenziatore'], ['rub', 'ink_eraser', 'Gomma']].map(([k, i, l]) => btn(i, l, () => { t = k; draw(); }, t === k ? 'on' : '')), btn('undo', 'Annulla tratto', () => { const x = hist.pop(); if (x) g.putImageData(x, 0, 0); }),
    ...['#1d1a24', '#6821ff', '#d3224f', '#0a7f45', '#0a5bd8'].map((k, i) => h('button', { class: 'dot', style: 'background:' + k, 'aria-label': ['Nero', 'Viola', 'Rosso', 'Verde', 'Blu'][i], 'aria-pressed': String(k === col), onclick: () => { col = k; if (t === 'rub') t = 'pen'; draw(); } })));
  draw();
  sheet(h('h2', {}, 'Disegno'), c, tools, h('div', { class: 'acts end' }, h('button', { class: 'btn text', onclick: back }, 'Annulla'), h('button', { class: 'btn fill', onclick: async () => { const d = await shrink(c); closeThen(() => putImage(d)); } }, 'Inserisci')));
}
$('edTools').querySelector('.tool').append(h('button', { id: 'dueBtn', class: 'ib', 'aria-label': 'Scadenza della voce', title: 'Scadenza della voce', hidden: true, onclick: () => dueSheet(up('ul.check>li')) }, svg('alarm')), btn('match_case', 'Formato', tool(() => { $('tpick').hidden = true; $('fmt').hidden = !$('fmt').hidden; state(); seeCaret(); })), btn('checklist', 'Lista da spuntare', tool(() => listAs('check'))), btn('table', 'Tabella', tool(() => { if (up('td')) return snack('Usa i pulsanti attorno alla tabella'); $('tpick').hidden ? $('tpick').show() : $('tpick').hidden = true; })), btn('attach_file', 'Aggiungi allegato o link', attach), btn('draw', 'Disegno', sketch), btn('mic', 'Dettatura', dictate));

/* ---------- Tastiera: la barra resta sempre sopra ---------- */
const root = document.documentElement, vv = window.visualViewport, framed = window !== window.top, touchy = matchMedia('(pointer:coarse)');
let clip = 0, tall = innerHeight, wide = innerWidth, folT;
try { localStorage.removeItem('barra'); } catch { }
const guess = () => Math.round(Math.min(innerHeight * .55, screen.height * .38));
const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.nodeName) || document.activeElement === ed;
function keyboard() {
  if (innerWidth !== wide) { wide = innerWidth; tall = innerHeight; } tall = Math.max(tall, innerHeight);
  const B = document.body.classList, gap = vv && Math.abs(vv.scale - 1) < .02 ? innerHeight - vv.height - vv.offsetTop : 0, k = typing() ? Math.round(Math.max(0, gap, clip)) : 0;
  const known = k > 80 || (typing() && tall - innerHeight > 120); if (known || !typing()) B.remove('est');
  const est = B.contains('est'), on = known || est, base = est ? guess() : k > 80 ? k : 0;
  const bar = on ? Math.max(0, Math.min(innerHeight - 200, base)) : 0;
  root.style.setProperty('--kb', bar + 'px'); B.toggle('kb', on);
  seeCaret();
}
function caretBox() { const s = getSelection(); if (!s.rangeCount || !ed.contains(s.anchorNode)) return null; const r = s.getRangeAt(0), b = r.getClientRects(); if (b.length) return b[b.length - 1]; const n = s.anchorNode; return (n.nodeType === 1 ? n.childNodes[s.anchorOffset]?.nodeType === 1 ? n.childNodes[s.anchorOffset] : n : n.parentElement).getBoundingClientRect(); }
function seeCaret() { // il cursore non finisce mai sotto la barra
  if (!cur || desk() || document.activeElement !== ed) return; const b = caretBox(), t = $('edTools'); if (!b) return;
  const over = b.top + Math.min(b.height, 30) + 14 - t.getBoundingClientRect().top; if (over > 0) $('pane').scrollTop += over;
}
$('edTools').addEventListener('transitionend', e => e.target === $('edTools') && seeCaret());
vv?.addEventListener('resize', keyboard); vv?.addEventListener('scroll', keyboard); addEventListener('resize', keyboard);
if (framed) { // dentro un'altra app: quanta parte della pagina è davvero visibile
  const io = new IntersectionObserver(l => { const e = l.at(-1); clip = e.isIntersecting ? Math.max(0, innerHeight - e.intersectionRect.bottom) : 0; keyboard(); }, { threshold: Array.from({ length: 101 }, (_, i) => i / 100) }); io.observe($('app'));
}
document.addEventListener('focusin', () => { keyboard(); clearTimeout(folT);
  // Se l'app che ospita la pagina non segnala la tastiera se ne stima l'altezza
  if (framed && touchy.matches && document.activeElement === ed) folT = setTimeout(() => { if (document.activeElement === ed && !document.body.classList.contains('kb')) { document.body.classList.add('est'); keyboard(); } }, 500); });
document.addEventListener('focusout', () => { clearTimeout(folT); setTimeout(keyboard, 60); });
document.addEventListener('selectionchange', () => requestAnimationFrame(seeCaret));

/* ---------- Dettatura ---------- */
function dictated(t) {
  t = (t || '').trim(); if (!t || !cur || cur.shut) return; restore();
  const s = getSelection(), r = s.rangeCount ? s.getRangeAt(0) : null, n = r?.startContainer, before = n?.nodeType === 3 ? n.data.slice(0, r.startOffset) : '';
  if (!before.trim() || /[.!?]\s*$/.test(before)) t = t[0].toUpperCase() + t.slice(1);
  cmd('insertText', (before && !/\s$/.test(before) ? ' ' : '') + t); touch();
}
self.dictated = (t, err) => err ? snack(err === 'none' ? 'Questo telefono non ha la dettatura: installa o attiva l’app Google' : 'Dettatura non riuscita') : dictated(t);
let rec = null;
function dictate() {
  if (APK?.dictate) return APK.dictate();
  const R = self.SpeechRecognition || self.webkitSpeechRecognition;
  if (PREVIEW || !R) return snack(PREVIEW ? 'Nell’anteprima il microfono non è disponibile: funziona nell’app' : 'Questo browser non supporta la dettatura');
  if (rec) return rec.stop();
  const b = document.activeElement?.closest?.('.tool') || $('edTools'), m = $('edTools').querySelector('[aria-label=Dettatura]'); rec = new R(); rec.lang = 'it-IT'; rec.continuous = true;
  rec.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) dictated(e.results[i][0].transcript); };
  rec.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') snack(e.error === 'not-allowed' ? 'Consenti il microfono per dettare' : 'Dettatura non riuscita'); };
  rec.onend = () => { rec = null; m.classList.remove('on'); }; m.classList.add('on'); rec.start();
}

/* ---------- Trova nella nota ---------- */
let hits = [], hit = 0;
function findBar(v) { $('find').hidden = false; $('fq').value = v || ''; hits = []; $('fn').textContent = ''; v ? find(0) : $('fq').focus(); }
function find(step) {
  const q = flat($('fq').value);
  if (!step) { hits = []; hit = 0; const w = document.createTreeWalker(ed, 4); if (q) for (let n; n = w.nextNode();) for (let i = -1; (i = flat(n.data).indexOf(q, i + 1)) >= 0;) { const r = new Range(); r.setStart(n, i); r.setEnd(n, Math.min(i + q.length, n.length)); hits.push(r); } }
  else if (hits.length) hit = (hit + step + hits.length) % hits.length;
  $('fn').textContent = !q ? '' : hits.length ? `${hit + 1} di ${hits.length}` : 'Nessuno';
  CSS.highlights?.set('trova', new Highlight(...hits)); if (hits[hit]) { CSS.highlights?.set('trovato', new Highlight(hits[hit])); hits[hit].startContainer.parentElement.scrollIntoView({ block: 'center' }); } else CSS.highlights?.delete('trovato');
}
$('fq').oninput = () => find(0); $('fq').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); find(e.shiftKey ? -1 : 1); } };
$('fnext').onclick = () => find(1); $('fclose').onclick = () => { $('find').hidden = true; CSS.highlights?.delete('trova'); CSS.highlights?.delete('trovato'); };

/* ---------- Fogli ---------- */
let sheetOpen = false;
function sheet(...kids) {
  kids = kids.flat().filter(Boolean); if (!popAt && kids[0]?.nodeName === 'H2') kids[0] = h('div', { class: 'shead' }, kids[0], btn('close', 'Chiudi', back)); // ogni finestra ha la sua X
  $('sheet').replaceChildren(...kids);
  if (!sheetOpen) { sheetOpen = true; $('sheetwrap').hidden = false; openLayer(() => { sheetOpen = false; $('sheetwrap').hidden = true; $('sheet').replaceChildren(); }); }
  $('sheetwrap').classList.remove('wide', 'max'); placePop(); $('sheet').scrollTop = 0; $('sheet').focus({ preventScroll: true });
}
$('sheetwrap').addEventListener('click', e => e.target === $('sheetwrap') && back());
const confirmSheet = (t, d, ok, f) => sheet(h('h2', {}, t), h('p', {}, d), h('div', { class: 'acts end' }, h('button', { class: 'btn text', onclick: back }, 'Annulla'), h('button', { class: 'btn err', onclick: () => closeThen(f) }, ok)));

/* ---------- Impostazioni e account ---------- */
const item = (i, t, d, f, c = '') => h('button', { class: 'item ' + c, onclick: f }, svg(i), h('span', {}, t, d && h('small', {}, d)));
const ERR = { login: 'Accesso scaduto: tocca per ricollegare Google Drive.', net: 'Nessuna connessione. Riprova quando sei online.', denied: 'Non hai concesso il permesso a Google Drive.', scope: 'Manca il permesso per Google Drive: accedi di nuovo e lascia attiva la casella.', popup: 'Il browser ha bloccato la finestra di Google: consentila e riprova.', disabled: 'L’API di Google Drive non è attiva nel progetto Google Cloud (vedi LEGGIMI).', full: 'Lo spazio del tuo account Google è esaurito.', unregistered: 'Google non riconosce ancora questa app: completa la registrazione descritta nel file LEGGIMI.', noplay: 'Servono i Google Play Services per accedere con Google.' };
const errText = e => { const c = typeof e === 'string' ? e : e.code || ''; return ERR[c] || 'Qualcosa non ha funzionato (' + (c || e.message) + ').'; };
const STATE = { ok: ['cloud_done', 'Salvate su Google Drive'], sync: ['sync', 'Sincronizzazione in corso'], offline: ['cloud_off', 'Offline: le modifiche partiranno al ritorno della rete'], error: ['cloud_alert', 'Sincronizzazione interrotta'], off: ['settings', ''] };
// Foto del profilo, altrimenti l'iniziale, altrimenti una sagoma
function avatar(u) {
  if (u?.photo && /^data:image\/(png|jpeg|webp|gif);base64,/.test(u.photo)) return h('img', { class: 'av', src: u.photo, alt: '' });
  return u ? h('span', { class: 'av let' }, [...(u.name || u.email)][0].toUpperCase()) : h('span', { class: 'av' }, svg('person'));
}
function statusUi() {
  const st = S.status, t = STATE[st.state][1], b = $('accBtn');
  b.replaceChildren(avatar(st.user), st.user && st.state !== 'ok' ? h('i', { class: 'dotst ' + st.state }) : '');
  b.setAttribute('aria-label', st.user ? `Account ${st.user.email}. ${t}` : 'Account e impostazioni');
  if (!$('menuwrap').hidden) drawMenu(); if (ready0) drawSide();
}
let ready0 = false;
S.onStatus(statusUi);
let inst = null; // sul computer il browser propone di installare il sito come app
if (!PREVIEW && !APK) { addEventListener('beforeinstallprompt', e => { e.preventDefault(); inst = e; }); addEventListener('appinstalled', () => { inst = null; snack('Note è installata'); }); }
// Tastiera: Ctrl+K cerca, Ctrl+F trova nella nota, Alt+N nuova nota
addEventListener('keydown', e => {
  if (sheetOpen || !$('welcome').hidden || !$('menuwrap').hidden) return; const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
  if (c && !e.shiftKey && k === 'k') { e.preventDefault(); if (narrow() && cur) return; $('q').focus(); $('q').select(); }
  else if (c && !e.shiftKey && k === 'f' && cur && !cur.shut) { e.preventDefault(); findBar(); $('fq').focus(); }
  else if (e.altKey && !c && e.code === 'KeyN' && !$('fab').hidden) { e.preventDefault(); create(); }
});
function drawMenu() {
  const st = S.status, u = st.user, then = f => () => closeThen(f);
  $('menu').replaceChildren(
    u ? h('div', { class: 'who' }, avatar(u), h('div', {}, h('b', {}, u.name || u.email), u.name ? h('small', {}, u.email) : null)) : h('div', { class: 'who' }, avatar(null), h('div', {}, h('b', {}, 'Nessun account'), h('small', {}, 'Le note restano su questo dispositivo'))),
    h('div', { class: 'group' },
      PREVIEW ? item('cloud_off', 'Accedi con Google', 'Non disponibile in anteprima', then(() => snack('L’accesso funziona nell’app'))) : !u ? item('cloud_done', 'Accedi con Google', 'Ritrova le note ovunque', then(signin))
        : item(STATE[st.state][0], st.error ? 'Sincronizzazione interrotta' : 'Sincronizza ora', st.error ? errText(st.error) : STATE[st.state][1], () => st.error === 'login' || st.error === 'scope' ? closeThen(signin) : S.sync()),
      inst && item('download', 'Installa Note', 'Si apre in una finestra sua, come un programma', () => { const e = inst; inst = null; closeThen(() => e.prompt()); }),
      u && item('verified', 'Controllo sincronizzazione', null, then(syncSheet)), item('settings', 'Impostazioni', null, then(settings)),
      u && item('logout', 'Esci', null, then(() => { const p = S.pending(); confirmSheet('Uscire?', p ? `Ci sono ${p} modifiche non ancora inviate: resteranno su questo dispositivo e partiranno al prossimo accesso.` : 'Le note restano nel tuo Google Drive e spariscono da questo dispositivo.', 'Esci', () => S.logout()); }))));
}
$('accBtn').onclick = () => { $('menuwrap').hidden = false; drawMenu(); $('menu').focus({ preventScroll: true }); openLayer(() => { $('menuwrap').hidden = true; $('accBtn').focus({ preventScroll: true }); }); };
$('menuwrap').addEventListener('click', e => e.target === $('menuwrap') && back());
const seg = (opts, val, f) => h('div', { class: 'seg' }, opts.map(([v, l]) => h('button', { 'aria-pressed': String(v === val), onclick: () => f(v) }, l)));
const toggle = (l, on, f) => h('button', { class: 'tgl', role: 'switch', 'aria-checked': String(!!on), 'aria-label': l, onclick: () => f(!on) }, h('i'));
function settings() {
  const y = $('sheet').scrollTop;
  (desk() ? (...k) => deskSettings(k) : phoneSettings)(h('h2', {}, 'Impostazioni'), 
    h('h3', { id: desk() ? null : 'setline' }, 'Vista'), seg([['list', 'Lista'], ['gallery', 'Griglia']], prefs.view, v => { prefs.view = v; theme(); setDesk(); if (grid()) closeEditor(); render(); settings(); }),
    h('h3', {}, 'Ordina le note per'), seg([['u', 'Modifica'], ['cr', 'Creazione'], ['t', 'Titolo']], prefs.sort, v => { prefs.sort = v; theme(); render(); settings(); }),
    h('h3', {}, 'Raggruppa per data'), toggle('Raggruppa per data', prefs.group, v => { prefs.group = v; theme(); render(); settings(); }),
    h('h3', {}, 'Dimensione del testo nelle note'), seg([['s', 'Piccola'], ['m', 'Media'], ['l', 'Grande']], prefs.size, v => { prefs.size = v; theme(); settings(); }),
    h('h3', {}, 'Voci completate in fondo alla lista'), toggle('Voci completate in fondo alla lista', prefs.sink, v => { prefs.sink = v; theme(); settings(); }),
    h('h3', {}, 'Salva le registrazioni'), seg([['drive', 'Anche su Drive'], ['loc', 'Solo qui']], prefs.audio === 'loc' ? 'loc' : 'drive', v => { prefs.audio = v; theme(); settings(); }),
    !PREVIEW && h('h3', {}, 'Cerca il testo nelle foto'), !PREVIEW && toggle('Cerca il testo nelle foto', prefs.ocr !== false, v => { prefs.ocr = v; theme(); settings(); ocrPlan(500); }),
    APK?.lockState && APK.lockState() !== 'no' && h('div', { class: 'group', style: 'margin-top:22px' }, item(APK.lockState() === 'on' ? 'lock-fill' : 'lock_open', 'Blocca l’app', APK.lockState() === 'on' ? 'Attivo: tocca per disattivarlo' : 'Si apre solo con impronta o PIN del telefono', () => APK.lockSet(APK.lockState() !== 'on'))),
    APK?.bioState?.() === 'saved' && h('div', { class: 'group', style: 'margin-top:22px' }, item('fingerprint', 'Sblocco con impronta attivo', 'Tocca per disattivarlo', () => { APK.bioClear(); settings(); })),
    h('h3', {}, 'Tema'), seg([['auto', 'Sistema'], ['light', 'Chiaro'], ['dark', 'Scuro'], ['amoled', 'AMOLED']], prefs.theme, v => { prefs.theme = v; theme(); settings(); }),
    h('h3', {}, 'Effetto vetro'), toggle('Effetto vetro', prefs.glass !== false, v => { prefs.glass = v; theme(); settings(); }),
    h('h3', {}, 'Colore'), h('div', { class: 'sw' }, Object.entries(SEEDS).map(([k, c]) => h('button', { 'aria-label': k, 'aria-pressed': String(k === prefs.seed), style: 'background:' + c, onclick: () => { prefs.seed = k; theme(); settings(); } }, k === prefs.seed ? svg('check') : ''))),
    h('div', { class: 'group', style: 'margin-top:14px' }, APK?.accent() ? item(prefs.seed === 'foto' && read('foto', {}).sys ? 'check' : 'sync', 'Colore adattivo', 'Segue da solo lo sfondo del telefono', () => sysColor(true)) : null, item(prefs.seed === 'foto' && !read('foto', {}).img && !read('foto', {}).sys ? 'check' : 'palette', 'Scegli un colore', 'Qualsiasi tinta, con l’intensità che vuoi', colorSheet), item(prefs.seed === 'foto' && read('foto', {}).img ? 'check' : 'image', 'Adatta a un’immagine', 'Per esempio lo sfondo del telefono', pickTheme)),
    h('h3', {}, 'Colore delle icone'), swatches(prefs.icon === 'tema' ? '-' : prefs.icon, k => { prefs.icon = k; theme(); render(); settings(); }, 'var(--on-surface-variant)'), h('div', { class: 'group', style: 'margin-top:14px' }, item(prefs.icon === 'tema' ? 'check' : 'palette', 'Segui il colore del tema', null, () => { prefs.icon = 'tema'; theme(); render(); settings(); })),
    !PREVIEW && h('h3', {}, 'Backup'), !PREVIEW && h('div', { class: 'group' }, item('download', 'Esporta le note', 'Note, immagini e registrazioni in un file .zip; le note bloccate restano cifrate', exportAll), item('upload', 'Importa da un file', 'Aggiunge le note di un backup', importAll), item('call_received', 'Importa da altre app', 'Google Keep e file di testo', importSheet), APK?.backupDir && (() => { const d = APK.backupDir(), l = read('backup', 0); return d ? item('check', 'Backup automatico attivo', `Cartella ${d}. ` + (l ? 'Ultimo: ' + dt(l, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : 'Il primo è in corso'), backupSheet) : item('event_repeat', 'Backup automatico', 'Ogni settimana, in una cartella del telefono', () => APK.backupPick()); })()),
    h('div', { class: 'group', 'data-inf': '', style: 'margin-top:24px' }, item('info', 'Informazioni sull’app', 'Versione ' + ver().v, aboutSheet)));
  $('sheet').scrollTop = y;
}
function setCustom(r) {
  let e = $('foto'); if (!e) document.head.append(e = h('style', { id: 'foto' })); e.textContent = r.css;
  keep('foto', r); prefs.seed = 'foto'; theme();
}
async function sysColor(force) { // Material You: tinta che Android ricava dallo sfondo
  const x = APK?.accent(), o = read('foto', {}); if (!x || (!force && !(prefs.seed === 'foto' && o.sys && o.hex !== x))) return;
  const { fromHex } = await import('./colori.js'); setCustom({ ...fromHex(x), hex: x, sys: true }); if (sheetOpen && $('setline')) settings();
}
self.nativeResume = () => { theme(); sysColor(); if (S.notes.size) { native(); autoBackup(); self.recReady(); S.sync().finally(actions); if (isR(where)) render(); } };
async function colorSheet() {
  const { fromHue, wheel } = await import('./colori.js'), old = read('foto', {});
  const rng = (id, l, max, v, bg) => h('input', { type: 'range', id, min: 0, max, value: String(v), 'aria-label': l, style: bg ? `background:linear-gradient(90deg,${bg})` : null });
  const a = rng('hue', 'Tinta', 359, Math.round(old.hue ?? 285), wheel()), b = rng('chr', 'Intensità', 100, Math.round(old.chroma ?? 48));
  const go = () => setCustom({ ...fromHue(+a.value, +b.value), hue: +a.value, chroma: +b.value });
  a.oninput = b.oninput = go;
  sheet(h('h2', {}, 'Scegli un colore'), h('h3', {}, 'Tinta'), a, h('h3', {}, 'Intensità'), b, h('div', { class: 'demo' }, ...['primary', 'primary-container', 'secondary-container', 'tertiary-container'].map(k => h('i', { style: `background:var(--${k})` }))), h('div', { class: 'acts end' }, h('button', { class: 'btn fill', onclick: back }, 'Fatto')));
}
function ver() { const [v, b, os] = (APK?.version?.() || '').split('|'); return v ? { v, b, os: 'Android ' + os } : { ...APP, os: PREVIEW ? 'Anteprima' : 'Versione web' }; }
const LOGO = '<svg class="logo" viewBox="18 18 72 72" role="img" aria-label="Logo di Note"><defs><linearGradient id="lg-b" x1="30" y1="0" x2="78" y2="108" gradientUnits="userSpaceOnUse"><stop offset=".1" stop-color="#3d3d45"/><stop offset=".48" stop-color="#17171a"/><stop offset=".85" stop-color="#000"/></linearGradient><radialGradient id="lg-h" cx="38" cy="22" r="52" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><linearGradient id="lg-w" x1="29" y1="60" x2="46" y2="52" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#a3a3ae"/><stop offset=".5" stop-color="#777782"/><stop offset="1" stop-color="#2b2b30"/></linearGradient><linearGradient id="lg-c" x1="70" y1="36" x2="50" y2="74" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#f3f3f7"/><stop offset="1" stop-color="#b9b9c6"/></linearGradient><filter id="lg-s" x="0" y="0" width="108" height="108" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="2.6"/></filter><filter id="lg-i" x="0" y="0" width="108" height="108" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation=".7"/></filter></defs><rect width="108" height="108" fill="url(#lg-b)"/><rect width="108" height="108" fill="url(#lg-h)"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path class="lw" pathLength="1" d="M30.5 58C33 49.5 40 45.5 43.8 53" stroke="#000" stroke-width="9.5" opacity=".55" filter="url(#lg-s)" transform="translate(1 3.5)"/><path class="lw" pathLength="1" d="M30.5 58C33 49.5 40 45.5 43.8 53" stroke="url(#lg-w)" stroke-width="9" /><path class="lc" pathLength="1" d="M43.8 53C47 59.5 47.5 69.5 54.5 69.5C62 69.5 66.5 49.5 77 38.5" stroke="#000" stroke-width="10.5" opacity=".85" filter="url(#lg-s)" transform="translate(-.5 4)"/><path class="lc" pathLength="1" d="M43.8 53C47 59.5 47.5 69.5 54.5 69.5C62 69.5 66.5 49.5 77 38.5" stroke="url(#lg-c)" stroke-width="9" /><path class="lc" pathLength="1" d="M43.8 53C47 59.5 47.5 69.5 54.5 69.5C62 69.5 66.5 49.5 77 38.5" stroke="#fff" stroke-width="2.4" opacity=".95" filter="url(#lg-i)" transform="translate(-1.3 -1.9)"/></g></svg>';
function aboutSheet() {
  const i = ver(), web = /Chrome\/(\d+)/.exec(navigator.userAgent)?.[1], row = (k, v) => h('div', { class: 'item fact' }, h('span', {}, k), h('b', {}, String(v)));
  const logo = h('template'); logo.innerHTML = LOGO;
  sheet(h('div', { class: 'shead' }, btn('arrow_back', 'Torna alle impostazioni', settings), h('i', { style: 'flex:1' }), btn('close', 'Chiudi', back)),
    h('div', { class: 'about' }, logo.content.firstChild, h('h2', {}, 'Note'), h('p', {}, 'Le tue note, ovunque')),
    h('div', { class: 'group' }, row('Versione', i.v), row('Build', i.b), row('Sistema', i.os), web && row('Motore web', 'Chrome ' + web)),
    h('div', { class: 'group', style: 'margin-top:14px' }, item('content_copy', 'Copia i dettagli', 'Utili per segnalare un problema', async () => {
      const t = `Note ${i.v} (build ${i.b}), ${i.os}` + (web ? `, motore web Chrome ${web}` : '') + `, schermo ${innerWidth}×${innerHeight}`;
      try { APK ? APK.copy(t) : await navigator.clipboard.writeText(t); snack('Dettagli copiati'); } catch { snack('Copia non riuscita'); }
    })), h('p', { class: 'lic' }, 'Icone Material Symbols, colori Material e lettura del testo Tesseract: licenza Apache 2.0. Carattere Google Sans Flex: SIL Open Font License 1.1.'));
}
function pickTheme() {
  const f = h('input', { type: 'file', accept: 'image/*' });
  f.onchange = async () => {
    const file = f.files[0]; if (!file) return; const u = URL.createObjectURL(file);
    try {
      const [{ fromPixels }, i] = await Promise.all([import('./colori.js'), (async () => { const i = new Image(); i.src = u; await i.decode(); return i; })()]);
      const k = 112 / Math.max(i.width, i.height), c = h('canvas', { width: Math.max(1, Math.round(i.width * k)), height: Math.max(1, Math.round(i.height * k)) }), g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(i, 0, 0, c.width, c.height); const r = fromPixels(g.getImageData(0, 0, c.width, c.height).data);
      setCustom(r); if (sheetOpen) settings();
    } catch (e) { console.error(e); snack('Immagine non leggibile'); }
    URL.revokeObjectURL(u);
  };
  f.click();
}
// Schermata di benvenuto: solo al primo avvio
function welcome() {
  const w = $('welcome'), bye = () => { keep('benvenuto', 1); w.classList.add('via'); setTimeout(() => w.hidden = true, 560); $('app').inert = false; };
  $('wart').replaceChildren(art('note')); w.hidden = false; $('app').inert = true;
  $('wskip').onclick = bye;
  $('wlogin').onclick = async () => {
    if (PREVIEW) return snack('Nell’anteprima l’accesso non è disponibile: funziona nell’app');
    $('wlogin').disabled = true; if (await signin()) bye(); $('wlogin').disabled = false;
  };
}
async function signin() {
  if (!APK && !clientId) return setup();
  try { await S.login(); snack('Accesso effettuato'); return true; }
  catch (e) { if (!['closed', 'cancelled'].includes(e.code)) sheet(h('h2', {}, 'Accesso non riuscito'), h('p', {}, errText(e.code === 'login' ? { code: 'unknown', message: 'riprova' } : e)), h('div', { class: 'acts end' }, h('button', { class: 'btn fill', onclick: back }, 'Ho capito'))); }
}
const okId = v => /^[\w-]+\.apps\.googleusercontent\.com$/.test(v || '') ? v : '';
function setup() {
  const i = h('input', { class: 'field', id: 'cid', placeholder: '….apps.googleusercontent.com', 'aria-label': 'ID client Google', autocapitalize: 'off', spellcheck: 'false' }), msg = h('p', { class: 'msg', role: 'alert' });
  sheet(h('h2', {}, 'Collega Google'), h('p', {}, 'Per il sito web serve l’ID client creato una sola volta in Google Cloud: i passi sono nel file LEGGIMI.'), h('form', { onsubmit: e => { e.preventDefault(); const v = okId(i.value.trim()); if (!v) return msg.textContent = 'L’ID deve finire con .apps.googleusercontent.com'; keep('gid', v); location.reload(); } }, i, msg, h('div', { class: 'acts end' }, h('button', { class: 'btn fill' }, 'Continua'))));
}

/* ---------- Avvisi ---------- */
let snT;
function snack(t, a, f) {
  clearTimeout(snT); const s = $('snack'); s.hidden = true; void s.offsetWidth;
  s.replaceChildren(h('span', {}, t), a ? h('button', { onclick: () => { s.hidden = true; f(); } }, a) : ''); s.hidden = false;
  snT = setTimeout(() => s.hidden = true, a ? 6000 : 4000);
}

/* ---------- Backup ---------- */
/* ---------- Backup completo ---------- */
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
async function zipOf(files) { // archivio .zip senza compressione: [nome, Blob]
  const te = new TextEncoder(), out = [], dir = []; let at = 0;
  for (const [name, b] of files) {
    let c = 0xffffffff; for (let i = 0; i < b.size; i += 4194304) { const u = new Uint8Array(await b.slice(i, i + 4194304).arrayBuffer()); for (let k = 0; k < u.length; k++) c = CRC[(c ^ u[k]) & 255] ^ c >>> 8; } c = (c ^ 0xffffffff) >>> 0;
    const nm = te.encode(name), H = new DataView(new ArrayBuffer(30)), D = new DataView(new ArrayBuffer(46));
    H.setUint32(0, 0x04034b50, true); H.setUint16(4, 20, true); H.setUint16(6, 2048, true); H.setUint16(12, 33, true); H.setUint32(14, c, true); H.setUint32(18, b.size, true); H.setUint32(22, b.size, true); H.setUint16(26, nm.length, true);
    D.setUint32(0, 0x02014b50, true); D.setUint16(4, 20, true); D.setUint16(6, 20, true); D.setUint16(8, 2048, true); D.setUint16(14, 33, true); D.setUint32(16, c, true); D.setUint32(20, b.size, true); D.setUint32(24, b.size, true); D.setUint16(28, nm.length, true); D.setUint32(42, at, true);
    out.push(H, nm, b); dir.push(D, nm); at += 30 + nm.length + b.size;
  }
  const E = new DataView(new ArrayBuffer(22)), ds = dir.reduce((a, x) => a + x.byteLength, 0); E.setUint32(0, 0x06054b50, true); E.setUint16(8, files.length, true); E.setUint16(10, files.length, true); E.setUint32(12, ds, true); E.setUint32(16, at, true);
  return new Blob([...out, ...dir, E], { type: 'application/zip' });
}
async function packAll() { const a = []; for (const r of all()) if (r.k === 'a') { const b = await S.blobGet(r.id); if (b) a.push(['audio/' + r.id, b]); } return { blob: await zipOf([['note.json', new Blob([pack()])], ...a]), audio: a.length, lost: all().filter(r => r.k === 'a').length - a.length }; }
let cacheBusy = false; // su Android il file passa a pezzi attraverso un'area temporanea
async function toCache(b) { for (let i = 0; i < b.size; i += 786432) { const u = new Uint8Array(await b.slice(i, i + 786432).arrayBuffer()); let s = ''; for (let k = 0; k < u.length; k += 8192) s += String.fromCharCode(...u.subarray(k, k + 8192)); APK.fileChunk(btoa(s), i === 0); } }
const bname = () => `note-backup-${new Date().toLocaleDateString('sv')}.zip`;
async function exportAll() {
  if (cacheBusy) return; cacheBusy = true; snack('Preparo il backup…');
  try {
    const { blob, audio, lost } = await packAll();
    if (APK?.backupCache) { await toCache(blob); APK.fileSave(bname(), 'application/zip'); } else { const a = h('a', { href: URL.createObjectURL(blob), download: bname() }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); }
    keep('copia', Date.now()); snack(lost ? `Backup pronto. ${lost === 1 ? '1 registrazione non è' : lost + ' registrazioni non sono'} su questo dispositivo: ascoltale una volta per includerle` : 'Backup pronto' + (audio ? `, con ${audio} registrazion${audio === 1 ? 'e' : 'i'}` : ''));
  } catch (e) { console.error(e); snack('Backup non riuscito: spazio esaurito?'); } cacheBusy = false;
}
// Backup settimanale: parte alla prima apertura utile, nella cartella scelta
const pack = () => JSON.stringify({ app: 'note', v: 2, notes: all().map(({ dirty, base, by, ...n }) => n) });
async function autoBackup(now) {
  if (!APK?.backupDir?.() || !live().length || cacheBusy || (!now && Date.now() - read('backup', 0) < 7 * DAY)) return; cacheBusy = true;
  try { const { blob, audio } = await packAll(); await toCache(blob); APK.backupCache(bname(), audio ? 2 : 5); } catch (e) { console.error(e); self.backupDone(false); } cacheBusy = false;
}
self.backupReady = () => { autoBackup(true); if (sheetOpen && $('setline')) settings(); };
self.backupDone = ok => { if (ok) keep('backup', Date.now()); snack(ok ? 'Backup salvato nella cartella scelta' : 'Backup non riuscito: scegli di nuovo la cartella'); if (sheetOpen && $('setline')) settings(); };
const backupSheet = () => sheet(h('div', { class: 'shead' }, btn('arrow_back', 'Torna alle impostazioni', settings), h('h2', {}, 'Backup automatico')), h('div', { class: 'group', style: 'margin-top:14px' }, item('download', 'Salva adesso', null, () => autoBackup(true)), item('folder', 'Cambia cartella', APK.backupDir(), () => APK.backupPick()), item('close', 'Disattiva', 'I backup già salvati restano', () => { APK.backupOff(); settings(); }, 'danger')));
function importAll() {
  const f = h('input', { type: 'file', accept: '.zip,.json,application/json,application/zip' });
  f.onchange = async () => {
    try {
      const F = f.files[0]; if (!F) return; const Z = /\.zip$/i.test(F.name) || /zip/.test(F.type) ? await I.zip(F) : null; if (Z && !Z.has('note.json')) throw 0; if (Z) snack('Importo il backup…');
      const d = JSON.parse(Z ? await (await Z.get('note.json').blob(3e8)).text() : await F.text()); if (!Array.isArray(d.notes) || d.v !== 2) throw 0; let k = 0;
      for (const n of d.notes) {
        if (!/^[\w-]{6,60}$/.test(n.id) || (S.notes.get(n.id) && !S.notes.get(n.id).del)) continue; // già presente: non si sovrascrive
        const { del, ...v } = n; if (v.k && !['f', 'i', 'c', 'v', 'a', 't'].includes(v.k)) continue;
        if (!v.k) { v.h = clean(String(v.h || '')); if (!v.lock) v.t = title(v.h); k++; }
        if (v.k === 'a') v.up = 0;
        await S.save(v);
      }
      if (Z) for (const [name, e] of Z) { const id = /^audio\/(a-[\w-]+)$/.exec(name)?.[1], r = id && audio(id); if (r && !await S.blobGet(id)) await S.blobPut(id, new Blob([await e.blob(2e9)], { type: /^audio\//.test(r.type) ? r.type : 'audio/mp4' })); }
      snack(k === 1 ? '1 nota importata' : k + ' note importate');
    } catch { snack('Il file non è un backup valido'); }
  };
  f.click();
}

/* ---------- Promemoria ---------- */
function whenR(t) { const d = new Date(t), a = new Date(); a.setHours(0, 0, 0, 0); const k = Math.floor((t - a) / DAY), o = dt(t, { hour: '2-digit', minute: '2-digit' }); return (k === 0 ? 'Oggi' : k === 1 ? 'Domani' : dt(t, { weekday: 'short', day: 'numeric', month: 'short' })) + ' ' + o; }
// Con la ripetizione conta la prossima ricorrenza a partire dalla data scelta
const REP = { d: 'ogni giorno', w: 'ogni settimana', m: 'ogni mese', y: 'ogni anno' }, repL = n => n.rr ? ', ' + REP[n.rr] : '';
function nextR(base, rep, after) {
  const b = new Date(base), step = { d: 1, w: 7, m: 30, y: 365 }[rep]; if (!step) return 0;
  for (let k = Math.max(0, Math.floor((after - base) / DAY / step) - 2); ; k++) {
    const d = new Date(base);
    if (rep === 'd' || rep === 'w') d.setDate(b.getDate() + k * step);
    else { d.setDate(1); d.setMonth(b.getMonth() + k * (rep === 'y' ? 12 : 1)); d.setDate(Math.min(b.getDate(), new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
    if (+d > after) return +d;
  }
}
const effR = n => !n.r || n.s === 'x' ? 0 : n.r > Date.now() ? n.r : n.rr ? nextR(n.r, n.rr, Date.now()) : 0;
function remindSheet(id) {
  const n0 = S.notes.get(id); let rep = effR(n0) ? n0.rr || '' : '', when = loc(effR(n0) || Math.ceil(Date.now() / 36e5 + .01) * 36e5);
  const put = async o => { if (cur?.id === id) { await commit(); Object.assign(cur, o); } await S.save({ ...S.notes.get(id), ...o }, true); };
  const ok = t => { if (!(t > Date.now())) return snack('Scegli un momento futuro'); askN(); closeThen(async () => { await put({ r: t, rr: rep || null }); render(); snack('Promemoria: ' + whenR(t) + (rep ? ', ' + REP[rep] : '')); }); };
  const draw = () => {
    const n = S.notes.get(id), on = effR(n), i = h('input', { class: 'field', type: 'datetime-local', id: 'rw', 'aria-label': 'Data e ora', value: when, onchange: e => when = e.target.value });
    sheet(h('h2', {}, 'Promemoria'), on ? h('p', {}, 'Impostato: ' + whenR(on) + repL(n)) : !APK && h('p', {}, 'Sul computer l’avviso arriva mentre Note è aperta. Sul telefono arriva sempre.'),
      h('h3', {}, 'Ripeti'), seg([['', 'Mai'], ['d', 'Giorno'], ['w', 'Sett.'], ['m', 'Mese'], ['y', 'Anno']], rep, async v => { rep = v; if (on) await put({ r: on, rr: rep || null }); draw(); }),
      h('h3', {}, 'Quando'), h('div', { class: 'group' }, quick().map(([l, t]) => item('notifications', l, whenR(t), () => ok(t)))),
      h('h3', {}, 'Data e ora'), i, h('div', { class: 'acts end' }, on ? h('button', { class: 'btn text', onclick: () => closeThen(async () => { await put({ r: null, rr: null }); render(); snack('Promemoria rimosso'); }) }, 'Rimuovi') : '', h('button', { class: 'btn fill', onclick: () => ok(+new Date(i.value)) }, 'Imposta')));
  };
  draw();
}


/* ---------- Scadenze delle voci ---------- */
const quick = () => { const at = (days, hh) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(hh, 0, 0, 0); return +d; }, mon = (8 - new Date().getDay()) % 7 || 7; return [['Tra un’ora', Date.now() + 36e5], ['Stasera', at(0, 20)], ['Domani mattina', at(1, 9)], ['Lunedì mattina', at(mon, 9)]].filter(([, t]) => t > Date.now() + 6e4); };
const loc = t => new Date(t - new Date(t).getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
function dues() { ed.querySelectorAll('ul.check>li').forEach(li => { const t = +li.dataset.r; if (t) { li.dataset.rl = whenR(t); li.toggleAttribute('data-late', t < Date.now()); } else { li.removeAttribute('data-rl'); li.removeAttribute('data-late'); } }); }
// L'etichetta sta su una riga sotto il testo: un tocco lì apre la scadenza
function onDue(e) { const li = e.target.closest?.('ul.check>li[data-r]:not([data-d])'); if (!li) return null; const r = new Range(); r.selectNodeContents(li); const b = [...r.getClientRects()], low = b.length ? Math.max(...b.map(x => x.bottom)) : li.getBoundingClientRect().bottom - 24; return e.clientY > low && e.clientX > li.getBoundingClientRect().left ? li : null; }
function dueSheet(li) {
  if (!li) return; if (cur.lock) return snack('Nelle note bloccate le scadenze non possono avvisare');
  const id = cur.id, t0 = +li.dataset.r || 0, i = h('input', { class: 'field', type: 'datetime-local', id: 'rw', 'aria-label': 'Data e ora', value: loc(t0 || Math.ceil(Date.now() / 36e5 + .01) * 36e5) });
  const put = t => { if (t && !(t > Date.now())) return snack('Scegli un momento futuro'); if (t) askN(); closeThen(() => { if (cur?.id !== id || !li.isConnected) return snack('La nota è cambiata: riprova'); t ? li.dataset.r = t : li.removeAttribute('data-r'); dues(); touch(true); snack(t ? 'Scadenza: ' + whenR(t) : 'Scadenza rimossa'); }); };
  sheet(h('h2', {}, 'Scadenza'), h('p', {}, t0 ? 'Impostata: ' + whenR(t0) : 'Solo per questa voce: ' + (ownText(li).slice(0, 80) || 'senza testo')), !APK && h('p', {}, 'Sul computer l’avviso arriva mentre Note è aperta. Sul telefono arriva sempre.'),
    h('div', { class: 'group', style: 'margin-top:14px' }, quick().map(([l, t]) => item('alarm', l, whenR(t), () => put(t)))), h('h3', {}, 'Data e ora'), i,
    h('div', { class: 'acts end' }, t0 ? h('button', { class: 'btn text', onclick: () => put(0) }, 'Rimuovi') : '', h('button', { class: 'btn fill', onclick: () => put(+new Date(i.value)) }, 'Imposta')));
}
// Modifica una nota senza aprirla (spunte da Oggi e dalle notifiche)
async function editHtml(id, f) {
  if (cur?.id === id) await commit();
  const n = S.notes.get(id); if (!n || n.del || n.lock || n.s === 'x') return false;
  const t = h('div'); t.innerHTML = clean(n.h); if (f(t) === false) return false;
  const x = clean(t.innerHTML); if (x === n.h) return false;
  await keepVersion(n); await S.save({ ...n, h: x, t: title(x), m: Date.now() }, true);
  if (cur?.id === id && !cur.shut) { const y = $('pane').scrollTop; show(S.notes.get(id)); $('pane').scrollTop = y; } return true;
}
function done(li) { li.setAttribute('data-d', ''); if (prefs.sink) { const l = [...li.parentElement.children].filter(x => x !== li && !x.hasAttribute('data-d')).at(-1); if (l && l.compareDocumentPosition(li) & 2) l.after(li); } }

/* ---------- Promemoria ---------- */
// Promemoria a sé stanti {k:'t'}: t titolo, tx note, r quando, rr ripetizione, rb data di partenza, fl importante, dn completato il
const RV = [['oggi', 'today', 'Oggi'], ['r-prog', 'calendar_month', 'Programmati'], ['r-tutti', 'checklist', 'Tutti'], ['r-fatti', 'check_circle', 'Completati']], isR = w => RV.some(v => v[0] === w), lastW = { n: 'all', r: 'oggi' };
const tasks = () => [...S.notes.values()].filter(n => n.k === 't' && !n.del), oneLine = x => (x || '').split('\n')[0].slice(0, 120);
const askN = () => { if (APK) APK.askNotify?.(); else if (!PREVIEW && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => { }); };
// Tutto ciò che deve avvisare dopo un certo momento: note, singole voci e promemoria
function alarms(after) {
  const out = [], next = (base, rep, at) => at > after ? at : rep ? nextR(base, rep, after) : 0, due = new Map();
  for (const n of live()) if (n.s !== 'x') {
    const hid = inLk(n), at = n.r ? next(n.r, n.rr, n.r) : 0; if (at) out.push({ id: n.id, k: n.id, t: hid ? 'Nota in una cartella bloccata' : n.t || 'Nota', at, base: n.r, rep: n.rr || '' });
    if (!hid) for (const x of info(n).open) if (x.at > after) { const k = n.id + '/' + x.at, d = due.get(k); d ? d.t += ', ' + x.x.slice(0, 80) : due.set(k, { id: n.id, k, t: x.x.slice(0, 120), s: n.t || 'Nota', at: x.at, base: x.at, rep: '' }); }
  }
  for (const t of tasks()) if (!t.dn && t.r) { const at = next(t.rb || t.r, t.rr, t.r); if (at) out.push({ id: t.id, k: t.id, t: t.t, s: oneLine(t.tx), at, base: t.rb || t.r, rep: t.rr || '' }); }
  return [...out, ...due.values()].sort((a, b) => a.at - b.at);
}
async function finish(id) { // completa; se si ripete passa alla prossima volta
  const t = S.notes.get(id); if (!t || t.del) return null; const o = t.rr && t.r ? { r: nextR(t.rb || t.r, t.rr, Math.max(Date.now(), t.r)) } : { dn: Date.now() };
  await S.save({ ...t, ...o }, true); return o;
}
function taskRow(t, q) {
  const late = !t.dn && t.r && t.r < Date.now(), old = { r: t.r || null, dn: t.dn || null };
  const undo = async () => { const v = S.notes.get(t.id); if (v && !v.del) { await S.save({ ...v, ...old }, true); render(); } };
  const tick = h('button', { class: 'tk r' + (t.dn ? ' on' : ''), 'aria-label': (t.dn ? 'Da fare di nuovo: ' : 'Completa: ') + t.t, onclick: async e => {
    if (t.dn) { await S.save({ ...S.notes.get(t.id), dn: null }, true); return render(); }
    e.currentTarget.classList.add('on'); navigator.vibrate?.(8); await new Promise(k => setTimeout(k, calm.matches ? 0 : 320)); const o = await finish(t.id); render(); if (o) snack(o.r ? 'Fatto. Prossimo: ' + whenR(o.r) : 'Completato', 'Annulla', undo);
  } }, h('i'));
  const b = h('button', { class: 'tb' }, h('span', {}, t.fl ? svg('flag-fill') : '', ...(q ? hl(t.t, words()) : [t.t])), t.tx && h('small', { class: 'nt' }, oneLine(t.tx)), t.r && !t.dn ? h('small', { class: late ? 'late' : '' }, svg(t.rr ? 'event_repeat' : 'notifications-fill'), whenR(t.r) + (t.rr ? ', ' + REP[t.rr] : '')) : t.dn ? h('small', {}, 'Completato ' + dt(t.dn, { day: 'numeric', month: 'short' })) : null);
  b.addEventListener('click', () => taskSheet(t.id)); b.dataset.id = t.id;
  const e = h('div', { class: 'todo' + (t.dn ? ' fatto' : '') }, tick, b);
  press(b, () => sheet(h('h2', {}, t.t), h('div', { class: 'group', style: 'margin-top:14px' }, item('edit', 'Modifica', null, () => closeThen(() => taskSheet(t.id))), item(t.fl ? 'flag-fill' : 'flag', t.fl ? 'Non è più importante' : 'Segna come importante', null, () => closeThen(async () => { await S.save({ ...S.notes.get(t.id), fl: t.fl ? null : 1 }, true); render(); })), item('delete', 'Elimina', null, () => closeThen(() => dropTask(t.id)), 'danger')))); return e;
}
async function dropTask(id) { const t = S.notes.get(id); if (!t || t.del) return; const { dirty, base, ...v } = t; await S.destroy(t); render(); snack('Promemoria eliminato', 'Annulla', async () => { await S.save({ ...v, id: S.uid(), del: undefined }, true); render(); }); }
const dayName = at => { const d = new Date(at), a = new Date(); a.setHours(0, 0, 0, 0); const k = Math.round((new Date(d).setHours(0, 0, 0, 0) - a) / DAY); return k === 0 ? 'Oggi' : k === 1 ? 'Domani' : d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== a.getFullYear() ? { year: 'numeric' } : {}) }).replace(/^./, c => c.toUpperCase()); };
function drawTasks(q) {
  const now = Date.now(), out = [], mid = new Date(); mid.setHours(24, 0, 0, 0); const sec = (t, l) => l.length && out.push(h('h3', {}, t), h('div', { class: 'group' }, l)), T = tasks(), ws = words(), ok = x => { const t = flat(x); return ws.every(w => t.includes(w)); };
  const rows = l => l.map(x => x.task ? taskRow(x.n, q) : todo(x)), a = agenda(), k = a.late.length + a.today.length, nm = RV.find(v => v[0] === where)[2];
  $('title').textContent = q ? 'Risultati' : desk() ? nm : 'Promemoria'; $('count').textContent = k ? k === 1 ? '1 per oggi' : k + ' per oggi' : '';
  const byDay = l => { const m = new Map(); for (const x of l) { const d = x.at < now ? 'Scaduti' : dayName(x.at); m.has(d) || m.set(d, []); m.get(d).push(x); } for (const [d, x] of m) sec(d, rows(x)); };
  const free = () => T.filter(t => !t.dn && !t.r).sort((x, y) => !!y.fl - !!x.fl || (y.cr || 0) - (x.cr || 0)).map(t => taskRow(t, q));
  if (q) { const L = T.filter(t => ok(t.t + '\n' + (t.tx || ''))); sec('Da fare', L.filter(t => !t.dn).sort((x, y) => (x.r || 9e15) - (y.r || 9e15)).map(t => taskRow(t, q))); sec('Dalle note', rows(a.all.filter(x => !x.task && ok(x.x)))); sec('Completati', L.filter(t => t.dn).slice(0, 50).map(t => taskRow(t, q))); if (!out.length) out.push(h('div', { class: 'none' }, h('h2', {}, 'Nessun risultato'))); }
  else if (where === 'oggi') { sec('Scaduti', rows(a.late)); sec('Oggi', rows(a.today)); openLists(a, out); }
  else if (where === 'r-prog') byDay(a.all);
  else if (where === 'r-tutti') { sec('Senza data', free()); byDay(a.all); }
  else { const D = T.filter(t => t.dn).sort((x, y) => y.dn - x.dn); if (D.length) out.push(h('button', { class: 'btn err', onclick: () => confirmSheet('Eliminare i completati?', 'Spariranno da tutti i dispositivi.', 'Elimina', async () => { for (const t of D) await S.destroy(t); render(); }) }, svg('delete-fill'), 'Elimina completati')); if (D.length) out.push(h('div', { class: 'group', style: 'margin-top:14px' }, D.slice(0, 200).map(t => taskRow(t)))); }
  if (!out.length) { const o = $('list').querySelector('.art'); out.push(h('div', { class: 'none' }, o?.classList.contains('a-note') ? o : art('note'), h('h2', {}, where === 'r-fatti' ? 'Ancora nessun completato' : where === 'oggi' ? 'Niente per oggi' : 'Nessun promemoria'), where === 'r-fatti' ? 'Qui finiscono i promemoria spuntati.' : desk() ? 'Premi il pulsante in alto per aggiungerne uno.' : 'Tocca + per aggiungerne uno.')); }
  $('list').replaceChildren(...out);
}
// Capisce frasi come "domani alle 18", "tra 20 minuti", "ogni lunedì alle 9", "il 12 marzo"
const WD = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'], MO = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
function when(s, now = Date.now()) {
  let x = ' ' + s + ' ', d = null, hh = null, mm = 0, rep = '', hit = false; const B = '(?<![\\p{L}\\d])', E = '(?![\\p{L}\\d])', at0 = new Date(now);
  const eat = (re, f) => { const m = new RegExp(B + '(?:' + re + ')' + E, 'iu').exec(x); if (!m || f(m) === false) return false; x = x.slice(0, m.index) + ' ' + x.slice(m.index + m[0].length); return hit = true; };
  const day = k => { d = new Date(now); d.setDate(d.getDate() + k); }, wd = n => { const k = WD.findIndex(w => w.normalize('NFD').replace(/\p{M}/gu, '') === n.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/['’]$/, '')); if (k < 0) return false; day((k - at0.getDay() + 7) % 7); d.wd = true; };
  let rel = 0; eat('tra mezz[’\']?\\s?ora', () => { rel = 18e5; }) || eat('tra (\\d{1,3}|un|una|due|tre)[’\']?\\s?(minut[oi]|or[ae]|giorn[oi]|settiman[ae])', m => { const n = { un: 1, una: 1, due: 2, tre: 3 }[m[1].toLowerCase()] || +m[1], u = m[2][0].toLowerCase(); if (u === 'm') rel = n * 6e4; else if (u === 'o') rel = n * 36e5; else day(n * (u === 's' ? 7 : 1)); });
  const W = 'domenica|luned[iì][’\']?|marted[iì][’\']?|mercoled[iì][’\']?|gioved[iì][’\']?|venerd[iì][’\']?|sabato';
  eat('ogni (giorno|settimana|mese|anno)', m => { rep = { g: 'd', s: 'w', m: 'm', a: 'y' }[m[1][0].toLowerCase()]; }) || eat('ogni (' + W + ')', m => { rep = 'w'; return wd(m[1]); });
  eat('(?:alle|all[’\']|ore|per le)\\s?(\\d{1,2})(?:[:.](\\d{2}))?(?:\\s?(?:di|del)\\s(sera|pomeriggio|mattina))?', m => { if (+m[1] > 23 || +(m[2] || 0) > 59) return false; hh = +m[1]; mm = +(m[2] || 0); if (m[3] && m[3] !== 'mattina' && hh < 12) hh += 12; }) || eat('a mezzogiorno', () => { hh = 12; }) || eat('a mezzanotte', () => { hh = 0; d = d || null; });
  const part = p => { if (hh === null) hh = { m: 9, p: 15, s: 20 }[p[0].toLowerCase()]; else if (p[0].toLowerCase() === 's' && hh < 12 && hh > 3) hh += 12; };
  if (!d) eat('stasera|questa sera', () => { day(0); part('s'); }) || eat('stamattina', () => { day(0); part('m'); }) || eat('dopodomani(?: (mattina|pomeriggio|sera))?', m => { day(2); if (m[1]) part(m[1]); }) || eat('domani(?: (mattina|pomeriggio|sera))?', m => { day(1); if (m[1]) part(m[1]); }) || eat('oggi(?: (pomeriggio))?', m => { day(0); if (m[1]) part('p'); })
    || eat('(?:il |l[’\'])?(\\d{1,2})[°º]?\\s(' + MO.join('|') + ')(?:\\s(\\d{4}))?', m => { const y = +m[3] || at0.getFullYear(), k = new Date(y, MO.indexOf(m[2].toLowerCase()), +m[1]); if (k.getDate() !== +m[1]) return false; if (!m[3] && +k < new Date(now).setHours(0, 0, 0, 0)) k.setFullYear(y + 1); d = k; })
    || eat('(?:il )?(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?', m => { const y = m[3] ? +m[3] + (m[3].length === 2 ? 2000 : 0) : at0.getFullYear(), k = new Date(y, +m[2] - 1, +m[1]); if (+m[2] > 12 || k.getDate() !== +m[1]) return false; if (!m[3] && +k < new Date(now).setHours(0, 0, 0, 0)) k.setFullYear(y + 1); d = k; })
    || eat('(' + W + ')(?: (?:prossimo|prossima))?(?: (mattina|pomeriggio|sera))?', m => { if (wd(m[1]) === false) return false; if (m[2]) part(m[2]); });
  if (!hit) return null; let at;
  if (rel) at = Math.ceil((now + rel) / 6e4) * 6e4;
  else { const noDay = !d; if (noDay) day(0); const week = d.wd; d.setHours(hh ?? 9, mm, 0, 0); at = +d; if (at <= now) { if (hh === null && !noDay && !week && d.toDateString() === at0.toDateString()) at = Math.ceil((now + 6e4) / 36e5) * 36e5; else if (noDay || week || rep) { d.setDate(d.getDate() + (week ? 7 : 1)); at = +d; } } }
  return { at, rep, t: x.replace(/\s+/g, ' ').trim().replace(/[\s,;:–-]+$/, '').replace(/\s(?:di|a|per|il)$/i, '') };
}
function taskSheet(id) {
  const t0 = id ? S.notes.get(id) : null; if (id && (!t0 || t0.del)) return snack('Il promemoria non c’è più');
  let r = t0?.r || 0, rr = t0?.rr || '', fl = !!t0?.fl, hint = null, no = '', touched = !!r, timer;
  const T = h('input', { class: 'field', id: 'tname', placeholder: 'Cosa devi ricordare?', 'aria-label': 'Promemoria', maxlength: 200, autocomplete: 'off', value: t0?.t || '' }), N = h('textarea', { class: 'field', rows: 2, placeholder: 'Note', 'aria-label': 'Note', maxlength: 2000 }, t0?.tx || ''), I = h('input', { class: 'field', type: 'datetime-local', id: 'twhen', 'aria-label': 'Data e ora', value: r ? loc(r) : '' });
  const box = h('div', { class: 'thint' }), chips = h('div', { class: 'tchips' }), rep = h('div'), flag = h('button', { class: 'tflag', type: 'button' });
  const get = () => ({ t: T.value.trim() || t0?.t, tx: N.value.trim(), r: r || null, rr: r && rr ? rr : null, rb: r ? r === t0?.r && rr === (t0?.rr || '') ? t0.rb || r : r : null, fl: fl ? 1 : null });
  const live = () => { if (!t0) return; clearTimeout(timer); timer = setTimeout(push, 400); }, push = () => { clearTimeout(timer); timer = 0; const c = S.notes.get(id), o = get(); if (!c || c.del || !o.t || Object.keys(o).every(k => (o[k] || '') === (c[k] || ''))) return; if (o.r !== (c.r || null) && o.r > Date.now()) askN(); S.save({ ...c, ...o }, true).then(render); };
  const draw = () => {
    chips.replaceChildren(h('button', { type: 'button', 'aria-pressed': String(!r && !hint), onclick: () => { r = 0; if (hint) { no = T.value; hint = null; } rr = ''; touched = true; I.value = ''; draw(); live(); } }, 'Nessuna data'), ...quick().map(([l, x]) => h('button', { type: 'button', 'aria-pressed': String(Math.abs(r - x) < 6e4), onclick: () => { r = x; touched = true; I.value = loc(x); draw(); live(); } }, l)));
    rep.replaceChildren(...(r ? [h('h3', {}, 'Ripeti'), seg([['', 'Mai'], ['d', 'Giorno'], ['w', 'Sett.'], ['m', 'Mese'], ['y', 'Anno']], rr, v => { rr = v; draw(); live(); })] : []));
    flag.replaceChildren(svg(fl ? 'flag-fill' : 'flag')); flag.setAttribute('aria-label', 'Importante'); flag.title = 'Importante'; flag.setAttribute('aria-pressed', String(fl));
    box.hidden = !hint; if (hint) box.replaceChildren(svg('notifications-fill'), h('span', {}, whenR(hint.at) + (hint.rep ? ', ' + REP[hint.rep] : '')), btn('close', 'Non usare questa data', () => { no = T.value; hint = null; draw(); }));
  };
  flag.onclick = () => { fl = !fl; draw(); live(); }; I.onchange = () => { const x = +new Date(I.value); r = x || 0; touched = true; draw(); live(); }; N.oninput = live;
  T.oninput = () => { if (!t0) { hint = touched || T.value === no ? null : when(T.value); draw(); } live(); };
  const save = async () => {
    if (t0) { push(); return back(); } const o = get(); if (hint) { Object.assign(o, { t: hint.t || o.t, r: hint.at, rb: hint.at, rr: hint.rep || null }); }
    if (!o.t) return T.focus(); if (o.r && !(o.r > Date.now())) return snack('Scegli un momento futuro'); if (o.r) askN(); closeThen(async () => { const v = blank('t', o); await S.save(v, true); if (where === 'r-fatti' || (!o.r && where !== 'r-tutti')) go('r-tutti'); else if (where === 'oggi' && new Date(o.r).toDateString() !== new Date().toDateString()) go('r-prog'); else render(); snack(o.r ? 'Ti avviso ' + whenR(o.r).replace(/^./, c => c.toLowerCase()) : 'Promemoria aggiunto'); });
  };
  draw(); $('snack').hidden = true; sheet(h('div', { class: 'shead' }, h('h2', {}, t0 ? 'Promemoria' : 'Nuovo promemoria'), flag, btn('close', 'Chiudi', () => { if (t0) push(); back(); })), h('form', { onsubmit: e => { e.preventDefault(); save(); } }, T, box, N, h('h3', {}, 'Quando'), chips, I, rep,
    !APK && !PREVIEW && h('p', { class: 'tip' }, 'Sul computer l’avviso arriva mentre Note è aperta. Sul telefono arriva sempre.'),
    h('div', { class: 'acts end' }, t0 && h('button', { class: 'btn text', type: 'button', onclick: () => closeThen(() => dropTask(id)) }, 'Elimina'), h('button', { class: 'btn fill' }, t0 ? 'Fine' : 'Aggiungi'))));
  if (!t0) setTimeout(() => T.focus(), 60);
}
const create = () => isR(where) ? taskSheet() : newNote();
// Dock: due sezioni, ognuna ricorda dove eri
$('dockN').onclick = () => isR(where) ? go(lastW.n) : go('all'); $('dockR').onclick = () => isR(where) ? go('oggi') : go(lastW.r);
function drawDock() { const r = isR(where), a = agenda(), k = a.late.length + a.today.length; $('dockN').setAttribute('aria-current', String(!r)); $('dockR').setAttribute('aria-current', String(r)); $('dockB').textContent = k > 99 ? '99' : k || ''; $('dockB').hidden = !k; $('dock').hidden = !!sel; document.body.classList.toggle('tabr', r); $('q').placeholder = r ? 'Cerca nei promemoria' : 'Cerca'; const f = $('fab'), n = r ? 'add' : 'edit_square'; if (f.dataset.n !== n) { f.dataset.n = n; f.replaceChildren(svg(n)); f.setAttribute('aria-label', r ? 'Nuovo promemoria' : 'Nuova nota'); } }
// Notifiche del browser, mentre l'app è aperta
async function webAlarms() {
  if (APK || PREVIEW || !('Notification' in window) || Notification.permission !== 'granted') return; const now = Date.now(), last = Math.max(read('avvisi', now), now - 432e5); keep('avvisi', now);
  const g = await navigator.serviceWorker?.getRegistration(); for (const x of alarms(last)) if (x.at <= now) { const o = { body: x.s || 'Promemoria', tag: x.k + '/' + x.at, icon: 'icon-192.png', data: { id: x.id } }; try { g ? await g.showNotification(x.t, o) : new Notification(x.t, o); } catch (e) { console.warn(e); } } else break;
}
if (!read('avvisi', 0)) keep('avvisi', Date.now()); setTimeout(webAlarms, 3000); setInterval(() => { if (ready0) webAlarms(); }, 20000);
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.apri) nativeIntent({ type: 'open', id: String(e.data.apri) }); });

/* ---------- Oggi ---------- */
function agenda() {
  const now = Date.now(), d = new Date(); d.setHours(24, 0, 0, 0); const end = +d, out = { late: [], today: [], all: [], open: [] };
  for (const n of within('all')) {
    const at = effR(n) || (n.r && !n.rr && n.r > now - 7 * DAY ? n.r : 0), put = x => { out.all.push(x); (x.at < now ? out.late : x.at < end ? out.today : []).push(x); };
    if (at) put({ n, at, x: n.t || 'Nuova nota', bell: true });
    const o = info(n).open; o.filter(x => x.at).forEach(x => put({ n, ...x }));
    const rest = o.filter(x => !x.at); if (rest.length) out.open.push({ n, rest });
  }
  for (const t of tasks()) if (!t.dn && t.r) { const x = { n: t, at: t.r, x: t.t, task: true }; out.all.push(x); (x.at < now ? out.late : x.at < end ? out.today : []).push(x); }
  for (const k of ['late', 'today', 'all']) out[k].sort((a, b) => a.at - b.at); out.open.sort((a, b) => mod(b.n) - mod(a.n)); return out;
}
function todo(o) {
  const tick = async e => {
    const el = e.currentTarget, id = o.n.id, old = S.notes.get(id); el.classList.add('on'); navigator.vibrate?.(8); await new Promise(k => setTimeout(k, calm.matches ? 0 : 320));
    const ok = o.bell ? (await put1(id, { r: null }), true) : await editHtml(id, t => { const li = t.querySelectorAll('ul.check>li')[o.i]; if (!li || ownText(li) !== o.x) return false; done(li); });
    render(); if (!ok) return snack('La nota è cambiata: riprova');
    snack(o.bell ? 'Promemoria completato' : 'Voce completata', 'Annulla', async () => { const v = S.notes.get(id); if (!v || v.del) return; o.bell ? await put1(id, { r: old.r }) : await editHtml(id, t => { const li = [...t.querySelectorAll('ul.check>li[data-d]')].find(x => ownText(x) === o.x); if (!li) return false; li.removeAttribute('data-d'); const f = [...li.parentElement.children].find(x => x.hasAttribute('data-d')); if (f && li.compareDocumentPosition(f) & 2) f.before(li); }); render(); });
  };
  const b = h('button', { class: 'tb' }, h('span', {}, o.x || 'Voce senza testo'), o.at ? h('small', { class: o.at < Date.now() ? 'late' : '' }, svg(o.bell ? o.n.rr ? 'event_repeat' : 'notifications-fill' : 'alarm'), whenR(o.at) + (o.bell ? '' : ' · ' + (o.n.t || 'Nuova nota'))) : null);
  b.dataset.id = o.n.id; b.addEventListener('click', () => openFrom(o.n.id, b));
  return h('div', { class: 'todo' }, o.bell && o.n.rr ? h('i', { class: 'tk no' }, svg('notifications-fill')) : h('button', { class: 'tk' + (o.bell ? ' r' : ''), 'aria-label': 'Completa: ' + o.x, onclick: tick }, h('i')), b);
}
const put1 = async (id, o) => { if (cur?.id === id) { await commit(); Object.assign(cur, o); } const n = S.notes.get(id); if (n && !n.del) await S.save({ ...n, ...o }, true); };
function openLists(a, out) {
  if (a.open.length) out.push(h('h3', {}, 'Da spuntare')); let c = 0;
  for (const { n, rest } of a.open.slice(0, 20)) { const all = opened.has(n.id), L = all ? rest : rest.slice(0, 5), b = h('button', { class: 'tnote' }, n.t || 'Nuova nota'); b.addEventListener('click', () => openFrom(n.id, b));
    out.push(h('div', { class: 'group', style: c++ ? 'margin-top:12px' : null }, b, L.map(x => todo({ n, ...x, at: 0 })), rest.length > L.length && h('button', { class: 'item more', onclick: () => { opened.add(n.id); render(); } }, `Mostra altre ${rest.length - L.length}`))); }
}
const opened = new Set(); setInterval(() => { if (!document.hidden) { if (isR(where) && !sel && !sheetOpen) render(); else drawDock(); if (cur) dues(); } }, 60000);

/* ---------- Indice e collegamenti inversi ---------- */
const heads = () => [...ed.children].filter((e, i) => i && /^H[1-3]$/.test(e.nodeName) && e.textContent.trim());
function tocSheet() {
  const L = heads(), lo = Math.min(...L.map(e => +e.nodeName[1]));
  sheet(h('h2', {}, 'Indice'), h('div', { class: 'group toc', style: 'margin-top:14px' }, L.map(e => h('button', { class: 'item', style: `padding-left:${18 + (+e.nodeName[1] - lo) * 20}px`, onclick: () => closeThen(() => { if (!e.isConnected) return;
    if (e.classList.contains('hid')) { let lv = +e.nodeName[1]; for (let p = e.previousElementSibling; p; p = p.previousElementSibling) if (/^H[1-3]$/.test(p.nodeName) && +p.nodeName[1] < lv) { p.removeAttribute('data-c'); lv = +p.nodeName[1]; } fold(); touch(); }
    ed.blur(); $('pane').scrollTo({ top: $('pane').scrollTop + e.getBoundingClientRect().top - $('pane').getBoundingClientRect().top - 12, behavior: calm.matches ? 'auto' : 'smooth' }); }) }, h('span', {}, e.textContent.trim())))));
}
function backlinks() {
  const id = cur?.id, L = !cur || cur.shut || cur.isNew ? [] : live().filter(n => n.id !== id && n.s !== 'x' && !shutLk(n) && n.h?.includes(`href="#n-${id}"`)); $('cited').hidden = !L.length;
  $('cited').replaceChildren(...(L.length ? [h('h3', {}, L.length === 1 ? 'Citata in 1 nota' : `Citata in ${L.length} note`), ...L.map(n => h('button', { onclick: () => edit(n.id) }, svg('link'), h('span', {}, n.t || 'Nuova nota')))] : []));
}

/* ---------- Registrazioni ---------- */
const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)), p = x => String(x).padStart(2, '0'); return (s >= 3600 ? Math.floor(s / 3600) + ':' + p(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + p(s % 60); };
const audio = id => { const r = S.notes.get(id); return r?.k === 'a' && !r.del ? r : null; };
function recArt(id) { // la scheda nella nota è un'immagine: si sposta e si cancella come le altre
  const r = audio(id), c = getComputedStyle(document.body), v = k => c.getPropertyValue(k).trim() || '#888', e = s => clear(String(s)), bars = Array.from({ length: 22 }, (_, i) => { const k = 5 + (((i * 7 + 3) * 13) % 17); return `<rect x="${192 + i * 5}" y="${34 - k / 2}" width="2.6" height="${k}" rx="1.3"/>`; }).join('');
  return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="68" viewBox="0 0 320 68"><rect width="320" height="68" rx="20" fill="${v('--surface-container-high')}"/><circle cx="34" cy="34" r="20" fill="${v('--primary')}"/><path d="M29 25.5v17l14-8.5z" fill="${v('--on-primary')}"/><g font-family="Roboto,system-ui,sans-serif" fill="${v('--on-surface')}"><text x="66" y="31" font-size="15" font-weight="600">${e(r ? r.name.length > 15 ? r.name.slice(0, 14) + '…' : r.name : 'Non disponibile')}</text><text x="66" y="50" font-size="13" opacity=".7">${r ? mmss(r.dur) : ''}</text></g><g fill="${v('--primary')}" opacity=".55">${bars}</g></svg>`);
}
new MutationObserver(() => R && placeRec()).observe(document.body, { attributeFilter: ['class'] });
let R = null, recT = 0; // registrazione in corso: {id, ms(), paused, pause(), stop()}
function placeRec() { const b = $('recbar'), E = document.body.classList.contains('open'), t = E ? $('find') : $('head'); if (b.nextElementSibling !== t) t.before(b); }
function recUi() { clearInterval(recT); $('recbar').hidden = !R; document.body.classList.toggle('recording', !!R); if (!R) return; placeRec();
  const d = () => { if (!R) return; $('rectime').textContent = mmss(R.ms()); $('recbar').classList.toggle('pz', R.paused); $('recpause').replaceChildren(svg(R.paused ? 'mic' : 'pause-fill')); $('recpause').setAttribute('aria-label', R.paused ? 'Riprendi' : 'Pausa'); }; d(); recT = setInterval(d, 500); }
$('recpause').onclick = () => R?.pause(); $('recstop').onclick = () => R?.stop();
const recMsg = k => snack({ denied: 'Consenti il microfono per registrare', busy: 'Il microfono è già in uso', none: 'Questo browser non può registrare' }[k] || 'Registrazione non riuscita');
async function record() {
  if (!cur || cur.shut) return; if (cur.lock) return snack('Nelle note bloccate non si possono aggiungere registrazioni'); if (R) return snack('Una registrazione è già in corso');
  const id = cur.id; if (APK?.recStart) return APK.recStart(id);
  if (PREVIEW) return snack('Nell’anteprima il microfono non è disponibile: funziona nell’app');
  if (!navigator.mediaDevices || !self.MediaRecorder) return recMsg('none');
  let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, noiseSuppression: true, echoCancellation: false } }); } catch (e) { return recMsg(e.name === 'NotAllowedError' ? 'denied' : e.name === 'NotReadableError' ? 'busy' : 'err'); }
  const type = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t)), m = new MediaRecorder(st, { mimeType: type, audioBitsPerSecond: 48000 }), L = []; let acc = 0, t0 = Date.now();
  const me = R = { id, paused: false, ms: () => acc + (me.paused ? 0 : Date.now() - t0), pause() { if (me.paused) { m.resume(); t0 = Date.now(); me.paused = false; } else { acc = me.ms(); m.pause(); me.paused = true; } recUi(); }, stop() { if (m.state === 'inactive') return; acc = me.ms(); me.paused = true; m.stop(); } };
  m.ondataavailable = e => e.data.size && L.push(e.data);
  m.onstop = async () => { st.getTracks().forEach(t => t.stop()); R = null; recUi(); const b = new Blob(L, { type: m.mimeType.split(';')[0] }); b.size ? await saveRec(id, b, acc) : recMsg(); };
  st.getTracks()[0].onended = () => me.stop(); m.start(1000); recUi();
}
addEventListener('beforeunload', e => { if (R && !APK) e.preventDefault(); });
async function saveRec(id, b, ms) {
  const r = { id: 'a-' + S.uid(), k: 'a', name: dt(Date.now() - ms, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), dur: Math.round(ms), size: b.size, type: b.type, on: prefs.audio !== 'loc', up: 0, cr: Date.now() };
  try { await S.blobPut(r.id, b); } catch (e) { console.error(e); snack('Registrazione non salvata: spazio esaurito?'); return false; }
  await S.save(r, true); const im = `<img data-id="${r.id}">`, n = S.notes.get(id);
  if (cur?.id === id && !cur.shut && !cur.lock && cur.s !== 'x') {
    const d = h('div'); d.innerHTML = im; let p = rng && ed.contains(rng.startContainer) ? rng.startContainer : null; while (p && p !== ed && p.parentElement !== ed) p = p.parentElement;
    p && p !== ed ? p.after(d) : ed.append(d); if (!d.nextElementSibling) d.after(h('div', {}, h('br'))); hydrate(ed); fold(); tplRow(); touch(true);
  } else if (n && !n.del && !n.lock && n.s !== 'x') { await S.save({ ...n, h: n.h + `<div>${im}</div><div><br></div>`, m: Date.now() }, true); render(); }
  else { const x = `<h1>Registrazione del ${clear(dt(Date.now(), { day: 'numeric', month: 'long' }))}</h1><div>${im}</div><div><br></div>`; await S.save({ id: S.uid(), h: x, t: title(x), f: '', cr: Date.now(), m: Date.now(), p: false, s: '' }, true); render(); }
  snack('Registrazione salvata, ' + mmss(ms)); return true;
}
// Sul telefono registra un servizio Android, che continua a schermo spento
function recSync() { const [id, ms, pz] = (APK?.recInfo?.() || '').split('|'); if (!id) { if (R) { R = null; recUi(); } return; } const t = Date.now(); R = { id, paused: pz === '1', ms: () => +ms + (pz === '1' ? 0 : Date.now() - t), pause: () => APK.recPause(), stop: () => APK.recStop() }; recUi(); }
self.recState = k => { if (k) recMsg(k); recSync(); };
let taking = false;
self.recReady = async () => { recSync(); const [id, ms] = (APK?.recDone?.() || '').split('|'); if (!id || taking) return; taking = true; try { const q = await fetch('/_rec?' + Date.now()), b = await q.blob(); if (q.ok && b.size) { if (await saveRec(id, new Blob([b], { type: 'audio/mp4' }), +ms)) APK.recDrop(); } else { APK.recDrop(); recMsg(); } } catch (e) { console.error(e); recMsg(); } taking = false; };

const A = new Audio(); let P = null, rate = 1; A.preload = 'auto';
function playUi() { if (!P) return; $('pplay').replaceChildren(svg(A.paused ? 'play_arrow-fill' : 'pause-fill')); $('pplay').setAttribute('aria-label', A.paused ? 'Riproduci' : 'Pausa'); $('pname').textContent = P.name; $('ptime').textContent = mmss(A.currentTime * 1e3) + ' / ' + mmss(P.dur); if (document.activeElement !== $('pseek') || !P.drag) { $('pseek').max = P.dur / 1000; $('pseek').value = A.currentTime; } $('pseek').style.setProperty('--v', P.dur ? Math.min(100, A.currentTime * 1e5 / P.dur) + '%' : '0%'); $('prate').textContent = String(rate).replace('.', ',') + '×'; }
function stopPlay() { if (!P) return; A.pause(); if (A.src) URL.revokeObjectURL(A.src); A.removeAttribute('src'); P = null; $('player').hidden = true; }
async function play(id) {
  const r = audio(id); if (!r) return snack('La registrazione non esiste più'); if (P?.id === id) return A.paused ? A.play() : A.pause();
  stopPlay(); let b; const wait = setTimeout(() => snack('Scarico la registrazione da Drive…'), 400);
  try { b = await S.audio(r); } catch (e) { clearTimeout(wait); return snack({ altrove: r.on ? 'Non è ancora arrivata su Drive: apri l’app sul dispositivo che l’ha registrata' : 'È salvata solo sul dispositivo che l’ha registrata', missing: 'La registrazione non è completa su Drive: riprova tra poco' }[e.code] || errText(e)); } clearTimeout(wait);
  if (!cur?.h?.includes(id) && !ed.querySelector(`img[data-id="${id}"]`)) return;
  P = { ...r }; A.src = URL.createObjectURL(b); A.playbackRate = rate; $('player').hidden = false; playUi();
  try { if (!isFinite(A.duration)) await new Promise(k => { A.onloadedmetadata = k; A.onerror = k; }); if (A.duration === Infinity) { await new Promise(k => { A.ondurationchange = k; A.currentTime = 1e7; setTimeout(k, 1500); }); A.currentTime = 0; } A.playbackRate = rate; await A.play(); } catch (e) { if (e.name !== 'AbortError') { console.warn(e); snack('Questo dispositivo non riesce a riprodurre l’audio'); } }
}
for (const e of ['play', 'pause', 'timeupdate', 'ended', 'seeked']) A.addEventListener(e, playUi);
$('pplay').onclick = () => A.paused ? A.play() : A.pause(); $('pback').onclick = () => { A.currentTime = Math.max(0, A.currentTime - 10); };
$('prate').onclick = () => { rate = { 1: 1.25, 1.25: 1.5, 1.5: 2, 2: .75, .75: 1 }[rate]; A.playbackRate = rate; playUi(); }; $('pseek').oninput = e => { A.currentTime = +e.target.value; playUi(); };
$('pmore').onclick = () => P && audioSheet(P.id); $('pclose').onclick = stopPlay;
async function audioSheet(id) {
  const r = audio(id); if (!r) return; const here = await S.blobGet(id), i = h('input', { class: 'field', value: r.name, maxlength: 60, 'aria-label': 'Nome della registrazione' });
  i.addEventListener('change', async () => { const v = i.value.trim() || r.name; await S.save({ ...S.notes.get(id), name: v }, true); if (P?.id === id) P.name = v; hydrate(ed); playUi(); });
  sheet(h('div', { class: 'shead' }, h('h2', {}, 'Registrazione'), btn('close', 'Chiudi', back)), i, h('p', {}, `${mmss(r.dur)}, ${Math.max(.1, r.size / 1048576).toFixed(1).replace('.', ',')} MB. ` + (r.on ? r.up ? 'Salvata anche su Google Drive.' : 'In attesa di essere caricata su Drive.' : 'Solo su questo dispositivo.')),
    h('div', { class: 'group', style: 'margin-top:14px' },
      here && item(r.on ? 'cloud_off' : 'upload', r.on ? 'Tieni solo su questo dispositivo' : 'Salva anche su Drive', r.on ? 'La toglie da Drive e dagli altri dispositivi' : 'Così la ascolti ovunque', () => closeThen(async () => { await S.save({ ...S.notes.get(id), on: !r.on, up: 0 }, true); snack(r.on ? 'Resta solo su questo dispositivo' : 'Verrà caricata su Drive'); })),
      here && (!APK || APK.fileSave) && item('download', 'Esporta il file audio', null, () => closeThen(() => saveAudio(r, here))),
      cur?.s !== 'x' && item('delete', 'Elimina la registrazione', null, () => confirmSheet('Eliminare la registrazione?', 'Sparirà per sempre da questa nota e da tutti i dispositivi.', 'Elimina', async () => { stopPlay(); ed.querySelectorAll(`img[data-id="${id}"]`).forEach(x => x.remove()); touch(true); await dropAudio(id); }), 'danger')));
}
const dropAudio = async id => { await S.blobDel(id).catch(console.error); const r = S.notes.get(id); if (r && !r.del) await S.destroy(r); };
async function saveAudio(r, b) {
  const name = r.name.replace(/[^\p{L}\d ._-]+/gu, '-') + (/mp4/.test(r.type) ? '.m4a' : '.webm');
  if (!APK) { const a = h('a', { href: URL.createObjectURL(b), download: name }); a.click(); return setTimeout(() => URL.revokeObjectURL(a.href), 9000); }
  await toCache(b); APK.fileSave(name, r.type);
}
// Registrazioni tolte da tutte le note: dopo 30 giorni si cancellano anche i file
setTimeout(async () => { if (!['ok', 'off'].includes(S.status.state)) return; const t = [...S.notes.values()].filter(n => !n.k || n.k === 'v').map(n => n.k ? JSON.stringify(n.list || '') : n.h || '').join(); for (const r of all()) if (r.k === 'a' && Date.now() - r.u > 30 * DAY && !t.includes(r.id)) await dropAudio(r.id); }, 9e4);

/* ---------- Importa da altre app ---------- */
const importSheet = () => sheet(h('div', { class: 'shead' }, btn('arrow_back', 'Torna alle impostazioni', settings), h('h2', {}, 'Importa da altre app')),
  h('h3', {}, 'Google Keep'), h('ol', { class: 'steps' }, h('li', {}, 'Apri ', h('b', {}, 'takeout.google.com'), ', deseleziona tutto e lascia solo Keep.'), h('li', {}, 'Crea l’esportazione e scarica il file .zip quando arriva l’email.'), h('li', {}, 'Torna qui e sceglilo, senza estrarlo.')),
  h('div', { class: 'acts' }, h('button', { class: 'btn text', onclick: () => APK ? APK.openUrl('https://takeout.google.com/') : window.open('https://takeout.google.com/', '_blank', 'noopener') }, 'Apri Takeout')),
  h('h3', {}, 'File di testo'), h('p', {}, 'Ogni file .txt o .md diventa una nota.'), h('div', { class: 'acts end' }, h('button', { class: 'btn fill', onclick: () => { const f = h('input', { type: 'file', multiple: true, accept: '.zip,.json,.txt,.md,.markdown' }); f.onchange = () => importFiles([...f.files]); f.click(); } }, 'Scegli i file')));
async function importFiles(fs) {
  if (!fs.length) return; let k = 0, old = 0, bad = 0, skip = 0, arch = ''; snack('Importazione in corso…');
  const add = async (n, files, get) => {
    if (S.notes.get(n.id) && !S.notes.get(n.id).del) { old++; return; } let h0 = n.h;
    for (const f of (files || []).slice(0, 20)) { try { const b = await get(f); if (!b) { skip++; continue; } const u = URL.createObjectURL(b), i = new Image(); i.src = u; await i.decode(); const r = blank('i', { d: await shrink(i) }); URL.revokeObjectURL(u); await S.save(r); h0 += `<div><img data-id="${r.id}"></div>`; } catch { skip++; } }
    let fo = ''; if (n.arch) { if (!arch) { const e = folders().find(x => !x.q && x.name === 'Archivio di Keep'); arch = e ? e.id : (await S.save(blank('f', { name: 'Archivio di Keep', pa: '' }))).id; } fo = arch; }
    const x = clean(h0); await S.save({ id: n.id, h: x, t: title(x), f: fo, cr: n.cr, m: n.m, p: !!n.p, s: '' }); k++;
  };
  for (const f of fs) try {
    if (/\.zip$/i.test(f.name) || /zip/.test(f.type)) {
      const Z = await I.zip(f), names = [...Z.keys()]; let isKeep = false;
      for (const a of names) if (/\.json$/i.test(a) && Z.get(a).size < 5e6) { let j; try { j = JSON.parse(await (await Z.get(a).blob()).text()); } catch { bad++; continue; } const n = I.keep(j), dir = a.replace(/[^/]*$/, ''); if (n || (j && 'isTrashed' in j)) isKeep = true; if (n) await add(n, n.files, async p => { const base = (dir + p).replace(/\.[^./]+$/, ''), e = Z.get(dir + p) || Z.get(names.find(x => x.replace(/\.[^./]+$/, '') === base && /\.(jpe?g|png|webp|gif)$/i.test(x))); return e && e.blob(); }); }
      if (!isKeep) for (const a of names) if (/\.(txt|md|markdown)$/i.test(a) && !/(^|\/)(__MACOSX|\.)/.test(a) && Z.get(a).size < 1e6) await add(I.plain(a, await (await Z.get(a).blob()).text()));
    } else if (/\.json$/i.test(f.name) || /json/.test(f.type)) { const j = JSON.parse(await f.text()); if (Array.isArray(j.notes) && j.v === 2) { back(); snack('Questo è un backup di Note: usa Importa da un file'); return; } const n = I.keep(j); n ? await add(n, n.files, async () => null) : bad++; }
    else if (/\.(txt|md|markdown)$/i.test(f.name) || /^text\//.test(f.type)) { if (f.size > 1e6) { bad++; continue; } await add(I.plain(f.name, await f.text(), f.lastModified || 0)); } else bad++;
  } catch (e) { console.warn(e); bad++; }
  render(); $('snack').hidden = true; const q = (n, a, b) => n === 1 ? '1 ' + a : n + ' ' + b;
  sheet(h('h2', {}, k ? q(k, 'nota importata', 'note importate') : 'Nessuna nota importata'), old > 0 && h('p', {}, q(old, 'era già presente', 'erano già presenti') + '.'), skip > 0 && h('p', {}, q(skip, 'immagine non recuperata', 'immagini non recuperate') + '.'), bad > 0 && h('p', {}, q(bad, 'file non riconosciuto', 'file non riconosciuti') + '.'), h('div', { class: 'acts end' }, h('button', { class: 'btn fill', onclick: back }, 'Chiudi')));
}

/* ---------- Azioni arrivate da Android ---------- */
const pinned = () => read('inbarra', []);
async function actions() { // "Fatto" premuto in una notifica mentre l'app era chiusa
  let L = []; try { L = JSON.parse(APK?.actions?.() || '[]'); } catch { }
  for (const x of L) {
    if (x.a === 'spunta') { const n = S.notes.get(x.id), at = (x.k || '').split('/')[1]; if (!n || n.del) continue; if (n.k === 't') { if (!n.dn && n.r === x.at) await finish(n.id); } else if (at) await editHtml(x.id, t => { const l = [...t.querySelectorAll(`ul.check>li[data-r="${CSS.escape(at)}"]:not([data-d])`)].filter(e => !x.t || ownText(e).slice(0, 120) === x.t); if (!l.length) return false; done(l[0]); }); else if (!n.rr && n.r === x.at) await put1(x.id, { r: null }); continue; }
    if (x.a === 'togli') { keep('inbarra', pinned().filter(i => i !== x.id)); continue; }
    const at = (x.k || '').split('/')[1], n = S.notes.get(x.id); if (!n || n.del) continue;
    if (n.k === 't') { if (!n.dn && (!n.rr || n.r <= Date.now())) await finish(n.id); continue; }
    if (at) await editHtml(x.id, t => { const l = [...t.querySelectorAll(`ul.check>li[data-r="${CSS.escape(at)}"]:not([data-d])`)]; if (!l.length) return false; l.forEach(done); });
    else if (n.r && !n.rr && n.r <= Date.now()) await put1(x.id, { r: null });
  }
  if (L.length) { native(); render(); }
}
self.nativeActions = actions; self.snackNative = t => snack(t);
self.lockDone = on => { natLast = ''; native(); snack(on ? 'L’app si apre solo con impronta o PIN' : 'Blocco dell’app disattivato'); if (sheetOpen && $('setline')) settings(); };


/* ---------- Versione per computer ---------- */
// Tre colonne con barra degli strumenti, menu al puntatore, trascinamento e tastiera. Telefono e tablet restano come sono.
const DK = matchMedia('(min-width:900px) and (hover:hover) and (pointer:fine)'), desk = () => DK.matches, grid = () => desk() && prefs.view === 'gallery';
let popAt = null, popLast = null, setTab = 'gen', dragging = null, anchor = null;
const shutF = new Set(read('chiuse', []));
const under = e => { const b = e.getBoundingClientRect(); return [b.left, b.bottom + 4, b.right]; };
// Apre un foglio come menu a tendina, accanto a ciò che si è premuto
const popup = (at, f) => { popAt = desk() ? at : null; try { f(); } finally { popAt = null; } };
function placePop() {
  const W = $('sheetwrap'), s = $('sheet'); W.classList.toggle('pop', !!popAt); s.style.left = s.style.top = ''; if (!popAt) return; popLast = popAt;
  const [x, y, r] = popAt, w = s.offsetWidth, t = s.offsetHeight; s.style.left = Math.max(8, Math.min(innerWidth - w - 8, r && x + w > innerWidth - 8 ? r - w : x)) + 'px'; s.style.top = Math.max(8, Math.min(innerHeight - t - 8, y)) + 'px';
}
function setDesk() {
  const B = document.body.classList, on = desk(); B.toggle('desk', on); B.toggle('dgal', grid()); B.toggle('noside', on && prefs.side === false);
  root.style.setProperty('--w1', (prefs.w1 || 236) + 'px'); root.style.setProperty('--w2', (prefs.w2 || 304) + 'px');
  if (on) { if (!$('sfoot').contains($('accBtn'))) $('sfoot').prepend($('accBtn')); } else if ($('sfoot').contains($('accBtn'))) $('searchbar').after($('accBtn'));
}
DK.addEventListener('change', () => { setDesk(); if (S.notes.size) render(); auto(); });
const count = w => within(w).length || '';
function drawSide() {
  document.body.classList.toggle('finding', finding || !!filt.size); if (!desk()) return;
  const fs = folders(), kids = pa => fs.filter(f => !f.q && (pa ? f.pa === pa : !f.pa || !S.notes.has(f.pa) || S.notes.get(f.pa).del));
  const line = (w, ic, t, n, d = 0, arrow) => {
    const f = S.notes.get(w), e = h('button', { class: 'sl' + (w === 'x' ? ' bin' : ''), 'aria-current': where === w ? 'page' : null, style: d ? `padding-left:${8 + d * 16}px` : null }, arrow || h('i', { class: 'ar' }), ic, h('span', {}, t), f?.lk ? svg(pws.length ? 'lock_open' : 'lock-fill') : null, h('em', {}, String(n || '')));
    e.addEventListener('click', () => go(w)); if (f) { press(e, () => folderMenu(f)); e.addEventListener('dblclick', () => f.lk && !pws.length ? openFolder() : f.q ? smartSheet(f) : folderSheet(f)); }
    if (w === 'x' || w === 'all' || (f && !f.q)) { // si lasciano qui le note trascinate
      e.addEventListener('dragover', v => { if (!dragging) return; v.preventDefault(); e.classList.add('over'); }); e.addEventListener('dragleave', () => e.classList.remove('over'));
      e.addEventListener('drop', v => { v.preventDefault(); e.classList.remove('over'); const ids = dragging; dragging = null; if (ids) dropOn(w, ids); });
    } return e;
  };
  const tree = (pa, d) => kids(pa).flatMap(f => { const k = kids(f.id), shut = shutF.has(f.id), ar = k.length ? h('i', { class: 'ar' + (shut ? '' : ' op'), onclick: v => { v.stopPropagation(); shut ? shutF.delete(f.id) : shutF.add(f.id); keep('chiuse', [...shutF]); drawSide(); } }, svg('keyboard_arrow_right')) : null; return [line(f.id, sign(f), f.name, count(f.id), d, ar), ...(k.length && !shut ? tree(f.id, d + 1) : [])]; });
  const head = (t, f, l) => h('div', { class: 'sh' }, h('span', {}, t), f && btn('add', l, f)), a = agenda(), smart = fs.filter(f => f.q), tags = allTags(), b = $('stree'), y = b.scrollTop;
  b.replaceChildren(line('all', svg('notes'), 'Tutte le note', count('all')), line('x', svg('delete'), 'Cestino', count('x')),
    head('Promemoria', () => taskSheet(), 'Nuovo promemoria'), ...RV.map(([w, i, t]) => line(w, svg(i), t, w === 'oggi' ? a.late.length + a.today.length : w === 'r-prog' ? a.all.length : w === 'r-tutti' ? a.all.length + tasks().filter(t => !t.dn && !t.r).length : 0)),
    head('Cartelle', () => folderSheet(), 'Nuova cartella'), ...tree('', 0), ...(kids('').length ? [] : [h('p', {}, 'Nessuna cartella')]),
    head('Cartelle smart', () => smartSheet(), 'Nuova cartella smart'), ...smart.map(f => line(f.id, sign(f), f.name, count(f.id))),
    ...(tags.length ? [head('Tag'), h('div', { class: 'stags' }, tags.map(t => h('button', { 'aria-pressed': String(where === t), onclick: () => go(where === t ? 'all' : t) }, t)))] : [])); b.scrollTop = y;
  const st = S.status, u = st.user; $('swho').replaceChildren(h('b', {}, u ? u.name || u.email : 'Nessun account'), h('small', { class: st.error ? 'late' : '' }, u ? st.error ? 'Ricollega Google Drive' : STATE[st.state][1] : 'Accedi con Google'));
}
async function dropOn(w, ids) {
  const old = ids.map(i => S.notes.get(i)).filter(n => n && !n.del); if (!old.length || old.every(n => w === 'x' ? n.s === 'x' : n.s !== 'x' && homeOf(n) === (w === 'all' ? '' : w))) return;
  if (cur && ids.includes(cur.id)) { await commit(); if (w === 'x' || cur.s === 'x') leave(); }
  for (const n of old) { const v = S.notes.get(n.id); await S.save({ ...v, ...(w === 'x' ? { s: 'x', dx: Date.now(), p: false } : { s: '', f: w === 'all' ? '' : w }) }, true); }
  if (cur && ids.includes(cur.id)) Object.assign(cur, { f: S.notes.get(cur.id).f });
  if (sel) back(); render(); auto(); if (w !== 'x' && w !== 'all') guardMove(w);
  snack((old.length === 1 ? 'Nota ' : old.length + ' note ') + (w === 'x' ? old.length === 1 ? 'eliminata' : 'eliminate' : (old.length === 1 ? 'spostata' : 'spostate') + ' in ' + (w === 'all' ? 'Tutte le note' : nameOf(w))), 'Annulla', async () => { for (const n of old) await S.save({ ...S.notes.get(n.id), s: n.s, f: n.f, p: n.p, dx: n.dx }, true); render(); });
}
const order = () => [...$('list').querySelectorAll('.row,.gal')].map(e => e.dataset.id);
function peek(id) { const n = S.notes.get(id); if (!n) return; if ((n.lock || shutLk(n)) && cur?.id !== id) return commit().then(() => { if (cur) drop(); show(n); }); return edit(id); }
function auto() { if (!desk() || grid() || isR(where) || sel || finding) return; const L = order(); if (cur && (cur.isNew || L.includes(cur.id))) return; L.length ? peek(L[0]) : cur && closeEditor(); }
function deskRow(e, n) {
  e.draggable = true;
  e.addEventListener('dragstart', v => { dragging = sel?.has(n.id) ? [...sel] : [n.id]; v.dataTransfer.effectAllowed = 'move'; v.dataTransfer.setData('text/plain', n.t || 'Nota'); const g = h('div', { class: 'ghost' }, dragging.length > 1 ? dragging.length + ' note' : n.t || 'Nuova nota'); document.body.append(g); v.dataTransfer.setDragImage(g, 12, 18); setTimeout(() => g.remove()); });
  e.addEventListener('dragend', () => { dragging = null; document.querySelectorAll('.over').forEach(x => x.classList.remove('over')); });
  e.addEventListener('click', v => { // Ctrl aggiunge, Maiusc prende l'intervallo
    if (!(v.ctrlKey || v.metaKey || v.shiftKey)) { anchor = n.id; return; } v.stopImmediatePropagation(); v.preventDefault(); getSelection().removeAllRanges();
    const L = order(), from = anchor && L.includes(anchor) ? anchor : cur && L.includes(cur.id) ? cur.id : n.id, [i, j] = [L.indexOf(from), L.indexOf(n.id)].sort((a, b) => a - b), add = v.shiftKey ? L.slice(i, j + 1) : [n.id];
    if (!sel) { startSel(from); add.forEach(x => sel.add(x)); } else if (v.shiftKey) add.forEach(x => sel.add(x)); else sel.has(n.id) ? sel.delete(n.id) : sel.add(n.id); render();
  }, true); return e;
}
/* Barra degli strumenti sopra la nota */
const DT = []; // pulsanti che mostrano lo stato del testo
{
  const b = (i, l, f, t) => { const e = btn(i, l, tool(f)); if (t) { e.dataset.k = t; DT.push(e); } return e; }, sep = () => h('i', { class: 'sep' }), ui = f => tool(() => { f(); state(); });
  const style = h('button', { id: 'dstyle', 'aria-label': 'Stile del paragrafo', onclick: e => { const at = under(e.currentTarget); popup(at, () => sheet(h('div', { class: 'group styl' }, [...TX, ['blockquote', 'Citazione']].map(([t, l]) => h('button', { class: 'item st-' + t, 'aria-checked': String($('dstyle').dataset.t === t), onclick: () => closeThen(() => { restore(); block(t); state(); }) }, h('span', {}, l)))))); } }, h('span', {}, 'Corpo'), svg('keyboard_arrow_down'));
  const hl = btn('ink_highlighter', 'Evidenzia', e => { const at = under(e.currentTarget); popup(at, () => sheet(h('div', { class: 'hl' }, [1, 2, 3, 4, 5].map(i => h('button', { class: 'm' + i, 'aria-label': 'Evidenzia ' + ['viola', 'rosa', 'arancione', 'menta', 'blu'][i - 1], onclick: () => closeThen(() => { restore(); mark('m' + i); }) })), h('button', { class: 'nohl', title: 'Togli evidenziazione', 'aria-label': 'Togli evidenziazione', onclick: () => closeThen(() => { restore(); mark(''); }) }, svg('format_clear'))))); });
  const tb = btn('table', 'Tabella', tool(() => { if (up('td')) return snack('Usa i pulsanti attorno alla tabella'); if (!$('tpick').hidden) return $('tpick').hidden = true; $('tpick').show(); $('edTools').style.left = Math.max(8, Math.min($('editor').offsetWidth - 310, tb.offsetLeft - 20)) + 'px'; }));
  $('dbar').append(style, sep(), ...FM.map(([c, i, l]) => b(i, l, ui(() => { cmd(c); touch(); }), c)), hl, sep(),
    b('format_list_bulleted', 'Elenco puntato', ui(() => listAs('')), 'ul'), Object.assign(b('notes', 'Elenco con trattini', ui(() => listAs('dash')), 'dash'), { className: 'ib lo' }), b('format_list_numbered', 'Elenco numerato', ui(() => listAs('ol')), 'ol'), b('checklist', 'Lista da spuntare (Ctrl+Maiusc+L)', ui(() => listAs('check')), 'check'),
    Object.assign(btn('alarm', 'Scadenza della voce', () => dueSheet(up('ul.check>li'))), { id: 'ddue', hidden: true }), sep(), tb, btn('attach_file', 'Aggiungi allegato o link', e => popup(under(e.currentTarget), attach)), Object.assign(btn('draw', 'Disegno', sketch), { className: 'ib lo' }), Object.assign(btn('mic', 'Dettatura', dictate), { className: 'ib lo' }));
}
function deskState() {
  const l = up('ul,ol'), k = !l ? '' : l.nodeName === 'OL' ? 'ol' : l.className || 'ul', e = up('h1,h2,h3,pre,blockquote'), t = e ? e.nodeName.toLowerCase() : 'div'; $('dstyle').dataset.t = t; $('dstyle').firstChild.textContent = [...TX, ['blockquote', 'Citazione']].find(x => x[0] === t)?.[1] || 'Corpo';
  for (const b of DT) { const c = b.dataset.k; let v = c === k; if (!v && ed.contains(getSelection().anchorNode) && FM.some(f => f[0] === c)) try { v = document.queryCommandState(c); } catch { } b.setAttribute('aria-pressed', String(v)); } $('ddue').hidden = k !== 'check';
}
$('focusBtn').onclick = () => document.body.classList.toggle('focus');
$('sideBtn').onclick = $('sideBtn2').onclick = () => { prefs.side = document.body.classList.contains('noside'); keep('prefs', prefs); setDesk(); };
$('swho').onclick = () => { const e = S.status.error; e === 'login' || e === 'scope' || (!S.status.user && !PREVIEW) ? signin() : $('accBtn').click(); }; $('dnew').onclick = () => create(); press($('dnew'), () => isR(where) ? taskSheet() : tplSheet());
$('dsort').onclick = e => popup(under(e.currentTarget), () => { const o = (k, v, l) => h('button', { class: 'item', 'aria-checked': String(prefs[k] === v), onclick: () => closeThen(() => { prefs[k] = v; theme(); setDesk(); if (k === 'view') { if (v === 'gallery') closeEditor(); render(); auto(); } else render(); }) }, prefs[k] === v ? svg('check') : h('i', { class: 'gap' }), h('span', {}, l)); sheet(h('div', { class: 'group' }, o('view', 'list', 'Elenco'), o('view', 'gallery', 'Griglia')), h('h3', {}, 'Ordina per'), h('div', { class: 'group' }, o('sort', 'u', 'Data di modifica'), o('sort', 'cr', 'Data di creazione'), o('sort', 't', 'Titolo'))); });
for (const [id, k, lo, hi] of [['rz1', 'w1', 190, 360], ['rz2', 'w2', 240, 520]]) $(id).addEventListener('pointerdown', e => { const x = e.clientX, w = prefs[k] || (k === 'w1' ? 236 : 304), E = $(id); E.setPointerCapture(e.pointerId); E.onpointermove = v => { prefs[k] = Math.round(Math.max(lo, Math.min(hi, w + v.clientX - x))); root.style.setProperty('--' + k, prefs[k] + 'px'); }; E.onpointerup = E.onpointercancel = () => { E.onpointermove = null; keep('prefs', prefs); tableUi(); }; });
// Impostazioni a schede
const CAT = { 'Ordina le note per': 'gen', Vista: 'gen', 'Raggruppa per data': 'gen', 'Dimensione del testo nelle note': 'gen', 'Voci completate in fondo alla lista': 'gen', Tema: 'asp', 'Effetto vetro': 'asp', 'Cerca il testo nelle foto': 'gen', Colore: 'asp', 'Colore delle icone': 'asp', 'Salva le registrazioni': 'dat', Backup: 'dat' };
const KEYS = [['Nuova nota o promemoria', 'Alt+N'], ['Cerca tra le note', 'Ctrl+K'], ['Trova nella nota', 'Ctrl+F'], ['Mostra o nascondi le cartelle', 'Ctrl+\\'], ['Concentrazione: solo la nota', 'Ctrl+.'], ['Nota precedente o successiva', '↑  ↓'], ['Scrivi nella nota scelta', 'Invio'], ['Elimina la nota scelta', 'Canc'], ['Titolo, intestazione, sottointestazione, corpo', 'Ctrl+Alt+1…4'], ['Lista da spuntare', 'Ctrl+Maiusc+L'], ['Grassetto, corsivo, sottolineato', 'Ctrl+B  I  U'], ['Seleziona più note', 'Ctrl o Maiusc + clic']];
// Sul telefono: una scheda arrotondata per ogni gruppo di voci
function phoneSettings(...kids) {
  const L = { gen: 'Generale', asp: 'Aspetto', dat: 'Dati e backup' }, out = []; let at = '', box = null, line = null;
  for (const e of kids.flat().filter(Boolean)) {
    if (e.nodeName === 'H2') { out.push(e); continue; } if (e.hasAttribute('data-inf')) { out.push(e); continue; }
    if (e.nodeName === 'H3') { const k = CAT[e.textContent] || at || 'gen'; if (k !== at) { at = k; out.push(h('h4', {}, L[k]), box = h('div', { class: 'ucard' })); } if (e.textContent === 'Backup') { line = null; e.remove(); continue; } box.append(line = h('div', { class: 'urow' }, e)); }
    else if (line && /\b(seg|sw|tgl)\b/.test(e.className)) { line.append(e); line.classList.toggle('in', e.classList.contains('tgl')); } else { line = null; e.removeAttribute('style'); (box || out).append ? box.append(e) : out.push(e); }
  }
  sheet(...out);
}
function deskSettings(kids) {
  const P = { gen: [], asp: [], dat: [], tas: [h('div', { class: 'keys' }, KEYS.map(([a, k]) => h('div', {}, h('span', {}, a), h('kbd', {}, k))))], inf: [] }; let at = 'gen', line = null;
  for (const e of kids.flat().filter(Boolean)) { if (e.nodeName === 'H2') continue; if (e.nodeName === 'H3') { at = CAT[e.textContent] || at; P[at].push(line = h('div', { class: 'srow' }, e)); } else if (e.hasAttribute('data-inf')) P.inf.push(e); else if (line && /\b(seg|sw|tgl)\b/.test(e.className)) line.append(e); else P[at].push(e); }
  const T = [['gen', 'settings', 'Generale'], ['asp', 'palette', 'Aspetto'], ['dat', 'cloud_done', 'Dati e backup'], ['tas', 'keyboard', 'Tastiera'], ['inf', 'info', 'Informazioni']], box = h('div', { class: 'spage' }), nav = h('nav', {}, h('h2', {}, 'Impostazioni'), T.map(([k, i, l]) => h('button', { 'aria-current': k === setTab ? 'page' : null, onclick: () => { setTab = k; settings(); } }, svg(i), l)));
  box.append(h('div', { class: 'shead' }, h('h2', { id: 'setline' }, T.find(x => x[0] === setTab)[2]), btn('close', 'Chiudi', back)), ...P[setTab]); sheet(h('div', { class: 'prefs' }, nav, box));
}
addEventListener('keydown', e => {
  if (!desk() || sheetOpen || !$('welcome').hidden || !$('menuwrap').hidden) return; const c = e.ctrlKey || e.metaKey, inEd = document.activeElement === ed;
  if (c && e.key === '.') { e.preventDefault(); return $('focusBtn').click(); }
  if (e.key === 'Escape' && document.body.classList.contains('focus')) return document.body.classList.remove('focus');
  if (c && e.key === '\\') { e.preventDefault(); return $('sideBtn').click(); }
  if (c && e.altKey && inEd && /^Digit[1-4]$/.test(e.code)) { e.preventDefault(); block(['h1', 'h2', 'h3', 'div'][e.code[5] - 1]); return state(); }
  if (/^(INPUT|TEXTAREA)$/.test(document.activeElement?.nodeName) ? !(document.activeElement === $('q') && (e.key === 'ArrowDown' || e.key === 'Enter')) : inEd) return;
  if (c || e.altKey) return; const L = order();
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!L.length || isR(where)) return; e.preventDefault(); const i = L.indexOf(cur?.id), id = L[Math.max(0, Math.min(L.length - 1, i < 0 ? 0 : i + (e.key === 'ArrowDown' ? 1 : -1)))]; if (document.activeElement === $('q')) $('q').blur(); anchor = id; Promise.resolve(peek(id)).then(() => $('list').querySelector(`[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' })); }
  else if (e.key === 'Enter' && cur && !cur.shut && cur.s !== 'x' && !document.activeElement?.closest?.('button')) { e.preventDefault(); caret(ed.lastElementChild || ed); }
  else if ((e.key === 'Delete' || (e.key === 'Backspace' && c)) && cur && cur.s !== 'x') { e.preventDefault(); trash(cur.id); }
});

/* ---------- Ordine a mano ---------- */
function orderSheet(t, items, key) {
  const list = h('div', { class: 'group ord' });
  const save = async () => { const ids = [...list.children].map(e => e.dataset.id); for (let i = 0; i < ids.length; i++) { const n = S.notes.get(ids[i]); if (n && !n.del && n[key] !== i) await S.save({ ...n, [key]: i }, true); } };
  const slide = f => { const c = [...list.children], y = new Map(c.map(e => [e, e.getBoundingClientRect().top])); f(); if (!calm.matches) for (const e of c) { const d = y.get(e) - e.getBoundingClientRect().top; if (d && !e.classList.contains('up')) e.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.3,0,.1,1)' }); } };
  for (const [id, name, ic] of items) {
    const e = h('div', { class: 'item', 'data-id': id }, ic, h('span', {}, name), h('button', { class: 'grip', 'aria-label': `Sposta ${name}: usa le frecce su e giù` }, svg('drag_indicator'))), g = e.lastChild; let y0 = null;
    g.addEventListener('pointerdown', v => { v.preventDefault(); g.setPointerCapture(v.pointerId); y0 = v.clientY; e.classList.add('up'); navigator.vibrate?.(10); });
    g.addEventListener('pointermove', v => {
      if (y0 === null) return; e.style.transform = `translateY(${v.clientY - y0}px)`;
      // posizioni vere, non quelle dell'animazione: lo scambio avviene oltre la metà della riga vicina
      const y = v.clientY - list.getBoundingClientRect().top + list.firstElementChild.offsetTop, mid = x => x.offsetTop + x.offsetHeight / 2, from = e.offsetTop;
      let x; const go = f => slide(f);
      while ((x = e.nextElementSibling) && y > mid(x)) go(() => e.before(x));
      while ((x = e.previousElementSibling) && y < mid(x)) go(() => e.after(x));
      y0 += e.offsetTop - from; e.style.transform = `translateY(${v.clientY - y0}px)`;
    });
    for (const k of ['pointerup', 'pointercancel']) g.addEventListener(k, () => { if (y0 === null) return; y0 = null; e.style.transform = ''; e.classList.remove('up'); save(); });
    g.addEventListener('keydown', v => { const o = v.key === 'ArrowUp' ? e.previousElementSibling : v.key === 'ArrowDown' ? e.nextElementSibling : null; if (!o) return; v.preventDefault(); slide(() => v.key === 'ArrowUp' ? o.before(e) : o.after(e)); g.focus(); save(); });
    list.append(e);
  }
  sheet(sheetHead(t, true), h('p', {}, 'Trascina dai puntini a destra.'), list);
}

/* ---------- Sfondo della nota ---------- */
const BGS = [['', 'Nessuno'], ['lines', 'Righe'], ['grid', 'Quadretti'], ['dots', 'Puntini']];
const CVS = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6'], isPic = v => !!v && !CVS.includes(v);
const coverOf = n => !n.cv ? '' : CVS.includes(n.cv) ? n.cv : !n.lock && imgSrc(n.cv) ? n.cv : '';
const coverEl = v => h('i', isPic(v) ? { class: 'cv', style: `background-image:url("${imgSrc(v)}")` } : { class: 'cv', 'data-cv': v });
const paper = () => {
  $('pane').dataset.bg = cur && BGS.some(b => b[0] === cur.bg) ? cur.bg : ''; const t = cur && ICO[cur.co], v = cur && !cur.shut && coverOf(cur), c = $('cover');
  $('editor').toggleAttribute('data-tinta', !!t); t ? $('editor').style.setProperty('--tinta', t) : $('editor').style.removeProperty('--tinta');
  c.hidden = !v; c.replaceChildren(v ? coverEl(v) : ''); paintBars();
};
function paperSheet(id) {
  const put = async o => {
    const old = S.notes.get(id)?.cv; if (cur?.id === id) { await commit(); Object.assign(cur, o); paper(); } await S.save({ ...S.notes.get(id), ...o }, true);
    if ('cv' in o && isPic(old) && old !== o.cv && !live().some(n => n.cv === old || n.h?.includes(old) || n.im?.includes(old))) await dropImg(old); if (sheetOpen) draw();
  };
  const pick = () => { const f = h('input', { type: 'file', accept: 'image/*' }); f.onchange = async () => { const x = f.files[0]; if (!x) return; const u = URL.createObjectURL(x); try { const i = new Image(); i.src = u; await i.decode(); const r = blank('i', { d: await shrink(i) }); await S.save(r, true); await put({ cv: r.id }); } catch (e) { console.error(e); snack('Immagine non leggibile'); } URL.revokeObjectURL(u); }; f.click(); };
  const draw = () => {
    const n = S.notes.get(id), y = $('sheet').scrollTop, v = n.bg || '', pics = n.lock || inLk(n) ? [] : [...new Set([...(isPic(n.cv) ? [n.cv] : []), ...imgIds(cur?.id === id ? cur.h : n.h)])].filter(imgSrc).slice(0, 5);
    sheet(sheetHead('Aspetto della nota', true), h('h3', {}, 'Colore'), swatches(n.co || '', k => put({ co: k || null }), 'var(--surface-container-highest)'),
      h('h3', {}, 'Copertina'), h('div', { class: 'cvs' }, h('button', { 'aria-label': 'Nessuna copertina', 'aria-pressed': String(!n.cv), onclick: () => put({ cv: null }) }, svg('close')), [...CVS, ...pics].map((k, i) => h('button', { 'aria-label': isPic(k) ? 'Foto della nota' : 'Sfumatura ' + (i + 1), 'aria-pressed': String(n.cv === k), onclick: () => put({ cv: k }) }, coverEl(k)))),
      n.lock || inLk(n) ? h('p', {}, 'Nelle note bloccate la copertina può essere solo una sfumatura: una foto resterebbe visibile.') : h('div', { class: 'group', style: 'margin-top:12px' }, item('add_photo_alternate', 'Scegli una foto', null, pick)),
      h('h3', {}, 'Foglio'), h('div', { class: 'papers' }, BGS.map(([k, l]) => h('button', { 'aria-pressed': String(k === v), onclick: () => put({ bg: k }) }, h('i', { 'data-bg': k }), l)))); $('sheet').scrollTop = y;
  };
  draw();
}

/* ---------- Cronologia ---------- */
// Si conserva lo stato prima di ogni sessione di scrittura, al massimo uno ogni 10 minuti e 20 in tutto
async function keepVersion(base, force) {
  if (!base.id || (!base.h && !base.lock)) return;
  const id = 'v-' + base.id, rec = S.notes.get(id), list = rec && !rec.del ? [...rec.list] : [], now = Date.now(), last = list[0];
  if (last && (last.h === base.h && last.lock?.d === base.lock?.d || (!force && now - last.at < 6e5))) return;
  list.unshift({ at: now, m: mod(base), h: base.h || '', ...(base.lock ? { lock: base.lock } : {}) });
  while (list.length > 20 || (list.length > 1 && JSON.stringify(list).length > 4e5)) list.pop();
  await S.save({ id, k: 'v', cr: rec?.cr || now, list });
}
function historySheet(id) {
  const rec = S.notes.get('v-' + id), n = S.notes.get(id), here = cur?.id === id;
  const body = async v => v.lock ? (await open({ lock: v.lock }))?.h : v.h;
  const view = async v => {
    const x = await body(v); if (x == null) return snack('Non riesco ad aprire questa versione');
    const p = h('div', { class: 'doc old' }); p.innerHTML = clean(x); hydrate(p); p.querySelectorAll('a').forEach(a => a.removeAttribute('href'));
    sheet(h('h2', {}, dt(v.m, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })), p, h('div', { class: 'acts end' }, h('button', { class: 'btn text', onclick: () => historySheet(id) }, 'Indietro'), h('button', { class: 'btn fill', onclick: () => closeThen(async () => {
      if (here) await commit(); const now = S.notes.get(id); await keepVersion(now, true);
      await S.save({ ...now, h: v.lock ? '' : x, lock: v.lock || null, t: title(x), m: Date.now() }, true);
      if (here) show(S.notes.get(id), v.lock ? { h: x, p: cur.pw } : undefined); render(); snack('Versione ripristinata');
    }) }, 'Ripristina')));
  };
  sheet(h('h2', {}, 'Cronologia'), h('p', {}, n.t || 'Nota'), h('div', { class: 'group' }, rec.list.map(v => item('history', dt(v.m, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), v.lock ? 'Cifrata' : text(v.h).split('\n').slice(1).join(' ').slice(0, 70) || title(v.h), () => view(v)))));
}

/* ---------- Selezione multipla ---------- */
function startSel(id) { sel = new Set([id]); openLayer(() => { sel = null; render(); }); render(); }
function drawSel() {
  const b = $('selbar'); b.hidden = !sel; document.body.classList.toggle('sel', !!sel); if (!sel) return;
  const L = [...sel].map(i => S.notes.get(i)).filter(n => n && !n.del), bin = where === 'x', k = L.length, all = L.length && L.every(n => n.p);
  const run = (f, m) => async () => { if (!k) return; closeThen(async () => { for (const n of L) await f(S.notes.get(n.id)); render(); snack(m(k), ...(f.undo ? ['Annulla', async () => { for (const n of L) await S.save({ ...S.notes.get(n.id), s: n.s, p: n.p, f: n.f, dx: n.dx }, true); }] : [])); }); };
  const act = f => { f.undo = true; return f; }, num = (a, b) => c => c === 1 ? a : `${c} ${b}`;
  b.replaceChildren(btn('close', 'Annulla selezione', back), h('b', {}, String(k)),
    ...(bin ? [btn('restore_from_trash', 'Recupera', run(act(n => S.save({ ...n, s: '' }, true)), num('Nota recuperata', 'note recuperate')))] : [
      btn(all ? 'keep-fill' : 'keep', all ? 'Non fissare più' : 'Fissa', run(act(n => S.save({ ...n, p: !all }, true)), num(all ? 'Nota non più fissata' : 'Nota fissata', all ? 'note non più fissate' : 'note fissate'))),
      btn('drive_file_move', 'Sposta', () => k && sheet(h('h2', {}, 'Sposta in'), h('div', { class: 'group', style: 'margin-top:14px' }, [{ id: '', name: 'Nessuna cartella' }, ...folders().filter(f => !f.q)].map(f => item('folder', f.name, null, () => { closeThen(run(act(n => S.save({ ...n, f: f.id }, true)), num('Nota spostata', 'note spostate'))); guardMove(f.id); }))))),
      btn('delete', 'Elimina', run(act(n => S.save({ ...n, s: 'x', dx: Date.now(), p: false }, true)), num('Nota eliminata', 'note eliminate')), 'del')]),
    bin ? btn('delete_forever', 'Elimina per sempre', () => k && confirmSheet('Eliminare per sempre?', num('La nota sparirà', 'note spariranno')(k) + ' da tutti i dispositivi.', 'Elimina', run(wipe, num('Nota eliminata', 'note eliminate'))), 'del') : '');
}

/* ---------- PDF ---------- */
function toPdf(t, html) {
  const d = h('div'); d.innerHTML = clean(html); d.querySelectorAll('img').forEach(i => { const x = imgSrc(i.dataset.id); x ? i.src = x : i.remove(); });
  const doc = `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><title>${clear(t || 'Nota')}</title><style>@page{margin:18mm}body{font:12pt/1.5 Roboto,"Segoe UI",Helvetica,Arial,sans-serif;color:#111;margin:0;overflow-wrap:anywhere}h1{font-size:22pt;line-height:1.15;margin:0 0 8pt}h2{font-size:15pt;margin:14pt 0 4pt}h3{font-size:12.5pt;margin:12pt 0 3pt}h1,h2,h3{break-after:avoid}img{max-width:100%;max-height:200mm;border-radius:6pt;break-inside:avoid}table{border-collapse:collapse;width:100%;margin:8pt 0}td{border:.75pt solid #bbb;padding:5pt 8pt;vertical-align:top}tr{break-inside:avoid}tr:first-child td{font-weight:600;background:#f2f2f2}blockquote{margin:8pt 0;padding:2pt 12pt;border-left:2pt solid #bbb}pre{white-space:pre-wrap;font:10.5pt/1.45 monospace;background:#f5f5f5;padding:8pt}a{color:#1a4fc4}ul.dash{list-style:"–  "}ul.check{list-style:none;padding-left:18pt}ul.check>li{position:relative}ul.check>li::before{content:"☐";position:absolute;left:-18pt}ul.check>li[data-d]::before{content:"☑"}mark{background:#fff0a8}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>${d.innerHTML}</body></html>`;
  if (APK) return APK.print(t || 'Nota', doc);
  if (PREVIEW) return snack('Nell’anteprima non si può stampare: funziona nell’app');
  const f = h('iframe', { style: 'position:fixed;width:0;height:0;border:0', 'aria-hidden': 'true' }); f.srcdoc = doc; f.onload = () => { f.contentWindow.onafterprint = () => f.remove(); f.contentWindow.focus(); f.contentWindow.print(); }; document.body.append(f);
}

/* ---------- Testo nelle foto ---------- */
// Si legge una foto alla volta, sul dispositivo. Il risultato sta in {k:'o', id:'o-<foto>', tx}, così gli altri dispositivi non rifanno il lavoro.
let ocrT = 0, ocrOn = false; const ocrBad = new Set(read('ocrno', [])); { const q = read('ocrora', ''); if (q) { ocrBad.add(q); keep('ocrno', [...ocrBad].slice(-200)); keep('ocrora', ''); } } // se la lettura ha chiuso l'app, quella foto si salta
const ocrTodo = () => { const use = new Set(live().filter(n => n.s !== 'x' && !n.lock).flatMap(n => imgIds(n.h))); return [...use].filter(i => { const r = S.notes.get(i), o = S.notes.get('o-' + i); return r?.k === 'i' && !r.del && !r.lock && r.d && !ocrBad.has(i) && (!o || o.del); }); };
async function readPhoto(i) {
  const r = S.notes.get(i); if (!r?.d || r.lock) return ''; const { read: get } = await import('./ocr.js'); keep('ocrora', i);
  try { const tx = await get(r.d), now = S.notes.get(i); if (now?.d && !now.lock && !now.del) await S.save({ id: 'o-' + i, k: 'o', cr: Date.now(), tx }); return tx; } finally { keep('ocrora', ''); }
}
function ocrPlan(ms = 4000) { clearTimeout(ocrT); if (!PREVIEW && ready0 && prefs.ocr !== false && 'DecompressionStream' in self && !(navigator.connection?.saveData && !APK)) ocrT = setTimeout(ocrRun, ms); }
async function ocrRun() {
  if (ocrOn || document.hidden) return; ocrOn = true; let i;
  try { while (!document.hidden && prefs.ocr !== false && (i = ocrTodo()[0])) { try { await readPhoto(i); } catch (e) { console.warn('Testo nelle foto:', e.message); if (/file|fetch|import/i.test(e.message)) break; ocrBad.add(i); } await new Promise(k => setTimeout(k, 400)); } } finally { ocrOn = false; }
  if ($('q').value.trim()) render();
}
addEventListener('visibilitychange', () => document.hidden || ocrPlan());
async function copyText(i) {
  const o = S.notes.get('o-' + i); let t = o && !o.del ? o.tx : null; if (t == null) { snack('Leggo il testo…'); try { t = await readPhoto(i); } catch (e) { console.error(e); return snack('Non riesco a leggere questa foto'); } }
  if (!t) return snack('Nessun testo trovato'); try { APK ? APK.copy(t) : await navigator.clipboard.writeText(t); snack('Testo copiato'); } catch { snack('Copia non riuscita'); }
}

/* ---------- Controllo della sincronizzazione ---------- */
let syncDraw = null;
function syncSheet() {
  const box = h('div', { id: 'syncw' }); let found = null, busy = false, quota = null;
  const nameOfRec = n => n.k === 't' ? n.t || 'Promemoria' : n.k === 'f' ? 'Cartella ' + n.name : n.k === 'i' ? 'Una foto' : n.k === 'a' ? 'Registrazione ' + (n.name || '') : n.k ? null : inLk(n) ? 'Nota in una cartella bloccata' : n.t || 'Nuova nota';
  const row = (k, v, c) => h('div', { class: 'item fact' + (c ? ' ' + c : '') }, h('span', {}, k), h('b', {}, v)), ago = t => { const m = Math.round((Date.now() - t) / 6e4); return !t ? 'Mai' : m < 1 ? 'Adesso' : m < 60 ? `${m} min fa` : dt(t, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
  const gb = x => (x / 2 ** 30).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' GB';
  const check = async () => { busy = true; found = null; draw(); try { found = await S.verify(); } catch (e) { found = e; } busy = false; draw(); };
  const fill = (...k) => box.replaceChildren(...k.flat().filter(Boolean));
  const draw = () => {
    if (!box.isConnected && syncDraw) return void (syncDraw = null); const st = S.status, r = S.report(), of = a => `${a[0]} di ${a[1]}`, bad = a => a[0] < a[1] ? 'bad' : '';
    if (!st.user) return fill(h('div', { class: 'sbig off' }, svg('cloud_off'), h('b', {}, 'Nessun account collegato'), h('p', {}, `${r.notes[1] === 1 ? 'La nota sta' : `Le ${r.notes[1]} note stanno`} solo su questo dispositivo.`)), !PREVIEW && h('div', { class: 'acts end' }, h('button', { class: 'btn fill', onclick: () => closeThen(signin) }, 'Accedi con Google')));
    const names = r.wait.map(nameOfRec).filter(Boolean), miss = Array.isArray(found) ? found.length : 0;
    fill(h('div', { class: 'sbig ' + st.state }, svg(st.state === 'ok' ? 'verified' : STATE[st.state][0]), h('b', {}, st.state === 'ok' ? 'Tutto al sicuro' : STATE[st.state][1]), h('p', {}, st.error ? errText(st.error) : 'Ultima sincronizzazione: ' + ago(r.last))),
      h('div', { class: 'group' }, row('Note su Drive', of(r.notes), bad(r.notes)), r.tasks[1] > 0 && row('Promemoria', of(r.tasks), bad(r.tasks)), r.pics[1] > 0 && row('Foto', of(r.pics), bad(r.pics)), r.audio[1] > 0 && row('Registrazioni', of(r.audio), bad(r.audio)), r.local > 0 && row('Registrazioni solo qui', String(r.local)), quota && row('Spazio Google libero', gb(quota))),
      r.wait.length > 0 && h('h3', {}, r.wait.length === 1 ? '1 modifica da inviare' : r.wait.length + ' modifiche da inviare'), names.length > 0 && h('div', { class: 'group' }, names.slice(0, 5).map(x => h('div', { class: 'item fact' }, h('span', {}, x))), names.length > 5 && h('div', { class: 'item fact' }, h('span', {}, `e altre ${names.length - 5}`))),
      busy ? h('p', { class: 'chk' }, 'Confronto ogni nota con la copia su Drive…') : found instanceof Error ? h('p', { class: 'chk bad' }, errText(found)) : found ? h('p', { class: 'chk' + (miss ? ' bad' : '') }, miss ? `${miss === 1 ? '1 elemento manca' : miss + ' elementi mancano'} su Drive o ${miss === 1 ? 'è diverso' : 'sono diversi'}.` : 'Controllo riuscito: su Drive c’è la stessa versione di ogni elemento.') : null,
      h('div', { class: 'acts end' }, st.error === 'login' || st.error === 'scope' ? h('button', { class: 'btn fill', onclick: () => closeThen(signin) }, 'Ricollega') : [miss ? h('button', { class: 'btn tonal', onclick: async () => { await S.resend(found); check(); } }, 'Invia di nuovo') : h('button', { class: 'btn tonal', disabled: busy, onclick: check }, 'Controlla tutto'), h('button', { class: 'btn fill', disabled: st.state === 'sync', onclick: () => S.sync() }, 'Sincronizza')]));
  };
  sheet(h('h2', {}, 'Sincronizzazione'), box); syncDraw = null; draw(); syncDraw = draw; if (S.status.user) S.quota().then(q => { quota = q; draw(); }, () => { });
}
S.onStatus(() => syncDraw?.());

/* ---------- Integrazione con Android ---------- */
let bioWait = null;
const bio = () => new Promise(ok => { bioWait = ok; APK.bioGet(); });
self.bioDone = p => { bioWait?.(p); bioWait = null; };
self.bioSaved = ok => snack(ok ? 'Impronta attivata' : 'Impronta non attivata');
let natT, natLast = '';
// Le cose con una data, per il widget: è Android a dividerle in scadute e di oggi
const agendaW = () => agenda().all.filter(x => x.task || !x.n.lock && !inLk(x.n)).slice(0, 60).map(x => { const due = !x.task && !x.bell; return { id: x.n.id, k: due ? x.n.id + '/' + x.at : x.n.id, t: (x.x || 'Voce senza testo').slice(0, 120), s: due ? x.n.t || 'Nota' : '', at: x.at, no: x.bell && x.n.rr ? 1 : 0, rep: x.n.rr && !due ? 1 : 0 }; });
function native() { // notifiche e widget leggono da qui: mai il testo delle note bloccate
  if (!APK?.publish) return; clearTimeout(natT);
  natT = setTimeout(() => {
    const A0 = live().filter(n => n.s !== 'x'), L = A0.filter(n => !inLk(n)), hide = APK.lockState?.() === 'on';
    const inb = pinned().map(i => S.notes.get(i)).filter(n => n && !n.del && !n.lock && !inLk(n) && n.s !== 'x').map(n => { const l = info(n).x.split('\n').slice(1).filter(x => x.trim()), c = l.filter(x => x[0] === '☑').length; return { id: n.id, t: n.t || 'Nota', x: l.filter(x => x[0] !== '☑').join('\n').slice(0, 900) + (c ? `\n${c === 1 ? '1 completata' : c + ' completate'}` : '') }; });
    const o = JSON.stringify({ r: alarms(Date.now()).slice(0, 200), ids: [...A0, ...tasks().filter(t => !t.dn)].map(n => n.id).join(' '), n: inb, w: L.slice().sort((a, b) => !!b.p - !!a.p || (a.p && (a.po ?? -1) - (b.po ?? -1)) || mod(b) - mod(a)).slice(0, 5).map(n => ({ id: n.id, t: n.t || 'Nuova nota', x: hide ? '' : n.lock ? 'Bloccata' : info(n).x.split('\n').slice(1).join(' ').slice(0, 90), p: !!n.p })), p: agendaW() });
    if (o !== natLast) APK.publish(natLast = o);
  }, 600);
}
self.nativeIntent = async o => {
  while (layers.length && (sheetOpen || sel || !$('menuwrap').hidden)) { back(); await new Promise(k => setTimeout(k, 120)); }
  if (o.type === 'open') { const n = S.notes.get(o.id); if (n?.k === 't') { if (document.body.classList.contains('open') && narrow()) { back(); await new Promise(k => setTimeout(k, 500)); } if (!isR(where)) go('oggi'); return taskSheet(n.id); } return n && !n.del && n.s !== 'x' ? edit(o.id) : snack('La nota non c’è più'); }
  if (o.type === 'new') return newNote();
  if (o.type === 'rem' || o.type === 'task') { if (document.body.classList.contains('open') && narrow()) { back(); await new Promise(k => setTimeout(k, 500)); } go('oggi'); return o.type === 'task' ? taskSheet() : undefined; }
  const link = x => clear(x).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}">${u}</a>`), ls = (o.text || '').split('\n').map(x => x.trim());
  const first = o.title || (ls.length > 1 || (ls[0] || '').length <= 80 && !/^https?:/.test(ls[0]) ? ls.shift() : '') || (o.files ? 'Foto condivise' : 'Da un’altra app');
  await edit(S.uid(), `<h1>${clear(first)}</h1>` + ls.map(x => `<div>${link(x) || '<br>'}</div>`).join('')); cur.h = ''; await commit();
  if (o.files) { const fs = []; for (let i = 0; i < o.files; i++) { try { const b = await (await fetch('/_share/' + i + '?' + Date.now())).blob(); fs.push(b); } catch (e) { console.error(e); } } caret(ed.lastElementChild); rng = null; await addFiles(fs); }
};

/* ---------- Avvio ---------- */
S.onChange((ids, remote) => {
  if (cur && !cur.isNew && remote && !saveT && (!ids || ids.includes(cur.id))) {
    const n = S.notes.get(cur.id);
    if (!n || n.del) { leave(); snack('Nota eliminata da un altro dispositivo'); }
    else if (!n.dirty && n.u !== cur.u) { if (n.lock) open(n).then(o => cur?.id === n.id && show(n, o)); else show(n); return; }
  }
  if (ids && cur && ids.some(i => ['i', 'a'].includes(S.notes.get(i)?.k))) hydrate(ed);
  render(); native(); sweep(); ocrPlan(); syncDraw?.(); if (!ids && ready0) auto();
});
// Telefono pieghevole: aprendo lo schermo elenco e nota stanno affiancati, chiudendolo resta la nota
{ const w = matchMedia('(min-width:640px)'); w.addEventListener('change', () => { if (!w.matches && cur && !edLayer && !desk()) { edLayer = true; openLayer(() => { edLayer = false; closeEditor(); }); } $('editor').getAnimations?.().forEach(a => a.cancel()); paintBars(); tableUi(); if (S.notes.size) render(); }); }
$('blank').querySelector('.none>div').replaceWith(art('note')); $('blank').querySelector('.none').append(h('div', { class: 'start' }, h('button', { class: 'btn fill', onclick: () => newNote() }, 'Nuova nota'), h('div', {}, h('kbd', {}, 'Alt+N'), 'nuova nota', h('kbd', {}, 'Ctrl+K'), 'cerca')));
theme(); setDesk(); statusUi(); sysColor(firstRun);
if (!PREVIEW && history.state?.n) history.replaceState(null, '');
try { await S.init(); } catch (e) { console.error(e); snack('Questo browser non permette di salvare le note (navigazione privata?)'); }
if (self.seedNotes && !S.notes.size) await self.seedNotes(S, title);
// Dopo 30 giorni le note eliminate spariscono davvero
for (const n of live()) if (n.s === 'x' && Date.now() - n.dx > 30 * DAY) await wipe(n);
ready0 = true; render(); auto(); ocrPlan(6000);
try { const id = new URLSearchParams(location.search).get('apri'); if (id && S.notes.get(id) && !S.notes.get(id).del) { history.replaceState(null, '', location.pathname); nativeIntent({ type: 'open', id }); } } catch { }
try { const id = sessionStorage.riapri; sessionStorage.removeItem('riapri'); if (id && S.notes.get(id) && !S.notes.get(id).del) peek(id); } catch { }
if (!read('benvenuto', 0) && !read('account', null)) welcome();
if (!PREVIEW) {
  clientId = okId(fileCfg?.googleClientId) || okId(read('gid', ''));
  if (APK || clientId) S.connect(APK ? G.android(APK) : G.web(clientId)).catch(e => { console.error(e); snack(errText(e)); }).finally(actions);
  if (!APK && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
}
if (APK?.ready) { native(); self.recReady(); APK.ready(); setTimeout(autoBackup, 4000); }
