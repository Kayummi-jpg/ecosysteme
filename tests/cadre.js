/* Ouvre la vraie application dans un cadre et recueille ses erreurs. Écrase les données locales :
   refuse de démarrer hors du profil jetable de lancer.ps1. */
import { ok, end } from './kit.js';
export const W = (ms) => new Promise((r) => setTimeout(r, ms));
export async function until(f, ms = 10000) { const t = performance.now(); for (;;) { let v; try { v = f(); } catch { } if (v) return v; if (performance.now() - t > ms) return null; await W(20); } }
export const wipe = () => Object.keys(localStorage).filter((k) => k.startsWith('eco:')).forEach((k) => localStorage.removeItem(k));
export function safe() {
  if (new URLSearchParams(location.search).has('jetable') && !Object.keys(localStorage).some((k) => k.startsWith('eco:'))) return true;
  ok('Refusé : ce navigateur contient peut-être de vraies données. Passez par tests/lancer.ps1.', false); end(); return false;
}
export async function open(hash = '', w = 1280, h = 850, prep) {
  const f = document.createElement('iframe'), errs = []; f.style.width = w + 'px'; f.style.height = h + 'px'; document.body.append(f);
  const hook = (win) => { if (!win || win.__h) return; win.__h = 1;
    win.addEventListener('error', (e) => errs.push(e.message ? e.message + ' ' + (e.error && e.error.stack || '') : 'ressource ' + (e.target.src || e.target.href)), true); win.addEventListener('unhandledrejection', (e) => errs.push('promesse : ' + (e.reason && e.reason.stack || e.reason)));
    const ce = win.console.error; win.console.error = (...a) => { errs.push(a.map((x) => x && x.stack || x).join(' ')); ce.apply(win.console, a); }; if (win.speechSynthesis) win.speechSynthesis.speak = () => {}; win.open = () => null; win.confirm = () => true; win.prompt = () => 'test'; win.alert = () => {}; if (prep) prep(win); };
  const load = async (url) => { const t = setInterval(() => { try { if (f.contentWindow.location.href !== 'about:blank' && f.contentDocument.readyState !== 'complete') hook(f.contentWindow); } catch { } }, 0); const p = new Promise((r) => { f.onload = r; }); if (url) f.src = url; else f.contentWindow.location.reload(); await p; hook(f.contentWindow); clearInterval(t); if (!await until(() => f.contentWindow.App && f.contentDocument.getElementById('view').innerText.trim())) { ok("l'application démarre", false, errs[0] || ""); end(); throw new Error("démarrage impossible"); } };
  await load('../index.html' + (hash ? '#/' + hash : ''));
  const p = { f, errs, get win() { return f.contentWindow; }, get doc() { return f.contentDocument; }, get view() { return f.contentDocument.getElementById('view'); }, $: (s) => f.contentDocument.querySelector(s), $$: (s) => [...f.contentDocument.querySelectorAll(s)],
    text: () => f.contentDocument.getElementById('view').innerText, async go(h2) { f.contentWindow.location.hash = '#/' + h2; await W(40); }, async click(s) { const e = await until(() => typeof s === 'string' ? f.contentDocument.querySelector(s) : s, 4000); if (!e) throw new Error('absent : ' + s + ' dans « ' + p.text().slice(0, 200) + ' »'); e.click(); await W(5); },
    byText: (t) => [...f.contentDocument.querySelectorAll('#view button, .modal button')].find((b) => b.textContent.trim().includes(t)), key: (k) => f.contentDocument.dispatchEvent(new (f.contentWindow.KeyboardEvent)('keydown', { key: k, bubbles: true, cancelable: true })),
    reload: () => { f.contentWindow.__h = 0; return load(); }, over: () => f.contentDocument.documentElement.scrollWidth - f.contentWindow.innerWidth, close() { f.remove(); } };
  return p;
}
export const broken = (t) => (t.match(/.{0,40}(\bundefined\b|\bNaN\b|\[object |Erreur dans le module).{0,40}/) || [])[0];
