// Archivio locale (IndexedDB) e sincronizzazione.
// Le modifiche si salvano sempre prima sul dispositivo; Google Drive le riceve appena c'è rete.
// Nota: {id,t,h,f,p,s,dx,lock,cr,u,by}  h: testo formattato, f: cartella, s 'x': eliminata il giorno dx
// Altri elementi hanno k: 'f' cartella, 'i' immagine, 'c' configurazione del blocco
// Solo locali: dirty = da inviare, base = versione cloud da cui si è partiti.

export const notes = new Map();
const subs = new Set();
export const onChange = f => subs.add(f);
const emit = (ids, remote) => subs.forEach(f => f(ids, remote));
export const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), x => (x % 36).toString(36)).join('') + Date.now().toString(36);

let device = uid();
try { device = localStorage.device ||= device; } catch { }

/* ---------- IndexedDB ---------- */
let owner = 'locale', idb;
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function openDb(name) {
  const r = indexedDB.open('appunti-' + name, 1);
  r.onupgradeneeded = () => r.result.createObjectStore('n', { keyPath: 'id' });
  return req(r);
}
const put = (n, db = idb) => !db ? Promise.resolve() : new Promise((ok, no) => {
  const tx = db.transaction('n', 'readwrite');
  tx.objectStore('n').put(n); tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error);
});
const all = db => req(db.transaction('n').objectStore('n').getAll());

let bc = null;
async function use(name) {
  idb?.close(); bc?.close();
  owner = name; idb = await openDb(name);
  const list = await all(idb);
  notes.clear();
  for (const n of list) notes.set(n.id, n);
  if ('BroadcastChannel' in window) {
    bc = new BroadcastChannel('note-' + name);
    bc.onmessage = e => { notes.set(e.data.id, e.data); emit([e.data.id], true); };
  }
  emit(null, true);
}
export async function init() {
  try { await use(localStorage.owner || 'locale'); } catch (e) { if (!self.PREVIEW) throw e; idb = null; }
  navigator.storage?.persist?.();
}
async function store(n) { notes.set(n.id, n); await put(n); bc?.postMessage(n); }

/* ---------- Scritture dell'utente ---------- */
export async function save(n, now) {
  const old = notes.get(n.id);
  const v = { ...n, u: Math.max(Date.now(), (old?.u || 0) + 1), by: device, dirty: 1, base: old?.base || 0 };
  if (!v.k && !v.del) v.m = n.m || old?.u || v.u; // data dell'ultima modifica al testo: fissare o spostare non la cambia
  await store(v);
  emit([v.id], false);
  plan(now ? 300 : 1500);
  if (acct) refresh();
  return v;
}
// L'eliminazione definitiva lascia un segnaposto vuoto, così sparisce anche dagli altri dispositivi
export const destroy = n => save({ id: n.id, t: '', h: '', cr: n.cr || 0, del: true, ...(n.k ? { k: n.k } : {}) }, true);

