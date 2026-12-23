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
  await group('Questions des cours : la bonne réponse change de place', async () => {
    const at = []; for (const c of p.win.ECO_CLAUDE.chapters) for (const l of c.lessons) { await p.go('claude/lesson/' + c.id + '/' + l.id); await until(() => p.$$('.cl-qitem').length === l.quiz.length); p.$$('.cl-qitem').forEach((it, i) => at.push([...it.querySelectorAll('[data-oi]')].findIndex((b) => +b.dataset.oi === l.quiz[i].a))); }
    const second = at.filter((x) => x === 1).length / at.length; ok(`leçons Claude, ${at.length} questions : moins de la moitié en deuxième place`, at.length > 60 && second < 0.5 && !at.includes(-1), Math.round(second * 100) + ' %');
    const q = p.win.ECO_CLAUDE.chapters[0].lessons[0].quiz[0], keep = JSON.stringify(q), mix = p.win.App.mix; if (!ok('App.mix existe', !!mix)) return;
    const n = q.o.map(() => 0); let bad = 0; for (let i = 0; i < 2000; i++) { const m = mix(q); if (m.o[m.a] !== q.o[q.a] || new Set(m.o).size !== q.o.length || m.why !== q.why) bad++; n[m.a]++; } ok('mélange équitable, bonne réponse suivie', !bad && n.every((x) => x > 1600 / q.o.length), n.join(' ')); eq('question d\'origine intacte', JSON.stringify(q), keep);
    for (const m of ['trading', 'history']) { const src = await (await fetch(`../js/modules/${m}.js`)).text(); ok(`${m} : questions de cours mélangées`, src.includes('App.mix(') && !src.includes('o: q.o, a: q.a')); }
  });
  await group('Sauvegarde complète', async () => { p.win.App.store('journal').set('entries', { '2026-01-01': { text: 'é"<ok>' } }); const b = JSON.parse(JSON.stringify(await p.win.App.backup())), before = { ...localStorage }; wipe(); await p.win.App.restore(b); const e = Object.keys(b.data).filter((k) => localStorage.getItem(k) !== before[k]); eq('tout revient à l\'identique', e, []); });
  eq('aucune erreur dans la console', p.errs, []); wipe(); end();
}
