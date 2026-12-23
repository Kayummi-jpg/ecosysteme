/* Données abîmées et actions au hasard, dans tous les modules. */
import { ok, eq, group, end } from './kit.js';
import { open, until, wipe, safe, W, broken } from './cadre.js';
if (safe()) {
  const Q = new URLSearchParams(location.search), seed0 = +(Q.get('graine') || 11);
  const prep = (w) => { w.HTMLAnchorElement.prototype.click = function () {}; const c = w.HTMLInputElement.prototype.click; w.HTMLInputElement.prototype.click = function () { if (this.type !== 'file') c.call(this); }; };
  let p = await open('dashboard', 1280, 850, prep); await until(() => p.win.App.dataReady, 60000); const ids = p.win.App.modules.map((m) => m.id);
  const S = (ns) => p.win.App.store(ns), key = p.win.App.dateKey();
  // Une mémoire remplie, avec la forme réelle des données
  S('vocab').set('cards', { parapet: '250,6,2,0,1,1' }); S('vocab').set('log', { [key]: { n: 1, r: 1, ok: 1, k: 0 } }); S('vocab').set('tests', [{ id: 'a', at: 1, date: key, est: 20000, margin: 1500, n: 60, front: 14000, parts: [[0, 3000, 1]], missed: ['parapet'] }]); S('vocab').set('run', '{"size":1}'); S('vocab').set('prefs', { goal: 30 }); S('vocab').set('known', { cat: 1 }); S('vocab').set('wish', { dog: 1 });
  for (const part of [0, 1]) await group(`Actions au hasard ${part + 1}`, async () => {
    const skip = /effacer|réinitialis|sauvegard|télécharg|export|import|restaur|synchro|connecter|partager|photo|fichier/i, vals = ['', '12', 'abc', '<b>x</b>&"\'', '-1', '999999999', '2026-02-30', '25:99', '你好 ñ é'];
    for (const id of ids.filter((x, i) => i % 2 === part)) {
      let r = seed0; const rnd = () => (r = (Math.imul(r, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff, pick = (a) => a[Math.floor(rnd() * a.length)], log = [], bad = new Set(); await p.go(id); await until(() => id !== 'vocab' || p.win.App.vocab.size());
      for (let i = 0; i < (id === 'vocab' ? 350 : 130); i++) {
        if (!p.win.location.hash.startsWith('#/' + id)) await p.go(id); const root = p.$('.modal-wrap.show') || p.view, els = [...root.querySelectorAll('button,input,select,textarea,a[href^="#"],[data-id],[data-date],label')].filter((e) => e.offsetParent && !e.disabled && e.type !== 'file' && !skip.test(e.textContent)); if (!els.length) { p.key('Escape'); await p.go('dashboard'); continue; }
        const e = pick(els), n = p.errs.length; log.push((e.id || e.className || e.tagName) + ':' + e.textContent.trim().slice(0, 18));
        try { if (e.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]),textarea')) { try { e.value = pick(vals); } catch { } for (const t of ['input', 'change']) e.dispatchEvent(new p.win.Event(t, { bubbles: true })); if (rnd() < 0.4) e.dispatchEvent(new p.win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); } else if (e.tagName === 'SELECT') { e.selectedIndex = Math.floor(rnd() * e.options.length); e.dispatchEvent(new p.win.Event('change', { bubbles: true })); } else e.click(); } catch (x) { bad.add(String(x.stack)); }
        if (rnd() < 0.08) p.key(pick(['Escape', 'Enter', ' ', '1', 'ArrowRight'])); await W(rnd() < 0.1 ? 40 : 2); if (p.errs.length > n) bad.add(p.errs.slice(n).join(' | ') + ' << ' + log.slice(-4).join(' > ')); const m = broken(p.text()); if (m) bad.add(m + ' << ' + log.slice(-3).join(' > '));
      }
      p.$$('.modal-wrap').forEach((x) => (x.closeModal ? x.closeModal() : x.remove())); await W(230); eq(id, [...bad].slice(0, 3), []);
    }
  });
  p.errs.length = 0;
  await group('Données abîmées', async () => {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith('eco:')), keep = Object.fromEntries(keys.map((k) => [k, localStorage.getItem(k)]));
    const forms = { 'null': () => 'null', 'liste vide': () => '[]', 'objet vide': () => '{}', 'texte': () => '"x"', 'nombre': () => '5', 'illisible': () => '{oops',
      'éléments nuls': (v) => { try { const o = JSON.parse(v); return JSON.stringify(Array.isArray(o) ? [null, 5, 'x', {}, ...o] : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).map((k) => [k, null]).concat([['__x', null], ['', {}]])) : null); } catch { return 'null'; } } };
    for (const [name, f] of Object.entries(forms)) { keys.forEach((k) => localStorage.setItem(k, f(keep[k]))); const bad = []; for (const id of ids) { p.errs.length = 0; await p.go(id); await W(25); const m = broken(p.text()); if (m || p.errs.length) bad.push(`${id} : ${m || ''} ${p.errs[0] || ''}`.slice(0, 260)); } eq(name + ' : tous les modules s\'ouvrent', bad, []); }
    keys.forEach((k) => localStorage.setItem(k, '{oops')); p.errs.length = 0; await p.reload(); ok('démarrage avec tout abîmé', !broken(p.text()) && !p.errs.length, p.errs[0] || ''); keys.forEach((k) => localStorage.setItem(k, keep[k]));
  });
  wipe(); end();
}
