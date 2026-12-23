/* Contenus des cours et de la culture générale : questions répondables, renvois valides, dates et pays cohérents. */
import { ok, eq, group, end } from './kit.js';
const say = (name, L) => ok(name, !L.length, L.length ? `${L.length} : ${L.slice(0, 8).join(' | ')}` : ''), txt = (x) => typeof x === 'string' && x.trim().length > 0, dup = (L) => { const s = new Set(); return L.filter((x) => s.has(x) || !s.add(x)); };
const norm = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim();
/* Un cours : identifiants uniques (la progression en dépend), corps HTML refermé, questions à une seule bonne réponse */
const quizzes = (list) => { const bad = []; let n = 0, first = 0; for (const [id, quiz] of list) (quiz || []).forEach((q, i) => { n++; if (q.a === 0) first++; const at = `${id}#${i}`;
  if (!txt(q.q) || !txt(q.why)) bad.push(at + ' sans question ou sans explication'); else if (!Array.isArray(q.o) || q.o.length < 2 || !q.o.every(txt)) bad.push(at + ' choix absents'); else if (!Number.isInteger(q.a) || q.a < 0 || q.a >= q.o.length) bad.push(at + ' bonne réponse absente'); else if (dup(q.o.map(norm)).length) bad.push(at + ' choix en double'); });
  return { bad, n, first }; };
const html = (list) => list.filter(([, b]) => { if (!txt(b)) return true; for (const t of ['p', 'b', 'ul', 'li', 'div', 'pre', 'code', 'table', 'tr', 'td', 'h3', 'h4', 'i']) if ((b.match(new RegExp(`<${t}[\\s>]`, 'g')) || []).length !== (b.match(new RegExp(`</${t}>`, 'g')) || []).length) return true; return /undefined|NaN|\[object/.test(b.replace(/<(pre|code)[\s\S]*?<\/\1>/g, '')); }).map(([id]) => id);
const course = (name, list) => group(name, () => { say('identifiants uniques', dup(list.map((x) => x[0]))); say('textes présents et balises refermées', html(list.map(([id, l]) => [id, l.body]))); const r = quizzes(list.map(([id, l]) => [id, l.quiz])); say(`${r.n} questions répondables, une seule bonne réponse`, r.bad); say('chaque leçon a des questions', list.filter(([, l]) => !(l.quiz || []).length).map((x) => x[0])); });

const claude = ECO_CLAUDE.chapters.flatMap((c) => c.lessons.map((l) => [c.id + '/' + l.id, l]));
await course('Cours Claude', claude);
await group('Cartes du cours Claude', () => say('recto et verso présents', claude.flatMap(([id, l]) => (l.cards || []).filter((c) => !txt(c[0]) || !txt(c[1])).map(() => id))));
await course('Cours de trading', ECO_TRADING.chapters.map((c) => [c.id, c]));
await group('Glossaire de trading', () => { const g = ECO_TRADING.glossary; say('terme et définition', g.filter((x) => !txt(x[0]) || !txt(x[1])).map(String)); say('termes sans doublon', dup(g.map((x) => norm(x[0])))); say('définitions sans doublon (quatre choix possibles)', dup(g.map((x) => norm(x[1])))); });
await course('Histoire du XIXe siècle', ECO_H19.chapters.map((c) => [c.id, c]));
await group('Frise et personnages', () => {
  const ids = new Set(ECO_H19.chapters.map((c) => c.id)); say('dates entre 1780 et 1920', ECO_H19.events.filter((e) => !(e[0] >= 1780 && e[0] <= 1920) || !txt(e[1])).map(String)); say('chapitres existants', ECO_H19.events.filter((e) => e[3] && !ids.has(e[3])).concat(ECO_H19.people.filter((p) => p[4] && !ids.has(p[4]))).map(String)); say('évènements sans doublon', dup(ECO_H19.events.map((e) => e[0] + norm(e[1])))); say('personnages sans doublon', dup(ECO_H19.people.map((p) => norm(p[0]))));
  say('naissance avant la mort', ECO_H19.people.concat(ECO_PEOPLE.map((p) => [p[1], p[2]])).filter((p) => { const m = String(p[1]).match(/(\d{3,4})\D+(\d{3,4})/); return m && (+m[1] >= +m[2] || m[2] - m[1] > 115); }).map((p) => p[0] + ' ' + p[1]));
});
await group('Géographie', () => {
  const C = ECO_COUNTRIES, code = new Set(C.map((c) => c[0])), info = ECO_GEO.info; eq('197 pays', C.length, 197); say('codes sans doublon', dup(C.map((c) => c[0])).concat(dup(C.map((c) => c[1])), dup(C.map((c) => c[2])))); say('nom, capitale, continent', C.filter((c) => !/^[a-z]{2}$/.test(c[0]) || (!/^\d{3}$/.test(c[1]) && c[0] !== 'xk') || !txt(c[2]) || !txt(c[3]) || !txt(c[4])).map(String)); eq('continents', [...new Set(C.map((c) => c[4]))].length <= 7, true);
  say('fiche pour chaque pays', [...code].filter((c) => !info[c])); say('population et superficie plausibles', Object.entries(info).filter(([, v]) => !(v[0] > 0 && v[0] < 1.6e9 && v[1] > 0 && v[1] < 1.72e7)).map(([k, v]) => k + ' ' + v.slice(0, 2)));
  say('frontières réciproques', Object.entries(info).flatMap(([k, v]) => (v[4] || []).filter((n) => info[n] && !(info[n][4] || []).includes(k)).map((n) => `${k}→${n}`))); say('lieux : type, nom, valeur', ECO_GEO.places.filter((p) => !txt(p[0]) || !txt(p[1]) || p[3] !== undefined && p[3] !== null && p[0] !== 'une' && !(p[3] > 0)).map(String)); say('sommets sous 8 850 m, fleuves sous 7 200 km', ECO_GEO.places.filter((p) => p[0] === 'mon' && p[3] > 8850 || p[0] === 'riv' && p[3] > 7200).map(String));
});
await group('Le fait du jour et le mot du jour', () => {
  const F = ECO_FACTS; say('catégorie et texte', F.filter((f) => !f || !txt(f[0]) || !txt(f[1])).map(String)); say('faits sans doublon', dup(F.map((f) => norm(f[1])))); ok('nombre de faits', F.length > 300, String(F.length));
});
await group('Langues', () => { for (const [k, L] of Object.entries(ECO_LANGS)) { const bad = []; const walk = (x, at) => { if (Array.isArray(x)) x.forEach((y, i) => walk(y, at + '[' + i + ']')); else if (x && typeof x === 'object') Object.entries(x).forEach(([a, b]) => walk(b, at + '.' + a)); else if (x === undefined || typeof x === 'number' && !Number.isFinite(x) || typeof x === 'string' && /\uFFFD|undefined|\[object/.test(x)) bad.push(at); }; walk(L, k); say(`${k} : aucun texte abîmé`, bad); } });
end();
