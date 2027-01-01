// Ritorno dal rinnovo silenzioso di Google: conserva il permesso e torna all'app
(() => {
  const q = new URLSearchParams(location.hash.slice(1)); let out = q.get('error') || 'login', want = '';
  try { want = sessionStorage.oas || ''; sessionStorage.removeItem('oas'); } catch { }
  history.replaceState(null, '', location.pathname);
  const t = q.get('access_token');
  if (!want || q.get('state') !== want) out = 'stato';
  else if (t && (q.get('scope') || '').split(' ').includes('https://www.googleapis.com/auth/drive.appdata')) { try { localStorage.gt = JSON.stringify([t, Date.now() + ((+q.get('expires_in') || 3600) - 60) * 1000]); out = 'ok'; } catch { } }
  if (parent !== window) parent.postMessage({ rinnovo: out }, location.origin); else location.replace('./');
})();
