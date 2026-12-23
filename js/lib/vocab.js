/* =====================================================================
   VOCABULAIRE — calculs du module « Vocabulaire anglais », sans affichage
   ---------------------------------------------------------------------
   1. SM-2 (Wozniak, 1987) : planification des révisions.
   2. Test de niveau : tirage aléatoire stratifié par rang de fréquence,
      estimation de la taille du vocabulaire et marge d'erreur à 95 %.
   Une carte tient dans un court texte « facilité×100,intervalle,suite,oublis,échéance,vue »
   (jours comptés par App.dayNumber) : 20 000 cartes ≈ 700 Ko, et la synchro
   entre appareils prend toujours la carte entière, jamais un mélange de deux.
   ===================================================================== */
(function () {
  'use strict';

  /* ---------- SM-2 ---------- */
  const EF0 = 2.5, EF_MIN = 1.3, MAX_INT = 3650, MATURE = 21;
  const fresh = (day) => ({ ef: EF0, int: 0, reps: 0, lapses: 0, due: day, last: day });
  const pack = (c) => [Math.round(c.ef * 100), c.int, c.reps, c.lapses, c.due, c.last].join(',');
  /** Carte lue, ou null si le texte est abîmé. */
  function unpack(s) {
    if (typeof s !== 'string' || !/^\d+(,\d+){5}$/.test(s)) return null;
    const [ef, int, reps, lapses, due, last] = s.split(',').map(Number);
    return { ef: Math.max(EF_MIN, ef / 100), int, reps, lapses, due, last };
  }
  /** Note q de 0 à 5. Moins de 3 = oublié : la suite repart de zéro, la facilité ne change pas (règle 6 de SM-2). */
  function review(card, q, day) {
    const c = Object.assign({}, card, { last: day });
    if (q < 3) { if (c.reps > 0) c.lapses++; c.reps = 0; c.int = 1; } else {
      c.reps++;
      c.int = c.reps === 1 ? 1 : c.reps === 2 ? 6 : Math.min(MAX_INT, Math.ceil(+(c.int * c.ef).toFixed(6)));
      c.ef = Math.max(EF_MIN, +(c.ef + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)).toFixed(2));
    }
    c.due = day + c.int; return c;
  }

  /* ---------- Test de niveau ---------- */
  /** Bornes des tranches de fréquence, en rangs (le mot le plus courant a le rang 0). */
  const BOUNDS = [0, 3000, 6000, 10000, 14000, 18000, 22000, 26000, 30000, 35000, 40000, 50000];
  const strata = (n) => BOUNDS.filter((b) => b < n).map((from, h) => ({ h, from, to: Math.min(n, BOUNDS[h + 1] || n) })).map((s) => Object.assign(s, { size: s.to - s.from }));
  /** Part des mots sans doute connus à un rang donné, pour un vocabulaire supposé de `size` mots. */
  const guess = (rank, size) => 1 / (1 + Math.exp((rank - size) / 6000));
  /** Répartition des questions (Neyman) : plus de tirages là où l'incertitude pèse le plus, quatre au moins partout. */
  function allocate(total, n, size) {
    const st = strata(n), w = st.map((s) => { const p = guess((s.from + s.to) / 2, size); return s.size * Math.sqrt(Math.max(0.02, p * (1 - p))); }), sum = w.reduce((a, b) => a + b, 0);
    const min = 4, out = w.map((x) => Math.max(min, Math.floor(total * x / sum)));
    const order = w.map((x, i) => i).sort((a, b) => w[b] - w[a]); let gap = total - out.reduce((a, b) => a + b, 0);
    for (let i = 0, g = 0; gap && g < 10000; g++, i = (i + 1) % order.length) { const k = order[i], d = Math.sign(gap); if (d < 0 && out[k] <= min) continue; out[k] += d; gap -= d; }
    return st.map((s, i) => Object.assign(s, { n: Math.min(s.size, out[i]) }));
  }
  /** Rangs tirés au hasard, sans remise, dans chaque tranche, puis mélangés : [[rang, tranche], …]. */
  function sample(plan, rnd) {
    rnd = rnd || Math.random; const out = [];
    plan.forEach((s) => { const seen = new Set(); while (seen.size < s.n) seen.add(s.from + Math.floor(rnd() * s.size)); seen.forEach((r) => out.push([r, s.h])); });
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }
  /** Réponses [tranche, 1 juste | 0 inconnu | -1 faux]. Une réponse fausse retire 1/(choix − 1) point :
      répondre au hasard ne rapporte donc rien en moyenne. */
  function estimate(answers, n, choices) {
    const pen = 1 / ((choices || 4) - 1); let est = 0, vari = 0, missing = 0; const parts = [];
    strata(n).forEach((s) => {
      const a = answers.filter((x) => x[0] === s.h).map((x) => x[1]), m = a.length;
      if (!m) { missing += s.size; parts.push(Object.assign(s, { n: 0, p: null })); return; }
      const v = a.map((x) => x < 0 ? -pen : x), p = v.reduce((x, y) => x + y, 0) / m, k = a.filter((x) => x > 0).length;
      const soft = (k + 1) / (m + 2), sv = m > 1 ? v.reduce((x, y) => x + (y - p) * (y - p), 0) / (m - 1) : 0; // tranche « tout juste » ou « tout faux » : jamais une certitude
      est += s.size * p; vari += s.size * s.size * Math.max(sv, soft * (1 - soft)) / m * (1 - m / s.size);
      parts.push(Object.assign(s, { n: m, p: Math.min(1, Math.max(0, p)) }));
    });
    est = Math.round(Math.min(n, Math.max(0, est))); const margin = Math.round(1.96 * Math.sqrt(vari));
    return { est, margin, lo: Math.max(0, est - margin), hi: Math.min(n, est + margin), parts, missing };
  }
  /** Premier rang où il reste vraiment à apprendre : tranche connue à moins de 85 %, confirmée par la suivante
      (moins de 80 % à elles deux). Une seule erreur dans une tranche de quatre questions ne suffit donc pas. */
  function frontier(parts) {
    const l = parts.filter((x) => x.p !== null), w = (x) => x.n || 1;
    const s = l.find((x, i) => { const y = l[i + 1] || x; return x.p < 0.85 && (x.p * w(x) + y.p * w(y)) / (w(x) + w(y)) < 0.8; });
    return s ? s.from : l.length ? l[l.length - 1].from : 0;
  }

  /* ---------- Séance ---------- */
  /** Nouveaux mots permis aujourd'hui : l'objectif, freiné quand les révisions en retard s'accumulent. */
  function quota(goal, doneToday, overdue) {
    const left = Math.max(0, goal - doneToday);
    return overdue > 200 ? 0 : overdue > 100 ? Math.ceil(left / 2) : left;
  }
  /** Un nouveau mot toutes les trois révisions environ ; ce qui reste est mis à la fin. */
  function interleave(due, news) {
    const out = [], a = due.slice(), b = news.slice(), every = b.length ? Math.max(1, Math.min(3, Math.floor(a.length / b.length))) : 1;
    while (a.length || b.length) { out.push(...a.splice(0, every)); if (b.length) out.push(b.shift()); }
    return out;
  }
  /** Distance d'édition, pour reconnaître une simple faute de frappe. */
  function lev(a, b) {
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const cur = [i]; for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
    return prev[b.length];
  }
  /** Réponse écrite : 'ok', 'near' (une lettre d'écart sur un mot de six lettres ou plus) ou 'ko'. */
  function check(typed, word) {
    const n = (s) => String(s).toLowerCase().replace(/[^a-z]/g, ''), a = n(typed), b = n(word);
    if (!a) return 'ko'; return a === b ? 'ok' : b.length >= 6 && lev(a, b) === 1 ? 'near' : 'ko';
  }

  window.VOCAB = { fresh, pack, unpack, review, strata, allocate, sample, estimate, frontier, quota, interleave, check, lev, guess, MATURE, EF_MIN };
})();
