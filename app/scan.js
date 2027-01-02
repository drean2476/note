// Scansione di documenti: trova i bordi del foglio, lo raddrizza, lo ripulisce e crea il PDF. Tutto sul dispositivo.
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
const ctx = c => c.getContext('2d', { willReadFrequently: true });
export function fit(src, max) { const k = Math.min(1, max / Math.max(src.width, src.height)), c = canvas(src.width * k, src.height * k), g = ctx(c); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); return c; }
const area = q => Math.abs(q.reduce((s, p, i) => { const n = q[(i + 1) % 4]; return s + p[0] * n[1] - n[0] * p[1]; }, 0)) / 2;
export const convex = q => { let s = 0; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4], z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); if (!z || (s && Math.sign(z) !== s)) return false; s = Math.sign(z); } return true; };
export const FULL = () => [[.04, .04], [.96, .04], [.96, .96], [.04, .96]];

// Il foglio è di solito la zona chiara più grande: angoli in frazioni, in senso orario da in alto a sinistra
export function detect(src) {
  const c = fit(src, 260), w = c.width, h = c.height, d = ctx(c).getImageData(0, 0, w, h).data, n = w * h, a = new Float32Array(n), v = new Uint8Array(n), hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2]; a[i] = Math.max(0, .3 * r + .59 * g + .11 * b - .55 * (Math.max(r, g, b) - Math.min(r, g, b))); } // un tavolo colorato conta come scuro
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, k = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < h) { s += a[Y * w + X]; k++; } } v[y * w + x] = s / k; hist[v[y * w + x]]++; }
  let sum = 0, wb = 0, sb = 0, best = -1, T = 127; for (let i = 0; i < 256; i++) sum += i * hist[i];
  for (let i = 0; i < 256; i++) { wb += hist[i]; if (!wb || wb === n) continue; sb += i * hist[i]; const q = wb * (n - wb) * ((sb / wb) - (sum - sb) / (n - wb)) ** 2; if (q > best) { best = q; T = i; } }
  const seen = new Uint8Array(n), st = new Int32Array(n); let top = null;
  for (let s = 0; s < n; s++) {
    if (seen[s] || v[s] <= T) continue; let p = 0, k = 0; const e = [1e9, -1e9, -1e9, 1e9], q = [0, 0, 0, 0]; st[p++] = s; seen[s] = 1;
    while (p) { const i = st[--p], x = i % w, y = (i / w) | 0, u = x + y, m = x - y; k++;
      if (u < e[0]) { e[0] = u; q[0] = [x, y]; } if (m > e[1]) { e[1] = m; q[1] = [x, y]; } if (u > e[2]) { e[2] = u; q[2] = [x, y]; } if (m < e[3]) { e[3] = m; q[3] = [x, y]; }
      if (x && !seen[i - 1] && v[i - 1] > T) seen[st[p++] = i - 1] = 1; if (x < w - 1 && !seen[i + 1] && v[i + 1] > T) seen[st[p++] = i + 1] = 1; if (y && !seen[i - w] && v[i - w] > T) seen[st[p++] = i - w] = 1; if (y < h - 1 && !seen[i + w] && v[i + w] > T) seen[st[p++] = i + w] = 1; }
    if (!top || k > top.k) top = { k, q };
  }
  if (!top) return null; const f = area(top.q) / n;
  if (f < .12 || f > .97 || top.k < area(top.q) * .6 || !convex(top.q)) return null;
  return top.q.map(([x, y]) => [x / (w - 1), y / (h - 1)]);
}

