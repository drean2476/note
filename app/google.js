// Accesso con Google: permesso limitato alla cartella nascosta di questa app, nessun altro file di Drive è visibile.
export const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const err = code => Object.assign(new Error(code), { code });

// App Android: l'account si sceglie nella finestra di sistema
export function android(A) {
  const wait = new Map(); let n = 0, tok = null;
  self.googleToken = (id, token, error) => { const w = wait.get(id); if (!w) return; wait.delete(id); token ? w.ok(tok = token) : w.no(err(error || 'login')); };
  const ask = (choose, mail) => new Promise((ok, no) => { const id = ++n; wait.set(id, { ok, no }); A.googleToken(id, choose, mail || ''); });
  const mail = () => { try { return JSON.parse(localStorage.account || 'null')?.email || localStorage.scelto || ''; } catch { return ''; } };
  let flight = null;
  self.googleChosen = m => localStorage.scelto = m;
  return {
    token: (choose, m) => choose ? ask(true, m) : tok ? Promise.resolve(tok) : flight ||= ask(false, mail()).finally(() => flight = null),
    drop: async t => { if (tok === t) tok = null; A.googleDrop(t); },
    forget: async () => { if (tok) A.googleDrop(tok); tok = null; localStorage.removeItem('scelto'); }
  };
}

// Sito web. Il permesso dura circa un'ora: si rinnova da solo finché nel browser si è collegati all'account Google
export function web(clientId) {
  let tok = null, till = 0, lib = null, flight = null, no = 0; const born = Date.now();
  const read = () => { try { const x = JSON.parse(localStorage.gt || 'null'); if (x && x[1] > Date.now()) { [tok, till] = x; return true; } } catch { } return false; };
  const wipe = () => { tok = null; till = 0; try { localStorage.removeItem('gt'); sessionStorage.removeItem('gt'); } catch { } }; read();
  const load = () => lib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = ok; s.onerror = () => { lib = null; no(err('net')); }; document.head.append(s); });
  load().catch(() => { });
  const me = () => { try { return JSON.parse(localStorage.account || 'null'); } catch { return null; } };
  const url = mail => { const st = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); sessionStorage.oas = st; return 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: clientId, redirect_uri: new URL('auth.html', location.href).href.split(/[?#]/)[0], response_type: 'token', scope: SCOPE, prompt: 'none', login_hint: mail, state: st }); };
  // Il permesso ricevuto deve essere proprio dell'account in uso, altrimenti si scarta
  const mine = async id => { try { const r = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(permissionId)', { headers: { Authorization: 'Bearer ' + tok } }); return (await r.json()).user.permissionId.replace(/\W/g, '') === id; } catch { return false; } };
  const frame = mail => new Promise(ok => {
    const f = document.createElement('iframe'); f.hidden = true; f.setAttribute('aria-hidden', 'true'); let t;
    const end = v => { clearTimeout(t); removeEventListener('message', got); f.remove(); ok(v); }, got = e => { if (e.source === f.contentWindow && e.origin === location.origin && e.data?.rinnovo) end(e.data.rinnovo); };
    addEventListener('message', got); t = setTimeout(end, 9000, 'attesa'); f.src = url(mail); document.body.append(f);
  });
  async function silent() {
    const a = me(); if (!a?.email || !a.id || self !== top || Date.now() < no || !navigator.onLine) return false;
    const r = await frame(a.email);
    if (r === 'ok' && read()) { if (await mine(a.id)) return true; wipe(); }
    no = Date.now() + 6e5;
    // Alcuni browser (Safari) non lo permettono in secondo piano: all'apertura si passa un attimo dalla pagina di Google
    let once = true; try { once = !!sessionStorage.passato; } catch { }
    if (/^(login_required|interaction_required|access_denied|consent_required|account_selection_required)$/.test(r) && !once && Date.now() - born < 15000 && document.activeElement?.id !== 'ed') { sessionStorage.passato = '1'; location.assign(url(a.email)); return new Promise(() => { }); }
    return false;
  }
  return {
    async token(choose, m) {
      if (!choose) { if (tok && Date.now() < till) return tok; if (read()) return tok; if (await (flight ||= silent().finally(() => flight = null))) return tok; throw err(navigator.onLine ? 'login' : 'net'); }
      await load(); no = 0;
      return new Promise((ok, no) => google.accounts.oauth2.initTokenClient({
        client_id: clientId, scope: SCOPE, ...(m ? { login_hint: m, prompt: '' } : { prompt: 'select_account' }),
        callback: r => { if (!r.access_token) return no(err(r.error === 'access_denied' ? 'denied' : 'login')); if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return no(err('scope')); tok = r.access_token; till = Date.now() + (r.expires_in - 60) * 1000; try { localStorage.gt = JSON.stringify([tok, till]); } catch { } ok(tok); },
        error_callback: e => no(err(e.type === 'popup_closed' ? 'closed' : e.type === 'popup_failed_to_open' ? 'popup' : 'login'))
      }).requestAccessToken());
    },
    async drop(t) { if (!t || t === tok) wipe(); },
    async forget() { wipe(); }
  };
}
