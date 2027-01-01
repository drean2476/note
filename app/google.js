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

// Sito web: finestra di Google. Il permesso dura circa un'ora, poi serve un tocco per rinnovarlo
export function web(clientId) {
  let tok = null, till = 0, lib = null;
  const read = () => { try { const x = JSON.parse(sessionStorage.gt || 'null'); if (x) [tok, till] = x; } catch { } }; read();
  const load = () => lib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = ok; s.onerror = () => { lib = null; no(err('net')); }; document.head.append(s); });
  load().catch(() => { });
  return {
    async token(choose, m) {
      if (!choose) { if (tok && Date.now() < till) return tok; throw err('login'); }
      await load();
      return new Promise((ok, no) => google.accounts.oauth2.initTokenClient({
        client_id: clientId, scope: SCOPE, ...(m ? { login_hint: m, prompt: '' } : { prompt: 'select_account' }),
        callback: r => { if (!r.access_token) return no(err(r.error === 'access_denied' ? 'denied' : 'login')); if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return no(err('scope')); tok = r.access_token; till = Date.now() + (r.expires_in - 60) * 1000; try { sessionStorage.gt = JSON.stringify([tok, till]); } catch { } ok(tok); },
        error_callback: e => no(err(e.type === 'popup_closed' ? 'closed' : e.type === 'popup_failed_to_open' ? 'popup' : 'login'))
      }).requestAccessToken());
    },
    async drop() { tok = null; try { sessionStorage.removeItem('gt'); } catch { } },
    async forget() { tok = null; try { sessionStorage.removeItem('gt'); } catch { } }
  };
}
