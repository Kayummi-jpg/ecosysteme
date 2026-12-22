/* =====================================================================
   FSRS — Free Spaced Repetition Scheduler (v4.5, paramètres par défaut)
   ---------------------------------------------------------------------
   Modèle de mémoire « DSR » :
     D = difficulté (1..10)
     S = stabilité (jours pour que la probabilité de rappel tombe à 90 %)
     R = retrievability = probabilité de se souvenir maintenant
   Courbe de l'oubli (loi de puissance, mieux ajustée que l'exponentielle
   d'Ebbinghaus sur des millions de révisions réelles) :
     R(t, S) = (1 + F · t / S) ^ C      avec F = 19/81, C = -0.5
   Notes : 1 = Oublié, 2 = Difficile, 3 = Bien, 4 = Facile
   ===================================================================== */
(function () {
  'use strict';
  const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
  const DECAY = -0.5;
  const FACTOR = 19 / 81;
  const DAY = 86400000;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  const retrievability = (elapsedDays, S) => Math.pow(1 + FACTOR * elapsedDays / S, DECAY);
  const intervalFor = (S, desired) => Math.max(1, Math.round(S / FACTOR * (Math.pow(desired, 1 / DECAY) - 1)));
  const initStability = (g) => Math.max(W[g - 1], 0.1);
  const initDifficulty = (g) => clamp(W[4] - (g - 3) * W[5], 1, 10);
  function nextDifficulty(D, g) {
    const d = D - W[6] * (g - 3);
    return clamp(W[7] * initDifficulty(3) + (1 - W[7]) * d, 1, 10); // retour vers la moyenne
  }
  function recallStability(D, S, R, g) {
    const hard = g === 2 ? W[15] : 1, easy = g === 4 ? W[16] : 1;
    return S * (Math.exp(W[8]) * (11 - D) * Math.pow(S, -W[9]) * (Math.exp(W[10] * (1 - R)) - 1) * hard * easy + 1);
  }
  function forgetStability(D, S, R) {
    return Math.min(S, W[11] * Math.pow(D, -W[12]) * (Math.pow(S + 1, W[13]) - 1) * Math.exp(W[14] * (1 - R)));
  }

  /** Nouvelle carte (jamais vue). */
  function newCard(id) { return { id, state: 'new', D: 0, S: 0, reps: 0, lapses: 0, last: 0, due: 0 }; }

  /**
   * Applique une note à une carte et renvoie une NOUVELLE carte.
   * Les erreurs (note 1) ou cartes en apprentissage reviennent dans la session
   * (due dans 1 à 10 minutes), les autres sont planifiées en jours.
   */
  function review(card, grade, now, desired) {
    now = now || Date.now(); desired = desired || 0.9;
    const c = Object.assign({}, card);
    if (c.state === 'new' || !c.S) {
      c.D = initDifficulty(grade);
      c.S = initStability(grade);
    } else {
      const elapsed = Math.max(0, (now - c.last) / DAY);
      const R = retrievability(elapsed, c.S);
      c.D = nextDifficulty(c.D, grade);
      c.S = grade === 1 ? forgetStability(c.D, c.S, R) : recallStability(c.D, c.S, R, grade);
    }
    c.D = +c.D.toFixed(2); c.S = +c.S.toFixed(3); // précision suffisante, stockage allégé
    c.reps += 1;
    c.last = now;
    if (grade === 1) {
      c.lapses += card.state === 'review' ? 1 : 0;
      c.state = 'learning';
      c.due = now + 60 * 1000;            // à revoir dans 1 minute
    } else if (grade === 2 && c.state !== 'review') {
      c.state = 'learning';
      c.due = now + 6 * 60 * 1000;        // 6 minutes
    } else {
      c.state = 'review';
      c.due = now + intervalFor(c.S, desired) * DAY;
    }
    return c;
  }

  /** Aperçu des intervalles pour chaque bouton (affiché sous les boutons). */
  function preview(card, now, desired) {
    const out = {};
    [1, 2, 3, 4].forEach((g) => { out[g] = review(card, g, now, desired).due - (now || Date.now()); });
    return out;
  }

  /** Probabilité de rappel actuelle d'une carte (0..1), ou null si jamais vue. */
  function currentR(card, now) {
    if (!card || !card.S || card.state === 'new') return null;
    return retrievability(Math.max(0, ((now || Date.now()) - card.last) / DAY), card.S);
  }

  function humanInterval(ms) {
    const m = ms / 60000;
    if (m < 60) return Math.max(1, Math.round(m)) + ' min';
    const h = m / 60; if (h < 24) return Math.round(h) + ' h';
    const d = h / 24; if (d < 30) return Math.round(d) + ' j';
    const mo = d / 30.4; if (mo < 12) return mo.toFixed(mo < 3 ? 1 : 0).replace('.', ',') + ' mois';
    return (d / 365).toFixed(1).replace('.', ',') + ' ans';
  }

  window.FSRS = { review, preview, newCard, currentR, retrievability, humanInterval };
})();
