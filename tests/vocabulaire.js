/* Le module de vocabulaire dans la vraie application : données, test de niveau, séances, sauvegarde, rechargement. */
import { ok, eq, group, end } from './kit.js';
import { open, until, wipe, safe, W, broken } from './cadre.js';
if (safe()) {
  const get = (k, d) => JSON.parse(localStorage.getItem('eco:vocab:' + k) || JSON.stringify(d)), set = (k, v) => localStorage.setItem('eco:vocab:' + k, JSON.stringify(v));
  let p = await open('vocab'); await until(() => p.$('#v-go')); const A = () => p.win.App.vocab, V = p.win.VOCAB, N = A().size(), today = () => p.win.App.dayNumber(new Date(Date.now() - 4 * 36e5));
  const term = () => p.$('.lesson-box .ex-term')?.childNodes[0].textContent.trim();

  await group('Liste de mots', () => {
    const words = new Set(), bad = [], noEx = [], noFr = []; for (let r = 0; r < N; r++) { const e = A().entry(r); words.add(e.w); if (!/^[a-z][a-z' .-]*$/.test(e.w) || !'nvar'.includes(e.pos) || !e.pos || !/^\d\d$/.test(e.lex) || e.def.length < 3) bad.push(e.w); if (!/^["'A-Z0-9].*[.!?]["')]*$/.test(e.ex)) noEx.push(e.w); if (!/^[a-zàâäæçéèêëîïôœùûüA-ZÉÀÂÊŒ0-9(].*[^\s;,]$/.test(e.fr) || e.fr.length > 95 || /[`|]/.test(e.fr)) noFr.push(e.w); }
    ok('plus de 45 000 mots', N > 45000, String(N)); eq('aucun doublon', words.size, N); eq('lignes bien formées', bad.slice(0, 10), []); eq('chaque mot a une phrase d\'exemple complète', noEx.slice(0, 10), []); eq('chaque mot a une traduction', noFr.slice(0, 10), []);
    eq('traductions rangées en face du bon mot', ['goalie', 'mahogany', 'zeppelin', 'chess'].map((w) => A().find(w)?.fr).map((x, i) => [/gardien de but/, /acajou/, /zeppelin/i, /échecs/][i].test(x || '')), [true, true, true, true]);
    eq('l\'indice français ne donne pas la réponse', ['taconite', 'goalie'].map((w) => A().frHint(A().find(w))), ['', 'gardien de but']);
    eq('« constructor » n\'est pas pris pour une carte', [A().find('constructor')?.w, A().find('absent-xyz')], ['constructor', null]);
  });
  await group('Questions du test : une seule bonne réponse', () => {
    const bad = []; let n = 0; for (let r = 3; r < N; r += 37) { const o = A().options(r), e = A().entry(r); n++; if (o.length !== 4 || o.filter((x) => x.ok).length !== 1 || new Set(o.map((x) => x.t)).size !== 4 || o.some((x) => !x.ok && e.syn.some((s) => A().find(s) && A().mask(A().find(s).def, s) === x.t))) bad.push(e.w); if (JSON.stringify(o) !== JSON.stringify(A().options(r))) bad.push(e.w + ' instable'); }
    const poor = [], leak = []; let m = 0; for (let r = 5; r < N; r += 23) { const e = A().entry(r), t = A().options(r).find((x) => x.ok).t; m++; if (!(t.match(/[a-z]{3,}/gi) || []).some((x) => !/^(the|and|manner|way|with|for|relating)$/i.test(x))) poor.push(e.w); if (new RegExp('\\b' + e.w.replace(/[^a-z]/g, '.') + '\\b', 'i').test(t)) leak.push(e.w); }
    ok(`${m} définitions assez claires pour répondre`, poor.length / m < 0.002, `${poor.length} : ${poor.slice(0, 8).join(', ')}`); eq('aucune ne contient le mot', leak, []); const g = A().gloss(A().find('explicitly')); ok('« in an explicit manner » est complété', g.length > 30, g);
    eq(`${n} questions vérifiées`, bad, []); const pos = [0, 0, 0, 0]; for (let r = 0; r < 4000; r++) pos[A().options(r).findIndex((x) => x.ok)]++; ok('la bonne réponse est aussi souvent à chaque place', pos.every((x) => x > 850 && x < 1150), pos.join(' '));
    eq('le mot est caché dans sa définition', A().mask('in an amusing manner; amusingly', 'amusingly'), 'in an ____ manner; ____');
  });
  await group('Test de niveau de bout en bout', async () => {
    await p.click('[data-t=test]'); await p.click('[data-n="60"]'); let run = JSON.parse(get('run', '')); eq('soixante questions', run.items.length, 60);
    const known = (r) => r < 18000; let k = 0;
    const answer = async () => { run = JSON.parse(get('run', '')); const r = run.items[run.ans.length][0], n = run.ans.length; if (!known(r)) await p.click('#t-no'); else { await p.click('#t-yes'); const i = A().options(r).findIndex((x) => x.ok); if (k++ % 2) p.key(String(i + 1)); else await p.click(`.quiz-opt[data-k="${i}"]`); } await W(1); return n; };
    for (let i = 0; i < 20; i++) await answer(); const before = get('run', ''); await p.reload(); A(); await until(() => p.$('#t-go') || p.$('#v-go')); if (!p.$('#t-go')) await p.click('[data-t=test]'); await p.click('#t-go'); eq('rechargé au milieu : même question', [get('run', ''), p.$('.lesson-top .small').textContent], [before, '21/60']);
    const r = JSON.parse(before).items[20][0]; if (known(r)) { await p.click('#t-yes'); await p.click(`.quiz-opt[data-k="${A().options(r).findIndex((x) => !x.ok)}"]`); } else { await p.click('#t-yes'); await p.click(`.quiz-opt[data-k="${A().options(r).findIndex((x) => !x.ok)}"]`); }
    eq('mauvaise définition : comptée fausse', JSON.parse(get('run', '')).ans[20], -1); for (let i = 21; i < 60; i++) await answer();
    const t = get('tests', [])[0]; ok('estimation proche du niveau simulé (18 000)', Math.abs(t.est - 18000) <= t.margin && t.margin > 500, `${t.est} ± ${t.margin}`); eq('test en cours effacé, un seul résultat', [localStorage.getItem('eco:vocab:run'), get('tests', []).length], [null, 1]);
    ok('résultat affiché avec sa marge', /mots[\s\S]*±/.test(p.text())); ok('départ des nouveaux mots placé au niveau trouvé', A().startRank() >= 10000 && A().startRank() <= 18000, String(A().startRank())); await p.click('#t-miss'); eq('mots manqués ajoutés', Object.keys(get('wish', {})).length, t.missed.length);
  });
  await group('Première séance', async () => {
    await p.click('[data-t=today]'); await p.click('#v-go'); const w1 = term(); ok('les mots manqués au test passent d\'abord', w1 in get('wish', {}), w1);
    await p.click('#v-no'); ok('définition montrée', p.text().includes(A().find(w1).def)); await p.click('#v-learn'); eq('carte créée, due aujourd\'hui', V.unpack(get('cards', {})[w1]).due, today()); ok('retiré de la liste d\'attente', !(w1 in get('wish', {})));
    const w2 = term(); await p.click('#v-yes'); await p.click('#v-known'); eq('déjà connu : rangé à part, sans compter dans l\'objectif', [w2 in get('known', {}), Object.values(get('log', {}))[0].n, Object.values(get('log', {}))[0].k], [true, 1, 1]);
    for (let i = 0; i < 8 && term() !== w1; i++) { await p.click('#v-no'); await p.click('#v-learn'); } eq('le mot appris revient dans la séance', term(), w1);
    await p.click('#v-show'); await p.click('[data-q="1"]'); const c1 = get('cards', {})[w1]; eq('oublié : demain', V.unpack(c1).due, today() + 1); let seen = false; for (let i = 0; i < 12; i++) { if (term() === w1) { seen = true; break; } if (p.$('#v-show')) { await p.click('#v-show'); await p.click('[data-q="4"]'); } else { await p.click('#v-no'); await p.click('#v-learn'); } }
    ok('raté : redemandé dans la même séance', seen); await p.click('#v-show'); await p.click('[data-q="5"]'); eq('la seconde réponse ne change pas la planification', get('cards', {})[w1], c1);
    const cards = get('cards', {}), log = get('log', {}); await p.reload(); await until(() => p.$('#v-go')); eq('rechargé en pleine séance : rien de perdu', [get('cards', {}), get('log', {})], [cards, log]);
    let n = 0; await p.click('#v-go'); for (; n < 400; n++) { if (p.$('#v-back')) { if (p.$('#v-again')) { await p.click('#v-again'); continue; } break; } if (p.$('#v-show')) { await p.click('#v-show'); await p.click('[data-q="4"]'); } else { await p.click('#v-no'); await p.click('#v-learn'); } }
    ok('la séance se termine', n < 400, n + ' étapes'); const l = Object.values(get('log', {}))[0]; eq('objectif de 30 atteint, jamais dépassé', l.n, 30); await p.click('#v-back'); ok('fin affichée, dix mots de plus proposés', /Séance terminée/.test(p.text()) && p.$('#v-more')); eq('trente cartes', Object.keys(get('cards', {})).length, 30);
  });
  await group('Révision écrite et clavier', async () => {
    const d = today(), w = 'parapet'; set('cards', { [w]: `250,6,2,0,${d},${d - 6}`, constructor: `250,30,4,0,${d + 9},${d - 6}` }); set('prefs', { goal: 0 }); await p.go('dashboard'); await p.go('vocab/today'); await p.click('#v-go'); const inp = await until(() => p.$('#v-in')); ok('le mot n\'est pas montré avant la réponse', !p.text().toLowerCase().includes(w)); inp.value = 'parapit'; await p.click('#v-ok'); ok('une faute : presque juste', /Presque/.test(p.text()));
    await p.click('#v-next'); const c = V.unpack(get('cards', {})[w]); eq('note 3 : 6 × 2,5 = 15 jours, facilité 2,36', [c.int, c.ef], [15, 2.36]); const i2 = await until(() => p.$('#v-in')); i2.value = 'parapet'; await p.click('#v-ok'); await p.click('#v-next'); ok('terminé', p.$('#v-back')); eq('« constructor » suivi comme les autres', A().counts().mature, 1);
    set('cards', { [w]: `250,1,1,0,${d},${d - 1}` }); await p.click('#v-back'); await p.click('#v-go'); p.key('Enter'); await W(10); p.key('3'); await W(10); eq('au clavier : Entrée puis 3', V.unpack(get('cards', {})[w]).int, 6);
    set('cards', { [w]: `250,1,1,0,${d},${d - 1}` }); await p.click('#v-back'); await p.click('#v-go'); await p.click('#v-show'); const b = p.$('[data-q="4"]'); b.click(); b.click(); await W(20); eq('double clic : une seule révision', V.unpack(get('cards', {})[w]).reps, 2);
  });
  await group('Retard : frein sur les nouveaux mots', async () => {
    const d = today(), cs = {}; for (let r = 20000; r < 20250; r++) cs[A().entry(r).w] = `250,3,2,0,${d - 2},${d - 5}`; set('cards', cs); set('log', {}); set('prefs', {}); await p.go('dashboard'); await p.go('vocab/today'); ok('expliqué', /pas de nouveaux mots/.test(p.text())); ok('aucun nouveau dans la file', A().buildQueue().queue.every((x) => x.kind === 'rev'));
  });
  await group('Choix des nouveaux mots', async () => {
    set('cards', {}); set('known', {}); set('wish', {}); set('prefs', { start: 20000, themes: ['food'] }); const l = A().pickNew(20); eq('vingt mots, sans doublon', new Set(l).size, 20); ok('thème respecté, au-delà du rang choisi', l.every((w) => ['13', '34'].includes(A().find(w).lex) && A().find(w).r >= 20000), l.slice(0, 5).join(', '));
    set('known', Object.fromEntries(l.map((w) => [w, 1]))); ok('jamais un mot déjà connu', A().pickNew(20).every((w) => !l.includes(w))); eq('zéro demandé', A().pickNew(0), []);
  });
  await group('Progrès et exploration', async () => {
    const T = (date, est, margin) => ({ id: date, at: Date.parse(date), date, est, margin, n: 120, front: 14000, parts: [[0, 3000, 1]], missed: [] }); set('tests', [T('2026-10-01', 22000, 1800), T('2026-11-15', 24100, 1750), T('2026-12-20', 25600, 1700)]); await p.go('dashboard'); await p.go('vocab/progress'); await until(() => p.$('.vc-chart')); eq('trois points sur la courbe', p.$$('.vc-chart circle').length, 3); ok('tableau équivalent', p.$$('details tbody tr').length === 3); ok('rien d\'incohérent', !broken(p.text()), broken(p.text()));
    await p.click('[data-t=explore]'); const q = p.$('#x-q'); q.value = 'parap'; q.dispatchEvent(new p.win.Event('input', { bubbles: true })); await W(200); ok('recherche', p.$$('.vc-row b').some((x) => x.textContent === 'parapet'));
    q.value = 'Gardien de b'; q.dispatchEvent(new p.win.Event('input', { bubbles: true })); await W(500); ok('recherche par la traduction', p.$$('.vc-row b').some((x) => x.textContent === 'goalie'));
    q.value = 'oeuf'; q.dispatchEvent(new p.win.Event('input', { bubbles: true })); await W(300); ok('recherche sans accents ni ligature', p.$$('.vc-row b').some((x) => x.textContent === 'egg'));
    q.value = 'parap'; q.dispatchEvent(new p.win.Event('input', { bubbles: true })); await W(200); await p.click(p.$$('.vc-row').find((x) => x.querySelector('b').textContent === 'parapet')); await p.click('#x-wish'); ok('ajout depuis l\'explorateur', 'parapet' in get('wish', {})); await until(() => !p.$('.modal-wrap'));
    q.value = 'zzzz<b>'; q.dispatchEvent(new p.win.Event('input', { bubbles: true })); await W(200); ok('aucun résultat : dit clairement', /Aucun mot/.test(p.text())); q.value = ''; q.dispatchEvent(new p.win.Event('input', { bubbles: true })); await W(150); const st = p.$('#x-st'); st.value = 'wish'; st.dispatchEvent(new p.win.Event('change')); eq('filtre par état', p.$$('.vc-row').length, 1); st.value = ''; st.dispatchEvent(new p.win.Event('change'));
  });
  await group('Affichage : téléphone, tablette, sombre', async () => {
    for (const w of [340, 390, 820]) for (const t of ['today', 'test', 'progress', 'explore']) { p.f.style.width = w + 'px'; await p.go('dashboard'); await p.go('vocab/' + t); await W(30); ok(`${w} px, ${t} : pas de débordement`, p.over() <= 0, String(p.over())); }
    p.f.style.width = '340px'; localStorage.setItem('eco:core:theme', '"dark"'); set('cards', {}); set('prefs', {}); await p.reload(); await p.go('vocab/today'); await p.click('#v-go'); ok('séance en mode sombre à 340 px', p.over() <= 0); await p.click('#v-no'); ok('fiche à 340 px', p.over() <= 0); p.f.style.width = '1280px';
  });
  await group('Liste impossible à charger', async () => {
    const q = await open('dashboard'); q.win.App.lazyData({ vocab: ['data/absent.js'] }); await q.go('vocab'); await until(() => q.$('#v-retry')); ok('message et bouton', /pas pu être chargée/.test(q.text())); q.win.App.lazyData({ vocab: [1, 2, 3, 4, 5].map((i) => `data/vocab-${i}.js`) }); await q.click('#v-retry'); ok('réessayer suffit', await until(() => q.$('#v-go'))); q.close();
  });
  await group('Vingt mille cartes', async () => {
    const cs = {}, d = today(); for (let r = 0; r < 20000; r++) cs[A().entry(r).w] = `250,40,6,1,${d + r % 60 + 1},${d - 3}`; set('cards', cs); localStorage.setItem('eco:vocab:known', '{}'); await p.go('dashboard'); await W(100); const t = performance.now(); await p.go('vocab/today'); const ms = performance.now() - t; ok('page affichée en moins de 300 ms', ms < 300, Math.round(ms) + ' ms'); ok('taille raisonnable', localStorage.getItem('eco:vocab:cards').length < 1e6, Math.round(localStorage.getItem('eco:vocab:cards').length / 1024) + ' Ko');
    const t2 = performance.now(); p.win.App.store('vocab').update('cards', {}, (o) => { o.know = '250,1,1,0,1,1'; return o; }); ok('une réponse enregistrée en moins de 100 ms', performance.now() - t2 < 100, Math.round(performance.now() - t2) + ' ms');
  });
  eq('aucune erreur dans la console', p.errs, []); wipe(); end();
}