/* ---------- Registrazioni ---------- */
// L'audio sta in un archivio a parte, così non occupa memoria; le note contengono solo la scheda {k:'a'}.
// Su Drive viaggia in parti da 4 MB: <id>~0.part, <id>~1.part... Campi: on = da tenere su Drive, up = quante parti ci sono già.
const PART = 4 * 1024 * 1024;
let adb = null, parts = new Map(); const gone = new Set();
const abox = async mode => { if (!adb) { const r = indexedDB.open('appunti-audio', 1); r.onupgradeneeded = () => r.result.createObjectStore('b'); adb = await req(r); } return adb.transaction('b', mode).objectStore('b'); };
export const blobGet = async id => req((await abox('readonly')).get(id));
export const blobPut = async (id, b) => { const o = await abox('readwrite'); o.put(b, id); await new Promise((ok, no) => { o.transaction.oncomplete = ok; o.transaction.onerror = o.transaction.onabort = () => no(o.transaction.error); }); };
export const blobDel = async id => req((await abox('readwrite')).delete(id));
async function pushAudio(me) { // una parte per giro: tra l'una e l'altra passano le note
  for (const n of [...notes.values()]) {
    if (n.k !== 'a' || me !== session) continue; const have = parts.get(n.id);
    if (n.del || !n.on) {
      if (n.del && !gone.has(n.id)) { await blobDel(n.id); gone.add(n.id); }
      if (have) { for (const f of have.values()) await api(API + 'files/' + encodeURIComponent(f), { method: 'DELETE' }).catch(e => { if (e.code !== 'missing') throw e; }); parts.delete(n.id); }
      continue;
    }
    if (n.up) continue; const b = await blobGet(n.id); if (!b) continue;
    const tot = Math.max(1, Math.ceil(b.size / PART)); let i = 0; while (i < tot && have?.has(i)) i++;
    if (i === tot) { await save({ ...notes.get(n.id), up: tot }, true); again = true; return; }
    const k = 'nota' + uid(), body = new Blob([`--${k}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: `${n.id}~${i}.part`, parents: ['appDataFolder'] })}\r\n--${k}\r\nContent-Type: application/octet-stream\r\n\r\n`, b.slice(i * PART, (i + 1) * PART), `\r\n--${k}--`]);
    await api(UP + '?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + k }, body });
    again = true; return;
  }
}
export async function audio(n) { // dal dispositivo oppure, la prima volta, da Drive
  let b = await blobGet(n.id); if (b) return b;
  if (!n.up) throw err('altrove'); if (!acct || !P) throw err('login'); if (!navigator.onLine) throw err('net');
  if ((parts.get(n.id)?.size || 0) < n.up) await sync();
  const p = parts.get(n.id), l = []; if (!p || p.size < n.up) throw err('missing');
  for (let i = 0; i < n.up; i++) l.push(await (await api(API + 'files/' + encodeURIComponent(p.get(i)) + '?alt=media')).blob());
  b = new Blob(l, { type: n.type }); if (b.size !== n.size) throw err('missing');
  await blobPut(n.id, b); return b;
}

/* ---------- Unione ---------- */
const body = n => JSON.stringify([n.h, n.lock?.d, !!n.del]);
const filled = n => !n.k && !n.del && (n.h || n.lock);
export async function merge(r) {
  if (!r || typeof r.id !== 'string' || typeof r.u !== 'number') return;
  const l = notes.get(r.id), take = { ...r, base: r.u, dirty: 0 };
  if (l) {
    if (r.u === l.u) { if (l.dirty || l.base !== r.u) await store({ ...l, base: r.u, dirty: 0 }); return; }
    if (!l.dirty) { if (r.u < l.u) return; }
    else if (r.u === l.base) return;                       // nessuna novità dal cloud
    else if (r.by === device) { await store({ ...l, base: r.u }); return; } // un nostro invio precedente
    else {
      // Modificata su due dispositivi: vince la più recente, l'altra resta come copia
      const loser = r.u > l.u ? l : r;
      if (filled(loser) && body(l) !== body(r)) {
        await save({ ...loser, id: uid(), cf: true, p: false }, true);
      }
      if (r.u < l.u) { await store({ ...l, base: r.u }); emit([l.id], true); return; }
    }
  }
  await store(take);
  emit([r.id], true);
}

/* ---------- Google Drive ---------- */
// Ogni elemento è un file nella cartella riservata all'app (appDataFolder): <id>.json, con la versione in appProperties.u
const API = 'https://www.googleapis.com/drive/v3/', UP = 'https://www.googleapis.com/upload/drive/v3/files';
let P = null, acct = null, running = null, again = false, timer = 0, lastError = null, synced = false, session = 0;
const remote = new Map(), listeners = new Set();
export const onStatus = f => listeners.add(f);
export const status = { state: 'off', user: null, error: null };
export const pending = () => [...notes.values()].filter(n => n.dirty).length;
function refresh() {
  status.error = lastError; status.user = acct;
  status.state = !acct ? 'off' : lastError ? 'error' : !navigator.onLine ? 'offline' : !synced || pending() ? 'sync' : 'ok';
  listeners.forEach(f => f(status));
}
const err = (code, message) => Object.assign(new Error(message || code), { code });
async function api(url, o = {}, tries = 0) {
  const t = await P.token(false);
  let r; try { r = await fetch(url, { ...o, headers: { ...o.headers, Authorization: 'Bearer ' + t } }); } catch { throw err('net'); }
  if (r.ok) return r;
  if (r.status === 401 && tries < 1) { await P.drop(t); return api(url, o, tries + 1); }
  const j = await r.json().catch(() => ({})), why = j.error?.errors?.[0]?.reason || j.error?.status || '';
  if ((r.status >= 500 || r.status === 429 || /rateLimit/i.test(why)) && tries < 4) { await new Promise(k => setTimeout(k, 700 * 2 ** tries + Math.random() * 400)); return api(url, o, tries + 1); }
  throw err(r.status === 401 ? 'login' : r.status === 404 ? 'missing' : /accessNotConfigured|SERVICE_DISABLED/.test(why) ? 'disabled' : /storageQuota/i.test(why) ? 'full' : /insufficient/i.test(why) ? 'scope' : 'http-' + r.status, j.error?.message);
}
async function each(list, n, f) { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await f(q.shift()); })); }

