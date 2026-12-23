/* Petit banc d'essai partagé. Résultat dans window.__tests, lu par lancer.ps1. */
export const T = window.__tests = { done: false, pass: 0, fail: [] };
const ol = document.querySelector('ol');
export function ok(name, v, info = '') { const li = document.createElement('li'); li.className = v ? 'ok' : 'ko'; li.textContent = `${v ? '✓' : '✗'} ${name}${info ? ` (${info})` : ''}`; ol.append(li); v ? T.pass++ : T.fail.push(`${name} ${info}`); return !!v; }
export const eq = (name, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want); return ok(name, a === b, a === b ? '' : `obtenu ${a}, attendu ${b}`); };
const only = new URLSearchParams(location.search).get('groupe');
export async function group(name, f) { if (only && !name.toLowerCase().includes(only.toLowerCase())) return; const h = document.createElement('h2'); h.textContent = name; ol.append(h); try { await f(); } catch (e) { ok(`${name} : exception`, false, e.stack || e); } await new Promise(r => setTimeout(r)); }
export const end = () => { T.done = true; document.querySelector('h1').textContent = T.fail.length ? `${T.fail.length} échec(s)` : `${T.pass} vérifications réussies`; };
/* Une suite qui plante se termine tout de suite en échec, au lieu d'attendre la limite de temps. */
for (const t of ['error', 'unhandledrejection']) window.addEventListener(t, e => { if (T.done) return; const x = e.reason || e.error; if (!x) return; ok('suite interrompue', false, x.stack || x); end(); });
