/* Navigation, affichage et sauvegarde de toute l'application. */
import { ok, eq, group, end } from './kit.js';
import { open, until, wipe, safe, W, broken } from './cadre.js';
if (safe()) {
  let p = await open('dashboard'); await until(() => p.win.App.dataReady, 60000); const ids = p.win.App.modules.map((m) => m.id);
  await group('Fichiers : tout ce que cite index.html existe', async () => { const h = await (await fetch('../index.html')).text(), l = [...new Set([...h.matchAll(/["']((?:js|data|css|icons)\/[^"']+|manifest\.webmanifest)["']/g)].map((m) => m[1]))]; const bad = (await Promise.all(l.map(async (f) => (await fetch('../' + f, { method: 'GET' })).ok ? '' : f))).filter(Boolean); eq(`${l.length} fichiers copiés hors ligne`, bad, []); });
  await group('Hors ligne', async () => { const v = (await (await fetch('../sw.js')).text()).match(/VERSION = '([^']+)/)[1]; const get = async () => (await (await caches.open(v)).keys()).map((r) => new URL(r.url).pathname); let l = []; for (let i = 0; i < 150 && !l.includes('/index.html'); i++) { l = await get(); await W(200); } ok('application installée sur l\'appareil, vocabulaire compris', l.includes('/index.html') && [1, 2, 3, 4, 5].every((i) => l.includes(`/data/vocab-${i}.js`)), l.length + ' fichiers'); });
  await group('Navigation entre les sections', async () => {
    for (const id of ids) { await p.go(id); await W(60); ok(id, !broken(p.text()) && p.text().trim().length > 15, broken(p.text()) || ''); const n = p.$$('#view .tabs button').length; for (let i = 0; i < n; i++) { const b = p.$$('#view .tabs button')[i]; if (!b) break; const name = b.textContent; b.click(); await W(40); ok(`${id} › ${name}`, !broken(p.text()), broken(p.text())); } }
    await p.go('inconnu/%E0%A4%A'); await W(40); ok('adresse inconnue : accueil', p.view.className.includes('dashboard')); await p.go('word'); await p.go('facts'); p.win.history.back(); await until(() => p.view.className.includes('view-word')); ok('retour arrière', p.view.className.includes('view-word'));
  });
  await group('Débordements', async () => { for (const w of [340, 390, 820, 1280]) for (const id of ids) { p.f.style.width = w + 'px'; await p.go(id); await W(40); const o = p.over(); if (o > 0) ok(`${id} à ${w} px`, false, o + ' px'); else ok(`${id} à ${w} px`, true); } p.f.style.width = '1280px'; });
  await group('Accessibilité : chaque bouton et champ a un nom', async () => {
    const bad = []; for (const id of ids) { await p.go(id); await W(50); const seen = new Set(), scan = (t) => p.$$('#view button, #view a[href], #view input, #view select, #view textarea').filter((e) => e.offsetParent).forEach((e) => { const n = (e.getAttribute('aria-label') || e.title || e.textContent || e.placeholder || (e.labels && [...e.labels].map((l) => l.textContent).join('')) || '').trim(); if (!n) seen.add(`${id}${t} : ${e.outerHTML.slice(0, 110)}`); }); scan(''); const n = p.$$('#view .tabs button').length; for (let i = 1; i < n; i++) { const b = p.$$('#view .tabs button')[i]; if (!b) break; b.click(); await W(30); scan('/' + i); } bad.push(...seen); } eq('tous nommés', bad, []);
  });
  await group('Sauvegarde complète', async () => { p.win.App.store('journal').set('entries', { '2026-01-01': { text: 'é"<ok>' } }); const b = JSON.parse(JSON.stringify(await p.win.App.backup())), before = { ...localStorage }; wipe(); await p.win.App.restore(b); const e = Object.keys(b.data).filter((k) => localStorage.getItem(k) !== before[k]); eq('tout revient à l\'identique', e, []); });
  eq('aucune erreur dans la console', p.errs, []); wipe(); end();
}
