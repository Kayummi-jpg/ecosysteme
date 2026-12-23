/* Cas de l'agenda, repris de docs/crash-test-agenda.js et lancés par agenda.js. */
window.R = {}; window.Sg = (v) => document.querySelector('#c-view [data-v="' + v + '"]');
window.evs = () => App.store('calendar').get('events', []); window.setEv = (l) => App.store('calendar').set('events', l);
window.mk = (id, t, s, e, x) => Object.assign({ id, title: t, date: App.dateKey(), start: s, end: e, cat: 'travail', repeat: 'none' }, x);
window.pe = (el, type, x, y, pt = 'mouse', id = 1) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerType: pt, pointerId: id, isPrimary: true }));
window.drag = async (sel, dx, dy, { grip, pt = 'mouse', hold = 0, cancel } = {}) => {
  const b = document.querySelector(sel), t = grip ? b.querySelector('.cal-resize') : b, r = t.getBoundingClientRect(), x = r.left + 8, y = r.top + 3;
  pe(t, 'pointerdown', x, y, pt); if (hold) await W(hold);
  for (let i = 1; i <= 5; i++) pe(document, 'pointermove', x + dx * i / 5, y + dy * i / 5, pt);
  pe(document, cancel ? 'pointercancel' : 'pointerup', x + dx, y + dy, pt); await W(60);
};
window.reset = async (l, v = 'day') => { document.querySelectorAll('.modal-wrap').forEach((m) => m.remove()); setEv(l); location.hash = '#/settings'; await W(60); location.hash = '#/calendar'; await W(120); if (!Sg(v).classList.contains('on')) Sg(v).click(); else { Sg(v === 'day' ? 'week' : 'day').click(); Sg(v).click(); } await W(60); };
window.calTests = async () => {
  const H = 56, ok = (n, c, x) => { R[n] = c ? 'OK' : 'ECHEC ' + JSON.stringify(x); };
  const sc = () => document.querySelector('.cal-scroll'), mid = (o = 200) => { sc().scrollTop = o; };
  await reset([mk('a', 'Minuit', '00:00', '00:15'), mk('b', 'Trois', '03:30', '04:30'), mk('z', 'Tard', '23:50', '23:59')]);
  const top = (id) => parseFloat(document.querySelector('[data-ev=' + id + '].cal-block').style.top), hh = (id) => parseFloat(document.querySelector('[data-ev=' + id + '].cal-block').style.height);
  ok('24 h dessinées', sc().scrollHeight === 24 * H && document.querySelectorAll('.cal-hours .cal-hour').length === 24, sc().scrollHeight);
  ok('00:00 et 03:30 placés', top('a') === 0 && top('b') === 3.5 * H, [top('a'), top('b')]);
  ok('23:50 reste dans la grille', top('z') + hh('z') <= 24 * H, [top('z'), hh('z')]);
  mid(0); const col = document.querySelector('.cal-col'), cr = col.getBoundingClientRect();
  col.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: cr.right - 5, clientY: cr.top + 2 * H + 4 })); await W(60);
  ok('clic à 2 h', (document.querySelector('#ev-start') || {}).value === '02:00', (document.querySelector('#ev-start') || {}).value);
  await reset([mk('b', 'Trois', '03:30', '04:30')]); mid(150); await drag('[data-ev=b].cal-block', 0, -56); ok('déplacer 1 h plus tôt', evs()[0].start === '02:30' && evs()[0].end === '03:30', evs()[0]);
  await reset([mk('b', 'Un', '00:30', '01:30')]); mid(0); await drag('[data-ev=b].cal-block', 0, -300); ok('bloqué à 00:00, durée gardée', evs()[0].start === '00:00' && evs()[0].end === '01:00', evs()[0]);
  await reset([mk('b', 'Tard', '22:00', '23:00')]); mid(9999); await drag('[data-ev=b].cal-block', 0, 400); ok('déplacé au bas du jour : finit après minuit, durée gardée', evs()[0].start === '23:45' && evs()[0].end === '00:45', evs()[0]);
  await reset([mk('b', 'T', '10:00', '11:00')]); mid(520); await drag('[data-ev=b].cal-block', 0, 56, { grip: 1 }); ok('allonger', evs()[0].end === '12:00', evs()[0]);
  await reset([mk('b', 'T', '10:00', '11:00')]); mid(520); await drag('[data-ev=b].cal-block', 0, -300, { grip: 1 }); ok('raccourcir au minimum 15 min', evs()[0].end === '10:15', evs()[0]);
  await reset([mk('b', 'T', '10:00', '11:00')]); mid(520); await drag('[data-ev=b].cal-block', 0, 90, { cancel: 1 }); ok('annulation : rien ne bouge', evs()[0].start === '10:00' && top('b') === 560, evs()[0]);
  await reset([mk('b', 'T', '10:00', '11:00')]); mid(520); await drag('[data-ev=b].cal-block', 0, 56, { pt: 'touch' }); ok('doigt sans appui long : défile seulement', evs()[0].start === '10:00' && !document.querySelector('.modal-wrap'), evs()[0]);
  await drag('[data-ev=b].cal-block', 0, 56, { pt: 'touch', hold: 360 }); ok('doigt avec appui long : déplace', evs()[0].start === '11:00', evs()[0]);
  await reset([mk('b', 'T', '10:00', '11:00')]); mid(520); await drag('[data-ev=b].cal-block', 0, 0); ok('simple clic : ouvre', !!document.querySelector('.modal-wrap'), 0);
  await reset([mk('s', 'Série', '05:00', '06:00', { repeat: 'daily' })]); mid(250); await drag('[data-ev=s].cal-block', 0, 56); document.querySelector('[data-s=one]').click(); await W(350);
  ok('série : une occurrence', evs().length === 2 && evs().find((e) => e.id === 's').exceptions[0] === App.dateKey() && evs().find((e) => e.id !== 's').start === '06:00', evs());
  await reset([mk('s', 'Série', '05:00', '06:00', { repeat: 'daily' })]); mid(250); await drag('[data-ev=s].cal-block', 0, 56); document.querySelector('[data-s=all]').click(); await W(350); ok('série : tout', evs().length === 1 && evs()[0].start === '06:00', evs());
  await reset([mk('w', 'Sem', '02:00', '03:00')], 'week'); mid(60); const cw = document.querySelector('.cal-col').getBoundingClientRect().width; await drag('[data-ev=w].cal-block', cw, 0);
  const wd = (new Date().getDay() + 6) % 7, nd = new Date(); nd.setDate(nd.getDate() + (wd < 6 ? 1 : 0)); ok('semaine : jour suivant', evs()[0].date === App.dateKey(nd) && evs()[0].start === '02:00', evs()[0]);
  await reset([mk('c1', 'A', '10:00', '12:00'), mk('c2', 'B', '10:30', '11:00'), mk('c3', 'C', '11:00', '11:30'), mk('c4', 'Seul', '15:00', '16:00')]);
  const wi = (id) => document.querySelector('[data-ev=' + id + '].cal-block').style.width; ok('chevauchement : largeur partagée seulement si utile', wi('c1').startsWith('calc(50%') && wi('c3').startsWith('calc(50%') && wi('c4').startsWith('calc(100%'), [wi('c1'), wi('c4')]);
  // après minuit : 22:00 → 02:00
  const yd = new Date(); yd.setDate(yd.getDate() - 1); const YK = App.dateKey(yd), night = (x) => mk('n', 'Nuit', '22:00', '02:00', x), Q = (s) => document.querySelector('[data-ev=n].cal-block' + s), hours = (b) => [parseFloat(b.style.top) / H, (parseFloat(b.style.height) + 2) / H];
  await reset([night()]); ok('22 h-2 h : première partie jusqu\'à minuit', !!Q('.to') && hours(Q('.to')).join() === '22,2' && !Q('.from') && !Q('.to').querySelector('.cal-resize'), Q('') && hours(Q('')));
  document.querySelector('#c-next').click(); await W(40); ok('22 h-2 h : suite le lendemain', !!Q('.from') && hours(Q('.from')).join() === '0,2' && Q('.from').dataset.d === App.dateKey(), 0);
  document.querySelector('#c-today').click(); await W(40);
  await reset([night({ date: YK })]); mid(0); await drag('[data-ev=n].from', 0, 56, { grip: 1 }); ok('allonger la suite', evs()[0].end === '03:00' && evs()[0].start === '22:00', evs()[0]);
  await reset([night({ date: YK })]); mid(0); await drag('[data-ev=n].from', 0, -600, { grip: 1 }); ok('raccourcir la suite jusqu\'à minuit', evs()[0].end === '00:00' && !Q('.from'), evs()[0]);
  await reset([night({ date: YK })]); mid(0); await drag('[data-ev=n].from', 0, -56); ok('déplacer la suite', evs()[0].start === '21:00' && evs()[0].end === '01:00' && evs()[0].date === YK, evs()[0]);
  await reset([night()]); mid(9999); await drag('[data-ev=n].to', 0, -168); ok('ramener avant minuit', evs()[0].start === '19:00' && evs()[0].end === '23:00' && !Q('.to'), evs()[0]);
  await reset([mk('n', 'Tard', '22:00', '23:00')]); mid(9999); await drag('[data-ev=n].cal-block', 0, 56, { grip: 1 }); ok('allonger jusqu\'à minuit pile', evs()[0].end === '00:00' && !Q('.to'), evs()[0]);
  await reset([night({ date: YK, repeat: 'daily' })]); ok('série de nuit : les deux parties', !!Q('.from') && !!Q('.to'), 0);
  mid(0); await drag('[data-ev=n].from', 0, 0); ok('ouvrir la suite : bonne occurrence', document.querySelector('#ev-date').value === YK && document.querySelector('#ev-next').classList.contains('on'), document.querySelector('#ev-date').value);
  document.querySelector('#ev-start').value = '23:00'; document.querySelector('#ev-start').onchange(); ok('formulaire : durée gardée', document.querySelector('#ev-end').value === '03:00', document.querySelector('#ev-end').value);
  document.querySelector('#ev-end').value = '23:30'; document.querySelector('#ev-end').oninput(); ok('formulaire : « le lendemain » disparaît', !document.querySelector('#ev-next').classList.contains('on'), 0);
  await reset([]); const qi = document.querySelector('#c-quick'); qi.value = 'Garde aujourd\'hui 22h-2h'; qi.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await W(80); ok('ajout rapide 22h-2h', evs().length === 1 && evs()[0].start === '22:00' && evs()[0].end === '02:00', evs());
  await reset([night({ date: YK, repeat: 'daily' })], 'list'); ok('liste : suite de la veille en premier', document.querySelector('.cal-list-day [data-ev]').dataset.d === YK, 0);
  { const hid = App.modules.find((m) => m.id === 'calendar'), h = new Date().getHours(), w = hid.widgetData(); ok('widgets : fin transmise', w.some((x) => x.start === '22:00' && x.end === '02:00' && x.date === App.dateKey()) && w.some((x) => x.date === YK) === (h < 2), w.slice(0, 2)); }
  const RD0 = Date, clk = async (iso) => { window.Date = class extends RD0 { constructor(...a) { if (a.length) super(...a); else super(iso); } static now() { return +new RD0(iso); } }; }; // il est 1 h du matin : l'évènement de la veille est « En cours »
  await clk(App.dateKey() + 'T01:00:00'); Sg('day').click(); await W(40); ok('à 1 h : « En cours »', /En cours/.test(document.querySelector('#c-agenda').textContent), document.querySelector('#c-agenda').textContent.slice(0, 80));
  await clk(App.dateKey(new RD0()) + 'T03:00:00'); Sg('week').click(); await W(40); ok('à 3 h : terminé', !/En cours/.test(document.querySelector('#c-agenda').textContent), 0); window.Date = RD0;
  // export puis réimport .ics
  { const l = [night(), mk('u', 'Sans fin', '23:30', ''), mk('v', 'Pile', '20:00', '00:00')]; await reset(l); let txt = ''; const B = window.Blob; window.Blob = class extends B { constructor(p, o) { super(p, o); txt = p.join(''); } }; document.querySelector('#c-ics').click(); window.Blob = B;
    const back = App.calendar.parseIcs(txt), g = (id) => { const e = back.find((x) => x.id === id); return e && e.start + '-' + e.end; }; ok('.ics aller-retour', g('n') === '22:00-02:00' && g('u') === '23:30-00:30' && g('v') === '20:00-00:00', [g('n'), g('u'), g('v')]); }
  // changement d'heure : 24 lignes, séries exactes
  await reset([mk('d', 'Quotidien', '02:30', '03:00', { date: '2026-01-01', repeat: 'daily' }), mk('m', 'Longue', '', '', { date: '2026-03-27', endDate: '2026-03-31', allDay: true }), mk('i', 'Tous les 3 j', '01:00', '02:00', { date: '2026-03-01', repeat: 'daily', interval: 3 })], 'month');
  const RD = Date; const at = async (iso, v) => { window.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(iso + 'T12:00:00'); } static now() { return +new RD(iso + 'T12:00:00'); } }; document.querySelector('#c-today') || Sg('month').click(); document.querySelector('#c-today').click(); Sg(v).click(); await W(40); };
  for (const [d, n] of [['2026-03-29', 1], ['2026-10-25', 1]]) { await at(d, 'day'); const t = [...document.querySelectorAll('.cal-block')].map((b) => b.textContent); ok('changement d\'heure ' + d, document.querySelectorAll('[data-ev=d].cal-block').length === n && sc().scrollHeight === 24 * H, t); Sg('month').click(); }
  const cell = (k) => [...document.querySelectorAll('.cal-cell[data-d="' + k + '"] [data-ev]')].map((x) => x.dataset.ev).join();
  await at('2026-03-15', 'week'); Sg('month').click(); await W(40);
  ok('plusieurs jours à travers mars', cell('2026-03-26').indexOf('m') < 0 && cell('2026-03-27').includes('m') && cell('2026-03-31').includes('m'), [cell('2026-03-27'), cell('2026-03-31')]);
  ok('tous les 3 jours après changement d\'heure', cell('2026-03-31').includes('i') && !cell('2026-03-30').includes('i'), cell('2026-03-31'));
  window.Date = RD;
  // données abîmées
  await reset([null, { id: 'x' }, mk('n1', 'Sans heure', null, null), mk('n2', '<img src=x onerror=ERR.push("xss")>', '03:00', '01:00'), mk('n3', 'Cat', '02:00', '', { cat: 'nope' }), mk('n4', 'Longue', '01:00', '02:00', { endDate: '2030-01-01' })]);
  for (const v of ['week', 'month', 'list', 'day']) { Sg(v).click(); await W(60); }
  ok('données abîmées', !/Erreur/.test(document.getElementById('view').innerText) && !!document.querySelector('.cal-week'), document.getElementById('view').innerText.slice(0, 200));
  // préférences anciennes ou absurdes
  for (const pr of [{ dayStart: 7, dayEnd: 23 }, { dayStart: 0 }, { dayStart: 23 }, { dayStart: 'x', hourHeight: null, hidden: null }]) { App.store('calendar').set('prefs', Object.assign({ view: 'day' }, pr)); await reset([mk('a', 'Nuit', '02:00', '03:00')]); document.querySelector('#c-today').click(); await W(40); ok('prefs ' + JSON.stringify(pr), sc() && sc().scrollHeight > 900 && !!document.querySelector('[data-ev=a].cal-block'), sc() && sc().scrollHeight); }
  App.store('calendar').remove('prefs'); document.querySelectorAll('.modal-wrap').forEach((m) => m.remove());
  return R;
};