async function pull(me) {
  const seen = new Map(), ps = new Map(); let page = '';
  do {
    const j = await (await api(API + 'files?spaces=appDataFolder&pageSize=1000&fields=' + encodeURIComponent('nextPageToken,files(id,name,appProperties)') + (page && '&pageToken=' + encodeURIComponent(page)))).json();
    for (const f of j.files || []) { const a = /^([\w-]{1,64})~(\d{1,4})\.part$/.exec(f.name || ''); if (a) { ps.has(a[1]) || ps.set(a[1], new Map()); ps.get(a[1]).set(+a[2], f.id); continue; } const m = /^([\w-]{1,64})\.json$/.exec(f.name || ''), u = +f.appProperties?.u; if (!m || !u) continue; seen.has(m[1]) || seen.set(m[1], []); seen.get(m[1]).push({ fid: f.id, u }); }
    page = j.nextPageToken || '';
  } while (page);
  if (me !== session) return;
  parts = ps;
  const jobs = [], extra = [];
  remote.clear();
  for (const [id, v] of seen) {
    v.sort((a, b) => b.u - a.u || (a.fid < b.fid ? -1 : 1)); // due copie dello stesso elemento: resta la più recente
    remote.set(id, v[0]); extra.push(...v.slice(1).map(x => x.fid));
    const l = notes.get(id);
    for (const x of v.slice().reverse()) if (!l || (x.u !== l.base && !(x.u === l.u && !l.dirty) && !(x.u < l.u && !l.dirty))) jobs.push([id, x]);
  }
  await each(jobs, 6, async ([id, x]) => {
    let d; try { d = await (await api(API + 'files/' + encodeURIComponent(x.fid) + '?alt=media')).json(); } catch (e) { if (e.code === 'missing') return; throw e; }
    if (me === session && d?.id === id) await merge({ ...d, u: x.u });
  });
  for (const f of extra) if (me === session) await api(API + 'files/' + encodeURIComponent(f), { method: 'DELETE' }).catch(e => { if (e.code !== 'missing') throw e; });
}
async function push(me) {
  await each([...notes.values()].filter(n => n.dirty).map(n => n.id), 3, async id => {
    const n = notes.get(id); if (me !== session || !n?.dirty) return;
    const { dirty, base, ...d } = n, at = remote.get(id), b = 'nota' + uid(), meta = { appProperties: { u: String(d.u) }, ...(at ? {} : { name: id + '.json', parents: ['appDataFolder'] }) };
    const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(d)}\r\n--${b}--`;
    let j; try { j = await (await api(UP + (at ? '/' + encodeURIComponent(at.fid) : '') + '?uploadType=multipart&fields=id', { method: at ? 'PATCH' : 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body })).json(); }
    catch (e) { if (e.code === 'missing' && at) { remote.delete(id); again = true; return; } throw e; }
    if (me !== session) return;
    remote.set(id, { fid: j.id, u: d.u });
    const l = notes.get(id); await store({ ...l, base: d.u, dirty: l.u === d.u ? 0 : 1 });
    if (l.u !== d.u) again = true;
  });
}
export function sync() {
  clearTimeout(timer); timer = 0;
  if (!acct || !P) return Promise.resolve();
  if (!navigator.onLine) { refresh(); return Promise.resolve(); }
  if (running) { again = true; return running; }
  const me = session;
  return running = (async () => {
    try { do { again = false; refresh(); await pull(me); if (me === session) await push(me); if (me === session) await pushAudio(me); } while (again && me === session); if (me === session) { synced = true; lastError = null; try { localStorage['sinc-' + owner] = Date.now(); } catch { } } }
    catch (e) { if (me === session && e.code !== 'net') { lastError = e.code || 'errore'; console.warn('Sincronizzazione:', e.code, e.message); } }
    finally { running = null; refresh(); if (me !== session) sync(); }
  })();
}
const plan = ms => { if (acct) { clearTimeout(timer); timer = setTimeout(sync, ms); } };
export const flush = () => { if (timer) sync(); };
addEventListener('online', sync); addEventListener('offline', refresh);
addEventListener('visibilitychange', () => document.hidden ? flush() : lastError !== 'login' && sync());
setInterval(() => { if (acct && !document.hidden && lastError !== 'login') sync(); }, 30000);

/* ---------- Controllo ---------- */
// Quanti elementi sono già su Drive, per tipo: [al sicuro, totale]
export function report() {
  const L = [...notes.values()].filter(n => !n.del), safe = n => !n.dirty && n.base > 0, of = f => { const a = L.filter(f); return [a.filter(safe).length, a.length]; }, rec = L.filter(n => n.k === 'a' && n.on);
  return { notes: of(n => !n.k), tasks: of(n => n.k === 't'), pics: of(n => n.k === 'i'), audio: [rec.filter(n => n.up && safe(n)).length, rec.length], local: L.filter(n => n.k === 'a' && !n.on).length, wait: [...notes.values()].filter(n => n.dirty), last: +localStorage['sinc-' + owner] || 0 };
}
export async function verify() { // confronta ogni elemento con l'elenco appena scaricato da Drive
  if (!navigator.onLine) throw err('net'); await running; await sync(); if (lastError) throw err(lastError); if (!acct) throw err('login');
  const l = []; for (const n of notes.values()) { if (n.del || n.dirty) continue; if (remote.get(n.id)?.u !== n.u || (n.k === 'a' && n.up && (parts.get(n.id)?.size || 0) < n.up)) l.push(n.id); } return l;
}
export async function resend(ids) {
  for (const id of ids) { const n = notes.get(id); if (!n || n.del) continue; if (n.k === 'a' && n.up && (parts.get(id)?.size || 0) < n.up && await blobGet(id)) await save({ ...n, up: 0 }, true); else if (remote.get(id)?.u !== n.u) await store({ ...n, dirty: 1, base: remote.get(id)?.u || 0 }); }
  await running; await sync();
}
export async function quota() { const { storageQuota: q } = await (await api(API + 'about?fields=storageQuota')).json(); return q?.limit ? Math.max(0, q.limit - q.usage) : null; }

/* ---------- Account ---------- */
async function enter(u) {
  session++; synced = false; lastError = null; remote.clear();
  const name = 'g-' + u.id;
  if (owner !== name) {
    // Al primo accesso le note scritte senza account passano nell'account
    const from = owner === 'locale' ? [...notes.values()].filter(n => !n.del) : [], old = idb, was = owner, target = await openDb(name);
    const have = new Set((await all(target)).map(n => n.id));
    for (const n of from) await put({ ...n, id: have.has(n.id) && !n.k ? uid() : n.id, dirty: 1, base: 0 }, target);
    target.close();
    if (was === 'locale') await new Promise((ok, no) => { const tx = old.transaction('n', 'readwrite'); tx.objectStore('n').clear(); tx.oncomplete = ok; tx.onerror = () => no(tx.error); });
    localStorage.owner = name; await use(name);
  }
  acct = u; localStorage.account = JSON.stringify(u); refresh(); await sync(); if (acct === u && !lastError) profile().catch(() => { });
}
// Nome e foto del profilo Google; la foto si conserva sul dispositivo per vederla anche offline
const ABOUT = API + 'about?fields=user(permissionId,emailAddress,displayName,photoLink)';
async function profile() {
  const me = session, { user: g } = await (await api(ABOUT)).json(); let photo = '';
  if (/^https:\/\/[\w.-]+\.googleusercontent\.com\//.test(g?.photoLink || '')) {
    try {
      const b = await (await fetch(g.photoLink.replace(/=s\d+$/, '=s128'), { referrerPolicy: 'no-referrer' })).blob();
      if (/^image\/(png|jpeg|webp|gif)$/.test(b.type) && b.size < 2e5) photo = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); });
    } catch { photo = acct?.photo || ''; }
  }
  if (me !== session || !acct) return;
  acct = { ...acct, name: g.displayName || '', photo }; localStorage.account = JSON.stringify(acct); refresh();
}
export async function connect(provider) {
  P = provider; let u = null; try { u = JSON.parse(localStorage.account || 'null'); } catch { }
  if (u?.id) await enter(u); else refresh();
}
export async function login() { // da chiamare in risposta a un tocco
  await P.token(true, acct?.email);
  const { user: g } = await (await api(ABOUT)).json();
  if (!g?.permissionId) throw err('login');
  enter({ id: g.permissionId.replace(/\W/g, ''), email: g.emailAddress || g.displayName || 'Account Google', name: g.displayName || '' }).catch(e => { lastError = e.code || 'errore'; refresh(); });
}
export async function logout() {
  // Le note già su Drive si tolgono dal dispositivo; quelle non inviate restano finché non rientri
  await running; const name = owner, clear = !pending();
  if (clear && name !== 'locale') for (const n of notes.values()) if (n.k === 'a' && n.up) await blobDel(n.id).catch(() => { }); // ciò che sta solo qui non si tocca
  session++; acct = null; clearTimeout(timer); localStorage.removeItem('account'); await P.forget();
  localStorage.owner = 'locale'; await use('locale'); refresh();
  if (clear && name !== 'locale') indexedDB.deleteDatabase('appunti-' + name);
}
