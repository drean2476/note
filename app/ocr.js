// Legge il testo nelle foto sul dispositivo (Tesseract, licenza Apache 2.0). Nessuna immagine esce da qui.
// Il motore gira in un processo a parte e si scarica dalla memoria quando resta fermo.
let W = null, seq = 0, idle = 0, loading = null; const wait = new Map();
const CODE = `let api, M; onmessage = async e => { const { id, core, data, img } = e.data; try {
  if (core) { importScripts(core); M = await TesseractCore({ print() { }, printErr() { } }); M.FS.writeFile('ita.traineddata', data); api = new M.TessBaseAPI(); if (api.Init(null, 'ita', 1)) throw Error('init'); return postMessage({ id, ok: 1 }); }
  M.FS.writeFile('/input', img); if (api.SetImageFile(1, 0) === 1) throw Error('immagine'); let t = ''; for (const m of ['3', '11']) { api.SetVariable('tessedit_pageseg_mode', m); api.Recognize(null); t = api.GetTSVText(0); if (/\\n5\\t/.test('\\n' + t)) break; } M.FS.unlink('/input'); api.Clear(); postMessage({ id, ok: t });
} catch (x) { postMessage({ id, err: String(x?.message || x) }); } }`;
const ask = (m, tr = []) => new Promise((ok, no) => { const id = ++seq; wait.set(id, [ok, no]); W.postMessage({ id, ...m }, tr); });
const get = async u => { const r = await fetch(new URL(u, import.meta.url)); if (!r.ok) throw Error('file'); return r; };
export function stop() { clearTimeout(idle); W?.terminate(); W = loading = null; for (const [, no] of wait.values()) no(Error('fermato')); wait.clear(); }
async function start() {
  const [core, zip] = await Promise.all([get('ocr/core.js').then(r => r.text()), get('ocr/ita.dat').then(r => r.arrayBuffer())]);
  const data = new Uint8Array(await new Response(new Blob([zip]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const src = URL.createObjectURL(new Blob([CODE], { type: 'text/javascript' })), lib = URL.createObjectURL(new Blob([core], { type: 'text/javascript' }));
  W = new Worker(src); W.onmessage = e => { const w = wait.get(e.data.id); wait.delete(e.data.id); w?.[e.data.err ? 1 : 0](e.data.err ? Error(e.data.err) : e.data.ok); }; W.onerror = () => stop();
  try { await ask({ core: lib, data }, [data.buffer]); } finally { URL.revokeObjectURL(src); URL.revokeObjectURL(lib); }
}
// Tiene solo le parole lette con buona sicurezza, riga per riga
export function words(tsv) {
  const L = new Map(); for (const r of tsv.split('\n')) { const c = r.split('\t'); if (c[0] !== '5' || +c[10] < 55) continue; const w = c.slice(11).join(' ').trim(); if (!/[\p{L}\p{N}]/u.test(w)) continue; const k = c.slice(1, 5).join('.'); L.has(k) ? L.get(k).push(w) : L.set(k, [w]); }
  return [...L.values()].map(l => l.join(' ')).filter(l => l.replace(/[^\p{L}\p{N}]/gu, '').length > 1).join('\n').slice(0, 8000);
}
export async function read(dataUrl) {
  clearTimeout(idle); await (loading ||= start().catch(e => { stop(); throw e; }));
  const s = atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  let t; const late = setTimeout(stop, 90000); try { t = await ask({ img: b }, [b.buffer]); } finally { clearTimeout(late); }
  idle = setTimeout(stop, 20000); return words(t);
}
