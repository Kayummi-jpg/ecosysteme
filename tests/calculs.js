/* Calculs purs : planification, estimation, dates, stockage, fusion entre appareils. */
import { ok, eq, group, end } from './kit.js';
const rng = (s) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
const V = VOCAB, D = 1000;

await group('SM-2', () => {
  let c = V.fresh(D); eq('carte neuve', c, { ef: 2.5, int: 0, reps: 0, lapses: 0, due: D, last: D });
  const ints = []; let d = D; for (let i = 0; i < 5; i++) { c = V.review(c, 4, d); ints.push(c.int); d = c.due; }
  eq('intervalles avec la note 4 : 1, 6, puis ×2,5 arrondi au-dessus', ints, [1, 6, 15, 38, 95]); eq('la note 4 ne change pas la facilité', c.ef, 2.5);
  eq('note 5 : +0,10', V.review(V.fresh(D), 5, D).ef, 2.6); eq('note 3 : −0,14', V.review(V.fresh(D), 3, D).ef, 2.36);
  const f = V.review(c, 1, d); eq('oubli : intervalle 1, suite à zéro, un oubli, facilité gardée', [f.int, f.reps, f.lapses, f.ef, f.due], [1, 0, 1, 2.5, d + 1]);
  eq('après un oubli, la suite repart à 1 puis 6', [V.review(f, 4, d).int, V.review(V.review(f, 4, d), 4, d).int], [1, 6]);
  eq('échec sur une carte jamais sue : pas compté comme oubli', V.review(V.fresh(D), 1, D).lapses, 0);
  let e = V.fresh(D); for (let i = 0; i < 40; i++) e = V.review(e, 3, D); eq('facilité jamais sous 1,3', e.ef, 1.3); ok('intervalle plafonné à dix ans', e.int <= 3650);
  let g = V.fresh(D); for (let i = 0; i < 40; i++) g = V.review(g, 5, D); eq('plafond atteint', g.int, 3650);
  const src = V.fresh(D), copy = JSON.stringify(src); V.review(src, 5, D); eq('la carte d\'origine n\'est pas modifiée', JSON.stringify(src), copy);
  eq('en retard : la prochaine date part d\'aujourd\'hui', V.review(c, 4, d + 50).due, d + 50 + 238);
});
await group('Cartes en texte', () => {
  const c = V.review(V.review(V.fresh(D), 5, D), 3, D + 1); eq('aller-retour', V.unpack(V.pack(c)), c);
  for (const x of [null, undefined, 5, {}, [], '', 'x', '1,2,3', '250,1,1,0,5,NaN', '250,1,1,0,-5,2', '250,1,1,0,5,2,9']) eq('refusé : ' + JSON.stringify(x), V.unpack(x), null);
  eq('facilité abîmée ramenée à 1,3', V.unpack('0,1,1,0,5,2').ef, 1.3);
});
await group('Échantillonnage', () => {
  for (const n of [49663, 50000, 12000, 3000]) { const s = V.strata(n); eq(`tranches de ${n} : sans trou ni recouvrement`, [s[0].from, s[s.length - 1].to, s.every((x, i) => !i || x.from === s[i - 1].to), s.reduce((a, x) => a + x.size, 0)], [0, n, true, n]); }
  for (const t of [60, 120, 200, 400]) for (const size of [5000, 22000, 40000, 49000]) { const p = V.allocate(t, 49663, size); ok(`${t} questions, niveau ${size} : total exact, quatre au moins par tranche`, p.reduce((a, x) => a + x.n, 0) === t && p.every((x) => x.n >= 4)); }
  const p = V.allocate(120, 49663, 22000), s = V.sample(p, rng(7)); eq('bon nombre', s.length, 120); eq('sans doublon', new Set(s.map((x) => x[0])).size, 120);
  ok('chaque rang est dans sa tranche', s.every(([r, h]) => r >= p[h].from && r < p[h].to && Number.isInteger(r))); ok('ordre mélangé', s.some((x, i) => i && x[1] < s[i - 1][1]));
  const hit = new Array(10).fill(0); const r = rng(3); for (let i = 0; i < 3000; i++) V.sample([{ h: 0, from: 0, to: 10, size: 10, n: 3 }], r).forEach((x) => hit[x[0]]++);
  ok('tirage uniforme dans la tranche', hit.every((x) => Math.abs(x - 900) < 120), hit.join(' '));
});
await group('Estimation', () => {
  const N = 49663, all = (v) => V.strata(N).flatMap((s) => Array(10).fill([s.h, v]));
  eq('tout juste', V.estimate(all(1), N, 4).est, N); eq('tout inconnu', V.estimate(all(0), N, 4).est, 0); ok('jamais une marge nulle', V.estimate(all(1), N, 4).margin > 500 && V.estimate(all(0), N, 4).margin > 500);
  ok('tout faux : jamais négatif', V.estimate(all(-1), N, 4).est === 0 && V.estimate(all(-1), N, 4).lo === 0);
  const x = V.strata(N).flatMap((s) => [[s.h, 1], [s.h, -1], [s.h, -1], [s.h, -1]]); eq('au hasard sur quatre choix : zéro', V.estimate(x, N, 4).est, 0);
  eq('calcul à la main : première tranche connue à moitié', V.estimate([[0, 1], [0, 0]], 3000, 4).est, 1500);
  const nul = V.estimate([], N, 4); eq('sans réponse', [nul.est, nul.margin, nul.missing], [0, 0, N]);
  eq('niveau de départ : première tranche sous 85 %', V.frontier(V.strata(N).map((s) => Object.assign(s, { p: s.h < 4 ? 0.95 : 0.5 }))), 14000); eq('niveau de départ : une erreur isolée ne le fait pas reculer', V.frontier(V.strata(N).map((s) => Object.assign(s, { n: 5, p: s.h === 2 ? 0.73 : s.h < 5 ? 1 : 0 }))), 18000); eq('niveau de départ sans tranche', V.frontier([]), 0);
  // 400 personnes simulées, qui devinent parfois : l'estimation doit être juste en moyenne et la marge tenir ses 95 %
  for (const [size, total] of [[22000, 120], [22000, 60], [35000, 120], [38000, 200], [30000, 400]]) {
    const r = rng(size + total); let sum = 0, inside = 0, truth = 0, m = 0; const n = 400, W = 50; for (let i = 0; i < N; i += W) truth += V.guess(i + W / 2, size) * Math.min(W, N - i);
    for (let k = 0; k < n; k++) { const e = V.estimate(V.sample(V.allocate(total, N, 22000), r).map(([rank, h]) => [h, r() < V.guess(rank, size) ? 1 : r() < 0.2 ? (r() < 0.25 ? 1 : -1) : 0]), N, 4); sum += e.est; m += e.margin; if (Math.abs(e.est - truth) <= e.margin) inside++; }
    ok(`niveau ${size}, ${total} mots : sans biais`, Math.abs(sum / n - truth) < 350, `écart moyen ${Math.round(sum / n - truth)}`); ok(`niveau ${size}, ${total} mots : marge tenue`, inside / n >= 0.92, `${Math.round(inside / n * 100)} %, marge ± ${Math.round(m / n)}`);
  }
});
await group('Séance', () => {
  eq('objectif et frein', [V.quota(30, 0, 0), V.quota(30, 12, 0), V.quota(30, 40, 0), V.quota(30, 0, 101), V.quota(30, 0, 201), V.quota(0, 0, 0)], [30, 18, 0, 15, 0, 0]);
  const m = V.interleave([1, 2, 3, 4, 5, 6, 7], ['a', 'b']); eq('mélange complet et dans l\'ordre', m, [1, 2, 3, 'a', 4, 5, 6, 'b', 7]); eq('révisions seules, nouveaux seuls, rien', [V.interleave([1, 2], []), V.interleave([], ['a']), V.interleave([], [])], [[1, 2], ['a'], []]);
  eq('réponse écrite', [V.check('Parapet ', 'parapet'), V.check('parapit', 'parapet'), V.check('paripit', 'parapet'), V.check('cot', 'cat'), V.check('', 'cat'), V.check('half price', 'half-price'), V.check('***', 'cat')], ['ok', 'near', 'ko', 'ko', 'ko', 'ok', 'ko']);
});
await group('FSRS (autres modules)', () => {
  const t = 1.7e12, c = FSRS.review(FSRS.newCard('x'), 3, t); eq('première note 3 : quatre jours', [c.state, Math.round((c.due - t) / 864e5)], ['review', 4]);
  const good = FSRS.review(c, 3, c.due), hard = FSRS.review(c, 2, c.due), easy = FSRS.review(c, 4, c.due), bad = FSRS.review(c, 1, c.due); ok('difficile < bien < facile', hard.due < good.due && good.due < easy.due); ok('oubli : stabilité réduite, retour dans la minute', bad.S < c.S && bad.due - c.due === 60000 && bad.lapses === 1);
  let k = c; for (let i = 0; i < 60; i++) k = FSRS.review(k, [1, 2, 3, 4][i % 4], k.due); ok('soixante révisions : valeurs finies', Number.isFinite(k.S) && k.S > 0 && k.D >= 1 && k.D <= 10);
});
await group('Stockage et dates', () => {
  const S = App.store('essai'); S.set('a', { x: 1 }); eq('écrire puis lire', S.get('a', {}), { x: 1 }); localStorage.setItem('eco:essai:a', '{oops'); eq('texte abîmé : valeur par défaut', S.get('a', { d: 1 }), { d: 1 }); localStorage.setItem('eco:essai:a', '[1]'); eq('mauvais type : valeur par défaut', S.get('a', {}), {});
  S.set('p', { n: 1 }); S.peek('p', {}); S.set('p', { n: 2 }); eq('lecture rapide à jour après écriture', S.peek('p', {}), { n: 2 });
  S.set('b', 'garde'); const save = App.exportAll(); S.set('b', 'autre'); S.set('c', 1); App.importAll(save); eq('sauvegarde puis restauration', [S.get('b', ''), S.get('c', null)], ['garde', null]);
  let err = 0; for (const x of [null, {}, { app: 'autre', data: {} }]) try { App.importAll(x); } catch (e) { err++; } eq('fichier étranger refusé, données intactes', [err, S.get('b', '')], [3, 'garde']);
  eq('jours : passage à l\'heure d\'été et année bissextile', [App.dayNumber(new Date(2024, 0, 1)), App.dayNumber(new Date(2024, 2, 1)) - App.dayNumber(new Date(2024, 1, 28)), App.dayNumber(new Date(2026, 2, 30)) - App.dayNumber(new Date(2026, 2, 28))], [0, 2, 2]);
  eq('clé de date', App.dateKey(App.parseKey('2026-12-31')), '2026-12-31');
});
await group('Synchronisation : fusion', () => {
  const m = EcoSync._merge3; eq('deux ajouts gardés', Object.entries(m({}, { a: '1' }, { b: '2' }, true)).sort(), [['a', '1'], ['b', '2']]); eq('même carte modifiée des deux côtés : une version entière', [m({ a: 'x' }, { a: 'y' }, { a: 'z' }, true), m({ a: 'x' }, { a: 'y' }, { a: 'z' }, false)], [{ a: 'y' }, { a: 'z' }]);
  eq('suppression d\'un côté', m({ a: 1, b: 2 }, { b: 2 }, { a: 1, b: 2 }, true), { b: 2 }); eq('listes à identifiants', m([{ id: 1, v: 0 }], [{ id: 1, v: 1 }], [{ id: 1, v: 0 }, { id: 2 }], true), [{ id: 1, v: 1 }, { id: 2 }]);
});
end();