function homography(q, W, H) { // dal rettangolo di uscita ai quattro angoli nella foto
  const s = [[0, 0], [W, 0], [W, H], [0, H]], A = []; s.forEach(([x, y], i) => { const [u, v] = q[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); });
  for (let i = 0; i < 8; i++) { let p = i; for (let r = i; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; for (let r = 0; r < 8; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c < 9; c++) A[r][c] -= f * A[i][c]; } }
  return A.map((r, i) => r[8] / r[i]);
}
export function warp(src, q01, max = 2000) {
  const q = q01.map(([x, y]) => [x * (src.width - 1), y * (src.height - 1)]), L = (a, b) => Math.hypot(q[a][0] - q[b][0], q[a][1] - q[b][1]);
  let W = Math.max(L(0, 1), L(3, 2)), H = Math.max(L(0, 3), L(1, 2)); const k = Math.min(1, max / Math.max(W, H)); W = Math.max(8, Math.round(W * k)); H = Math.max(8, Math.round(H * k));
  const m = homography(q, W, H), sw = src.width, sh = src.height, S = new Uint32Array(ctx(src).getImageData(0, 0, sw, sh).data.buffer), out = canvas(W, H), g = ctx(out), I = g.createImageData(W, H), D = I.data;
  for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 4) {
    const z = m[6] * x + m[7] * y + 1, u = Math.min(sw - 1.001, Math.max(0, (m[0] * x + m[1] * y + m[2]) / z)), v = Math.min(sh - 1.001, Math.max(0, (m[3] * x + m[4] * y + m[5]) / z)), X = u | 0, Y = v | 0, fx = u - X, fy = v - Y, i = Y * sw + X;
    const a = S[i], b = S[i + 1], c = S[i + sw], d = S[i + sw + 1], wa = (1 - fx) * (1 - fy), wb = fx * (1 - fy), wc = (1 - fx) * fy, wd = fx * fy;
    for (let j = 0; j < 3; j++) { const s = j * 8; D[o + j] = (a >>> s & 255) * wa + (b >>> s & 255) * wb + (c >>> s & 255) * wc + (d >>> s & 255) * wd; } D[o + 3] = 255;
  }
  g.putImageData(I, 0, 0); return out;
}
export function turn(c, r) { r = (r % 4 + 4) % 4; if (!r) return c; const o = canvas(r % 2 ? c.height : c.width, r % 2 ? c.width : c.height), g = ctx(o); g.translate(o.width / 2, o.height / 2); g.rotate(r * Math.PI / 2); g.drawImage(c, -c.width / 2, -c.height / 2); return o; }
// 'doc': toglie ombre e sbiancature; 'bw': inchiostro su bianco; 'col': com'è
export function clean(c, mode) {
  if (mode === 'col') return c; const w = c.width, h = c.height, o = canvas(w, h), g = ctx(o); g.drawImage(c, 0, 0); const I = g.getImageData(0, 0, w, h), D = I.data;
  // luce della carta: il punto più chiaro di ogni riquadro, poi sfumato
  const B = 24, gw = Math.ceil(w / B), gh = Math.ceil(h / B), P = [0, 1, 2].map(() => new Float32Array(gw * gh));
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) { const v = [[], [], []]; for (let y = gy * B; y < Math.min(h, gy * B + B); y += 3) for (let x = gx * B; x < Math.min(w, gx * B + B); x += 3) { const i = (y * w + x) * 4; for (let j = 0; j < 3; j++) v[j].push(D[i + j]); } for (let j = 0; j < 3; j++) { v[j].sort((a, b) => a - b); P[j][gy * gw + gx] = v[j][Math.floor(v[j].length * .85)]; } }
  const soft = (p, op) => { const q = new Float32Array(p.length); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let s = op === 'max' ? 0 : 0, k = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= gw || Y >= gh) continue; const t = p[Y * gw + X]; if (op === 'max') s = Math.max(s, t); else { s += t; k++; } } q[y * gw + x] = op === 'max' ? s : s / k; } return q; };
  for (let j = 0; j < 3; j++) P[j] = soft(soft(P[j], 'max'));
  for (let y = 0, o4 = 0; y < h; y++) { const fy = Math.min(gh - 1.001, Math.max(0, y / B - .5)), Y = fy | 0, b = fy - Y, Y1 = Math.min(gh - 1, Y + 1); for (let x = 0; x < w; x++, o4 += 4) {
    const fx = Math.min(gw - 1.001, Math.max(0, x / B - .5)), X = Math.max(0, fx | 0), a = fx - X, X1 = Math.min(gw - 1, X + 1); let l = 0;
    for (let j = 0; j < 3; j++) { const p = P[j], L = Math.max(40, (p[Y * gw + X] * (1 - a) + p[Y * gw + X1] * a) * (1 - b) + (p[Y1 * gw + X] * (1 - a) + p[Y1 * gw + X1] * a) * b), t = Math.min(1, D[o4 + j] / L); D[o4 + j] = Math.max(0, Math.min(255, (t - .12) / .8 * 255)); l += D[o4 + j] * (j === 1 ? .59 : j ? .11 : .3); }
    if (mode === 'bw') D[o4] = D[o4 + 1] = D[o4 + 2] = Math.max(0, Math.min(255, (l - 150) * 4 + 60));
  } }
  g.putImageData(I, 0, 0); return o;
}
export async function pdf(pages) { // una foto JPEG per pagina
  const enc = new TextEncoder(), parts = [], off = []; let len = 0; const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; }, obj = (n, x) => { off[n] = len; put(`${n} 0 obj\n`); x(); put('\nendobj\n'); };
  put('%PDF-1.4\n'); put(new Uint8Array([37, 226, 227, 207, 211, 10])); const N = pages.length;
  obj(1, () => put('<</Type/Catalog/Pages 2 0 R>>')); obj(2, () => put(`<</Type/Pages/Count ${N}/Kids[${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`));
  for (let i = 0; i < N; i++) {
    const c = pages[i], b = new Uint8Array(await (await new Promise(k => c.toBlob(k, 'image/jpeg', .82))).arrayBuffer()), W = c.width > c.height ? 842 : 595, H = +(W * c.height / c.width).toFixed(2), n = 3 + i * 3, s = `q ${W} 0 0 ${H} 0 0 cm /F Do Q`;
    obj(n, () => put(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</F ${n + 1} 0 R>>>>/Contents ${n + 2} 0 R>>`));
    obj(n + 1, () => { put(`<</Type/XObject/Subtype/Image/Width ${c.width}/Height ${c.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${b.length}>>stream\n`); put(b); put('\nendstream'); });
    obj(n + 2, () => put(`<</Length ${s.length}>>stream\n${s}\nendstream`));
  }
  const x = len, T = 3 + N * 3; put(`xref\n0 ${T}\n0000000000 65535 f \n` + off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer<</Size ${T}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

// Ritaglio a mano: quattro maniglie sopra la foto
export function cropper(h, src, q, onMove) {
  const box = h('div', { class: 'crop' }), c = fit(src, 1100), NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), shade = document.createElementNS(NS, 'path'), line = document.createElementNS(NS, 'polygon'); c.setAttribute('aria-label', 'Foto da ritagliare');
  s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('preserveAspectRatio', 'none'); shade.setAttribute('class', 'sh'); shade.setAttribute('fill-rule', 'evenodd'); s.append(shade, line);
  const H = ['in alto a sinistra', 'in alto a destra', 'in basso a destra', 'in basso a sinistra'].map((l, i) => h('button', { type: 'button', class: 'hd', 'aria-label': 'Angolo ' + l + ': trascina o usa le frecce' }));
  const draw = () => { const p = q.map(x => x.map(v => (v * 100).toFixed(2)).join(' ')); shade.setAttribute('d', `M0 0H100V100H0Z M${p.join('L')}Z`); line.setAttribute('points', p.join(' ')); H.forEach((e, i) => { e.style.left = q[i][0] * 100 + '%'; e.style.top = q[i][1] * 100 + '%'; }); };
  const move = (i, x, y) => { const n = q.map(p => [...p]); n[i] = [Math.max(0, Math.min(1, x)), Math.max(0, Math.min(1, y))]; if (!convex(n) || area(n) < .01) return; q[i] = n[i]; draw(); onMove?.(); };
  H.forEach((e, i) => { let d = null;
    e.addEventListener('pointerdown', v => { v.preventDefault(); e.setPointerCapture(v.pointerId); const r = box.getBoundingClientRect(); d = [v.clientX - r.left - q[i][0] * r.width, v.clientY - r.top - q[i][1] * r.height]; });
    e.addEventListener('pointermove', v => { if (!d) return; const r = box.getBoundingClientRect(); move(i, (v.clientX - r.left - d[0]) / r.width, (v.clientY - r.top - d[1]) / r.height); });
    for (const k of ['pointerup', 'pointercancel']) e.addEventListener(k, () => d = null);
    e.addEventListener('keydown', v => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[v.key]; if (!k) return; v.preventDefault(); move(i, q[i][0] + k[0] * .01, q[i][1] + k[1] * .01); }); });
  box.append(c, s, ...H); box.style.aspectRatio = c.width + '/' + c.height; box.style.setProperty('--r', c.width / c.height); draw(); return box;
}
