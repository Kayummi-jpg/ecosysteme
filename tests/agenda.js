/* Agenda : grille, glisser-déposer, évènements qui passent minuit, répétitions (cas écrits avec les versions 11 et 12). */
import { ok, eq, end } from './kit.js';
import { open, wipe, safe, W } from './cadre.js';
if (safe()) {
  const p = await open('calendar'); p.win.W = W; await new Promise((r) => { const s = p.doc.createElement('script'); s.src = 'tests/agenda-cas.js'; s.onload = r; p.doc.head.append(s); });
  try { await p.win.calTests(); } catch (e) { ok('exception', false, e.stack); }
  for (const [k, v] of Object.entries(p.win.R)) ok(k, v === 'OK' || v === true, String(v)); ok('des cas ont tourné', Object.keys(p.win.R).length > 10, String(Object.keys(p.win.R).length));
  eq('aucune erreur dans la console', p.errs, []); wipe(); end();
}
