/* Module : Calendrier
   - Vues Mois / Semaine / Jour / Liste (avec recherche)
   - Saisie rapide en langage naturel : « Cours de russe demain 18h-19h30 »
   - Récurrence complète : tous les N jours/semaines/mois/ans, jours choisis, « 2e mardi du mois », date de fin
   - Modifier une occurrence, celle-ci et les suivantes, ou toute la série
   - Évènements sur plusieurs jours, lieu, rappels (notifications), duplication
   - Glisser-déposer et redimensionner dans les vues Semaine / Jour
   - Catégories filtrables, jours fériés français, numéros de semaine
   - Import / export .ics (Calendrier iOS, Google, Outlook)
   - Sources externes : d'autres modules (Tâches…) peuvent afficher leurs éléments via App.calendarSources
   Format d'un évènement : { id, title, date, endDate?, start, end, allDay, cat, loc?, notes, remind?,
     repeat, interval?, days?[0-6], nth?, until?, exceptions?[] } */
(function () {
  const S = App.store('calendar');
  const DEFAULT_CATS = [
    { id: 'perso', name: 'Personnel', color: '#b4532a' },
    { id: 'cours', name: 'Cours / études', color: '#2f5d8a' },
    { id: 'sport', name: 'Sport', color: '#3d7a5a' },
    { id: 'travail', name: 'Travail', color: '#b07a1c' },
    { id: 'social', name: 'Amis / famille', color: '#9a3f5a' },
  ];
  const DEFAULT_PREFS = { dayStart: 7, dayEnd: 23, weekStart: 1, hourHeight: 56, view: 'month', showWeekNumbers: false, holidays: true, defaultDuration: 60, defaultCat: null, defaultRemind: 0, hidden: [] };
  const DOW = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  const DOW_LONG = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const REPEAT = { none: 'Jamais', daily: 'Tous les jours', weekdays: 'Jours ouvrés (lun.–ven.)', weekly: 'Toutes les semaines', monthly: 'Tous les mois', yearly: 'Tous les ans' };
  const UNIT = { daily: 'jour(s)', weekly: 'semaine(s)', monthly: 'mois', yearly: 'an(s)' };
  const REMIND = [[0, 'Aucun'], [5, '5 min avant'], [10, '10 min avant'], [15, '15 min avant'], [30, '30 min avant'], [60, '1 h avant'], [120, '2 h avant'], [1440, 'La veille']];
  const NTH = ['1er', '2e', '3e', '4e', 'dernier'];

  const cats = () => S.peek('categories', DEFAULT_CATS);
  const prefs = () => Object.assign({}, DEFAULT_PREFS, S.peek('prefs', {}));
  const savePrefs = (o) => S.set('prefs', Object.assign(prefs(), o));
  const events = () => S.peek('events', []);
  const catOf = (id) => cats().find((c) => c.id === id) || cats()[0] || { color: '#b4532a', name: '—' };
  const toMin = (t) => { if (!t) return 0; const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };
  const fromMin = (m) => { m = Math.max(0, Math.min(24 * 60 - 1, Math.round(m))); return App.pad(Math.floor(m / 60)) + ':' + App.pad(m % 60); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const sameDay = (a, b) => App.dateKey(a) === App.dateKey(b);
  const dn = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); // n° de jour absolu
  const startOfWeek = (d) => { const p = prefs(); const x = midnight(d); const diff = (x.getDay() - p.weekStart + 7) % 7; return addDays(x, -diff); };
  const isoWeek = (d) => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y) / 86400000 + 1) / 7); };
  const nthOfMonth = (d) => Math.ceil(d.getDate() / 7); // 1..5
  const isLastOfMonth = (d) => addDays(d, 7).getMonth() !== d.getMonth();

  /* ================= Récurrence ================= */
  /** Une occurrence de la série commence-t-elle ce jour-là ? */
  function startsOn(ev, d) {
    const start = App.parseKey(ev.date);
    if (d < start) return false;
    if (ev.until && d > App.parseKey(ev.until)) return false;
    if ((ev.exceptions || []).includes(App.dateKey(d))) return false;
    const iv = Math.max(1, ev.interval || 1);
    switch (ev.repeat || 'none') {
      case 'none': return dn(d) === dn(start);
      case 'daily': return (dn(d) - dn(start)) % iv === 0;
      case 'weekdays': return d.getDay() !== 0 && d.getDay() !== 6;
      case 'weekly': {
        const days = ev.days && ev.days.length ? ev.days : [start.getDay()];
        if (!days.includes(d.getDay())) return false;
        const mon = (x) => dn(x) - ((x.getDay() + 6) % 7);
        return Math.floor((mon(d) - mon(start)) / 7) % iv === 0;
      }
      case 'monthly': {
        const months = (d.getFullYear() - start.getFullYear()) * 12 + d.getMonth() - start.getMonth();
        if (months % iv) return false;
        if (ev.nth) { // ex. 2e mardi, dernier vendredi
          if (d.getDay() !== start.getDay()) return false;
          return ev.nth === 5 ? isLastOfMonth(d) : nthOfMonth(d) === ev.nth;
        }
        return d.getDate() === start.getDate();
      }
      case 'yearly': return d.getDate() === start.getDate() && d.getMonth() === start.getMonth() && (d.getFullYear() - start.getFullYear()) % iv === 0;
    }
    return false;
  }
  const spanDays = (ev) => ev.endDate ? Math.max(0, dn(App.parseKey(ev.endDate)) - dn(App.parseKey(ev.date))) : 0;
  /** L'évènement a-t-il lieu ce jour-là ? Renvoie la date de début de l'occurrence, ou null. */
  function occurrenceOn(ev, day) {
    const d = midnight(day); const span = spanDays(ev);
    if (!ev.repeat || ev.repeat === 'none') { // sans répétition : comparer directement les dates
      const k = dn(d) - dn(App.parseKey(ev.date));
      return k >= 0 && k <= span && !(ev.exceptions || []).includes(ev.date) ? App.parseKey(ev.date) : null;
    }
    for (let k = 0; k <= span; k++) { const s = addDays(d, -k); if (startsOn(ev, s)) return s; }
    return null;
  }
  const occursOn = (ev, day) => !!occurrenceOn(ev, day);
  function describeRepeat(ev) {
    if (!ev.repeat || ev.repeat === 'none') return '';
    const iv = ev.interval || 1; const start = App.parseKey(ev.date);
    let s = ev.repeat === 'weekdays' ? 'Jours ouvrés' : iv > 1 ? 'Tous les ' + iv + ' ' + UNIT[ev.repeat] : REPEAT[ev.repeat];
    if (ev.repeat === 'weekly' && ev.days && ev.days.length) s += ' : ' + ev.days.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((x) => DOW[x]).join(' ');
    if (ev.repeat === 'monthly' && ev.nth) s += ', le ' + NTH[ev.nth - 1] + ' ' + DOW_LONG[start.getDay()];
    if (ev.until) s += ' jusqu\'au ' + App.parseKey(ev.until).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
    return s;
  }

  /* ================= Jours fériés (France métropolitaine) ================= */
  const holCache = {};
  function holidays(year) {
    if (holCache[year]) return holCache[year];
    // Dimanche de Pâques (algorithme de Meeus / Jones / Butcher)
    const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    const easter = new Date(year, month - 1, day);
    const list = [[new Date(year, 0, 1), 'Jour de l\'an'], [addDays(easter, 1), 'Lundi de Pâques'], [new Date(year, 4, 1), 'Fête du Travail'], [new Date(year, 4, 8), 'Victoire 1945'],
      [addDays(easter, 39), 'Ascension'], [addDays(easter, 50), 'Lundi de Pentecôte'], [new Date(year, 6, 14), 'Fête nationale'], [new Date(year, 7, 15), 'Assomption'],
      [new Date(year, 10, 1), 'Toussaint'], [new Date(year, 10, 11), 'Armistice 1918'], [new Date(year, 11, 25), 'Noël']];
    holCache[year] = {}; list.forEach(([dt, name]) => { holCache[year][App.dateKey(dt)] = name; });
    return holCache[year];
  }
  const holidayOn = (d) => prefs().holidays ? holidays(d.getFullYear())[App.dateKey(d)] : null;

  /* ================= Requêtes ================= */
  function eventsOn(day, opts) {
    const hidden = (opts && opts.all) ? [] : prefs().hidden || [];
    return events().filter((e) => !hidden.includes(e.cat) && occursOn(e, day))
      .sort((a, b) => (b.allDay ? 1 : 0) - (a.allDay ? 1 : 0) || toMin(a.start) - toMin(b.start));
  }
  /** Éléments fournis par d'autres modules (ex. tâches avec échéance) */
  function sourceItemsOn(day) {
    const out = [];
    (App.calendarSources || []).forEach((src) => { try { (src.itemsOn(day) || []).forEach((it) => out.push(Object.assign({ src: src.id }, it))); } catch (e) { /* source défaillante ignorée */ } });
    return out;
  }
  function upcoming(days) {
    const out = []; const today = new Date();
    for (let i = 0; i < days; i++) { const d = addDays(today, i); eventsOn(d).forEach((ev) => out.push({ ev, day: d })); }
    const nowMin = today.getHours() * 60 + today.getMinutes();
    return out.filter((o) => !(sameDay(o.day, today) && !o.ev.allDay && toMin(o.ev.end || o.ev.start) < nowMin));
  }
  const timeLabel = (ev) => ev.allDay ? (ev.endDate ? 'Jusqu\'au ' + App.parseKey(ev.endDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : 'Journée') : ev.start + (ev.end ? ' – ' + ev.end : '');
  const saveEvent = (upd) => S.update('events', [], (list) => list.filter((x) => x.id !== upd.id).concat(upd));
  const removeEvent = (id) => S.update('events', [], (l) => l.filter((x) => x.id !== id));
  const patchEvent = (id, fn) => S.update('events', [], (l) => l.map((x) => x.id === id ? Object.assign({}, x, fn(x)) : x));
  const skipDay = (id, day) => patchEvent(id, (x) => ({ exceptions: (x.exceptions || []).concat(day) }));
  const endBefore = (id, day) => patchEvent(id, () => ({ until: App.dateKey(addDays(App.parseKey(day), -1)) }));
  /** Retire d'une copie tout ce qui concerne la répétition. */
  const asSingle = (o) => { ['exceptions', 'until', 'interval', 'days', 'nth'].forEach((k) => delete o[k]); return o; };
  const overnight = (ev) => {
    if (ev.end && toMin(ev.end) < toMin(ev.start)) { ev.end = '23:59'; App.toast('Fin après minuit : heure de fin enregistrée à 23:59', 4000); }
    return ev;
  };

  /* ================= Saisie rapide en français ================= */
  function parseQuick(text, opts) {
    let t = ' ' + text.trim() + ' ';
    const lower = () => t.toLowerCase();
    const today = midnight(new Date());
    let date = null, start = null, end = null;
    const cut = (re) => { t = t.replace(re, ' '); };
    // Plages horaires : 14h-16h, 14h à 16h30, de 9:00 à 10:15
    const HH = '([01]?\\d|2[0-3])', MM = '([0-5]\\d)';
    const H = HH + '(?:\\s*[h:]\\s*' + MM + '?)';
    const range = '\\s(?:de\\s+)?' + H + '\\s*(?:-|à|a|–)\\s*' + H + '(?=\\s)';
    let m = lower().match(new RegExp(range));
    if (m) { start = App.pad(+m[1]) + ':' + (m[2] || '00'); end = App.pad(+m[3]) + ':' + (m[4] || '00'); cut(new RegExp(range, 'i')); }
    else if ((m = lower().match(new RegExp('\\s(?:à\\s+|a\\s+|vers\\s+)?' + HH + '\\s*h\\s*' + MM + '?(?=\\s)'))) || (m = lower().match(new RegExp('\\s(?:à\\s+|a\\s+)?' + HH + ':' + MM + '(?=\\s)')))) {
      start = App.pad(+m[1]) + ':' + (m[2] || '00'); cut(new RegExp(m[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
    }
    // Dates
    // Date qui existe vraiment (pas de 31 avril) : dans l'année donnée, sinon la prochaine fois
    const dayIn = (day, month, year) => {
      for (let i = 0; i < (year ? 1 : 9); i++) {
        const d = new Date((year || today.getFullYear()) + i, month, day);
        if (d.getMonth() === month && d.getDate() === day && (year || d >= today)) return d;
      }
      return null;
    };
    const rel = [[/\saujourd'?hui\s|\sauj\s/, 0], [/\saprès-demain\s|\sapres-demain\s|\saprès demain\s/, 2], [/\sdemain\s/, 1]];
    for (const [re, n] of rel) if (re.test(lower())) { date = addDays(today, n); cut(new RegExp(re.source, 'i')); break; }
    if (!date) {
      const wd = DOW_LONG.findIndex((w) => new RegExp('\\s(?:ce\\s+|le\\s+|prochain\\s+)?' + w + '(?:\\s+prochain)?\\s').test(lower()));
      if (wd >= 0) { let n = (wd - today.getDay() + 7) % 7; if (n === 0) n = 7; date = addDays(today, n); cut(new RegExp('\\s(?:ce\\s+|le\\s+|prochain\\s+)?' + DOW_LONG[wd] + '(?:\\s+prochain)?\\s', 'i')); }
    }
    if (!date && (m = lower().match(/\s(?:le\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s/))) {
      let y = m[3] ? +m[3] : 0; if (m[3] && y < 100) y += 2000;
      date = dayIn(+m[1], +m[2] - 1, y); if (date) cut(new RegExp(m[0].replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'), 'i'));
    }
    if (!date && (m = lower().match(new RegExp('\\s(?:le\\s+)?(\\d{1,2})(?:er)?\\s+(' + MONTHS.join('|') + ')(?:\\s+(\\d{4}))?\\s')))) {
      date = dayIn(+m[1], MONTHS.indexOf(m[2]), m[3] ? +m[3] : 0);
      if (date) cut(new RegExp(m[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
    }
    if (!date && (m = lower().match(new RegExp('\\sle\\s+(\\d{1,2})(?:er)?\\s(?!(?:' + MONTHS.join('|') + ')\\s)')))) {
      // « le 31 » : le prochain mois qui a ce jour
      for (let i = 0; i < 3 && !date; i++) {
        const d = new Date(today.getFullYear(), today.getMonth() + i, +m[1]);
        if (d.getDate() === +m[1] && d >= today) date = d;
      }
      if (date) cut(new RegExp(m[0], 'i'));
    }
    // Catégorie : #sport
    // (dateOnly : les Tâches gardent leurs #listes et @noms dans le titre)
    const dateOnly = opts && opts.dateOnly;
    let cat = null;
    if (!dateOnly && (m = t.match(/\s#(\S+)/))) { const q = App.normalize(m[1]); const c = cats().find((x) => App.normalize(x.name).startsWith(q) || x.id === q); if (c) { cat = c.id; cut(/\s#\S+/); } }
    // Lieu : @ Café de Flore
    let loc = '';
    if (!dateOnly && (m = t.match(/\s@\s*([^#]+?)\s*$/))) { loc = m[1].trim(); cut(/\s@\s*[^#]+?\s*$/); }
    const title = t.replace(/\s+/g, ' ').trim().replace(/^(le|la|à|a|de)\s+/, '').replace(/\s+(le|à|a|de)$/i, '');
    return { title, date: date ? App.dateKey(date) : null, start, end, allDay: !start && !!date, cat, loc };
  }

  /** Évènement créé par l'ajout rapide. */
  function quickEvent(r) {
    const p = prefs();
    return overnight({ id: App.uid(), title: r.title, date: r.date || App.dateKey(), start: r.start || '09:00', end: r.end || (r.start ? fromMin(toMin(r.start) + p.defaultDuration) : ''), allDay: !r.start, cat: r.cat || (p.defaultCat && cats().some((c) => c.id === p.defaultCat) ? p.defaultCat : cats()[0].id), repeat: 'none', notes: '', loc: r.loc, remind: p.defaultRemind || 0 });
  }

  /* ================= Éditeur d'évènement ================= */
  function editEvent(existing, presetDate, presetStart, onDone, presets) {
    const p = prefs();
    const isSeries = existing && existing.repeat && existing.repeat !== 'none';
    let occDate = presetDate || (existing && existing.date);
    // clic sur le 2e jour d'une occurrence de plusieurs jours : remonter à son début
    if (isSeries) { const o = occurrenceOn(existing, App.parseKey(occDate)); if (o) occDate = App.dateKey(o); }
    const ev = existing ? Object.assign({}, existing) : Object.assign({ id: App.uid(), title: '', date: presetDate || App.dateKey(), start: presetStart || '09:00', end: '', allDay: false, cat: (p.defaultCat && cats().some((c) => c.id === p.defaultCat)) ? p.defaultCat : cats()[0].id, repeat: 'none', notes: '', loc: '', remind: p.defaultRemind || 0 }, presets || {});
    if (!existing && !ev.end && !ev.allDay) ev.end = fromMin(toMin(ev.start) + p.defaultDuration);
    // Pour une occurrence d'une série, on affiche la date de cette occurrence
    const shownDate = isSeries ? occDate : ev.date;
    const shownEndDate = ev.endDate ? App.dateKey(addDays(App.parseKey(shownDate), spanDays(ev))) : '';
    const startD = App.parseKey(shownDate);
    const nthOptions = (d, on) => {
      const n = nthOfMonth(d);
      return `<option value="0">Le ${d.getDate()} du mois</option><option value="${n > 4 ? 5 : n}" ${on ? 'selected' : ''}>Le ${NTH[Math.min(5, n) - 1]} ${DOW_LONG[d.getDay()]} du mois</option>${isLastOfMonth(d) && n < 5 ? `<option value="5" ${on === 5 ? 'selected' : ''}>Le dernier ${DOW_LONG[d.getDay()]} du mois</option>` : ''}`;
    };
    // un rappel importé (ex. 45 min) doit rester dans la liste, sinon il serait perdu
    const reminds = REMIND.some(([v]) => v === (ev.remind || 0)) ? REMIND : REMIND.concat([[ev.remind, ev.remind + ' min avant']]);
    const html = `
      <div class="fields">
        <label class="field full"><span>Titre</span><input type="text" id="ev-title" value="${App.esc(ev.title)}" placeholder="Ex. Cours de russe" autofocus></label>
        <label class="field"><span>Date</span><input type="date" id="ev-date" value="${shownDate}"></label>
        <label class="field ev-multi"><span>Jusqu'au (plusieurs jours)</span><input type="date" id="ev-enddate" value="${shownEndDate}"></label>
        <label class="field full row"><input type="checkbox" id="ev-allday" ${ev.allDay ? 'checked' : ''}> Toute la journée</label>
        <label class="field ev-t"><span>Début</span><input type="time" id="ev-start" value="${ev.start || ''}"></label>
        <label class="field ev-t"><span>Fin</span><input type="time" id="ev-end" value="${ev.end || ''}"></label>
        <label class="field full"><span>Lieu</span><input type="text" id="ev-loc" value="${App.esc(ev.loc || '')}" placeholder="Adresse, salle, lien visio…"></label>
        <label class="field"><span>Répéter</span><select id="ev-repeat">${Object.entries(REPEAT).map(([k, v]) => `<option value="${k}" ${k === (ev.repeat || 'none') ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="field ev-rep ev-iv"><span>Intervalle</span><div class="row"><span class="small">Tous les</span><input type="number" id="ev-interval" min="1" max="99" value="${ev.interval || 1}" style="width:70px"><span class="small" id="ev-unit"></span></div></label>
        <div class="field full ev-rep ev-days"><span class="small muted" style="font-weight:600">Jours</span><div class="row wrap" id="ev-days" style="margin-top:6px">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<button type="button" class="chip day-chip ${(ev.days && ev.days.length ? ev.days : [startD.getDay()]).includes(d) ? 'on' : ''}" data-day="${d}">${DOW[d]}</button>`).join('')}</div></div>
        <label class="field full ev-rep ev-nth"><span>Chaque mois</span><select id="ev-nth">${nthOptions(startD, ev.nth)}</select></label>
        <label class="field ev-rep"><span>Fin de la répétition</span><input type="date" id="ev-until" value="${ev.until || ''}"></label>
        <label class="field"><span>Rappel</span><select id="ev-remind">${reminds.map(([v, l]) => `<option value="${v}" ${v === (ev.remind || 0) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <div class="field full"><span class="small muted" style="font-weight:600">Catégorie</span>
          <div class="row wrap" id="ev-cats" style="margin-top:6px"></div></div>
        <label class="field full"><span>Notes</span><textarea id="ev-notes" rows="2">${App.esc(ev.notes || '')}</textarea></label>
      </div>
      <div class="row wrap" style="margin-top:16px">
        ${existing ? `<button class="btn danger ghost" id="ev-del">${App.icon('trash', 16)}Supprimer</button><button class="btn ghost" id="ev-dup">${App.icon('layers', 16)}Dupliquer</button>` : ''}
        <span class="spacer"></span><button class="btn ghost" data-close>Annuler</button><button class="btn primary" id="ev-save">Enregistrer</button>
      </div>`;
    const m = App.modal(existing ? 'Modifier l\'évènement' : 'Nouvel évènement', html);
    const $ = (s) => m.el.querySelector(s);
    let cat = ev.cat;
    let days = (ev.days && ev.days.length ? ev.days : [startD.getDay()]).slice();
    const sync = () => {
      const all = $('#ev-allday').checked, rep = $('#ev-repeat').value;
      m.el.querySelectorAll('.ev-t').forEach((x) => x.classList.toggle('hidden', all));
      m.el.querySelectorAll('.ev-multi').forEach((x) => x.classList.toggle('hidden', !all));
      m.el.querySelectorAll('.ev-rep').forEach((x) => x.classList.toggle('hidden', rep === 'none'));
      $('.ev-iv').classList.toggle('hidden', rep === 'none' || rep === 'weekdays');
      $('.ev-days').classList.toggle('hidden', rep !== 'weekly');
      $('.ev-nth').classList.toggle('hidden', rep !== 'monthly');
      $('#ev-unit').textContent = UNIT[rep] || '';
    };
    sync(); $('#ev-allday').onchange = sync; $('#ev-repeat').onchange = sync;
    let picked = startD;
    $('#ev-date').onchange = () => {
      if (!$('#ev-date').value) return;
      const d = App.parseKey($('#ev-date').value);
      $('#ev-nth').innerHTML = nthOptions(d, +$('#ev-nth').value);
      // hors série, le jour coché suit la date choisie
      if (!isSeries && days.length === 1 && days[0] === picked.getDay()) {
        days = [d.getDay()]; m.el.querySelectorAll('[data-day]').forEach((x) => x.classList.toggle('on', days.includes(+x.dataset.day)));
      }
      picked = d;
    };
    $('#ev-days').onclick = (e) => { const b = e.target.closest('[data-day]'); if (!b) return; const d = +b.dataset.day; days = days.includes(d) ? days.filter((x) => x !== d) : days.concat(d); if (!days.length) days = [d]; m.el.querySelectorAll('[data-day]').forEach((x) => x.classList.toggle('on', days.includes(+x.dataset.day))); };
    const drawCats = () => {
      cat = catOf(cat).id;
      $('#ev-cats').innerHTML = cats().map((c) => `<button type="button" class="chip" data-cat="${App.esc(c.id)}" aria-pressed="${c.id === cat}" style="${c.id === cat ? 'outline:2px solid ' + App.esc(c.color) : ''}"><span class="dot" style="background:${App.esc(c.color)}"></span>${App.esc(c.name)}</button>`).join('')
        + `<button type="button" class="chip" data-catnew>${App.icon('plus', 14)}Catégorie</button>`;
    };
    drawCats();
    $('#ev-cats').onclick = (e) => {
      if (e.target.closest('[data-catnew]')) { manageCats((created) => { if (created) cat = created; drawCats(); }); return; }
      const b = e.target.closest('[data-cat]'); if (!b) return; cat = b.dataset.cat; drawCats();
    };
    $('#ev-start').onchange = () => { // garde la durée quand on déplace le début
      const s = $('#ev-start').value, e = $('#ev-end').value;
      const dur = toMin(e) - toMin(ev.start); if (s && e && dur > 0) $('#ev-end').value = fromMin(toMin(s) + dur);
      ev.start = s;
    };
    setTimeout(() => $('#ev-title').focus(), 50);
    const collect = () => {
      const title = $('#ev-title').value.trim();
      if (!title) { $('#ev-title').focus(); App.toast('Donnez un titre'); return null; }
      const all = $('#ev-allday').checked, rep = $('#ev-repeat').value;
      const date = $('#ev-date').value || App.dateKey();
      const upd = Object.assign({}, ev, {
        title, date, allDay: all, start: $('#ev-start').value || '09:00', end: all ? '' : $('#ev-end').value,
        cat, notes: $('#ev-notes').value.trim(), loc: $('#ev-loc').value.trim(), remind: +$('#ev-remind').value, repeat: rep,
      });
      const ed = $('#ev-enddate').value; upd.endDate = all && ed && ed > date ? ed : undefined;
      if (rep === 'none') { delete upd.interval; delete upd.days; delete upd.nth; delete upd.until; }
      else {
        const iv = Math.max(1, +$('#ev-interval').value || 1); if (iv > 1 && rep !== 'weekdays') upd.interval = iv; else delete upd.interval;
        if (rep === 'weekly') upd.days = days.slice(); else delete upd.days;
        const nth = +$('#ev-nth').value; if (rep === 'monthly' && nth) upd.nth = nth; else delete upd.nth;
        upd.until = $('#ev-until').value || undefined;
      }
      if (upd.end && toMin(upd.end) === toMin(upd.start)) upd.end = '';
      Object.keys(upd).forEach((k) => upd[k] === undefined && delete upd[k]);
      return overnight(upd);
    };
    const done = () => { m.close(); onDone && onDone(); };
    $('#ev-save').onclick = () => {
      const upd = collect(); if (!upd) return;
      if (!isSeries) { saveEvent(upd); return done(); }
      // Série : demander la portée de la modification
      const norm = (a) => (a || []).slice().sort().join();
      const origDays = existing.days && existing.days.length ? existing.days : [startD.getDay()];
      const sameDays = upd.repeat !== 'weekly' || norm(upd.days) === norm(origDays);
      const changedRule = ['repeat', 'interval', 'until'].some((k) => String(upd[k] || '') !== String(existing[k] || '')) || !!upd.nth !== !!existing.nth || !sameDays;
      scopeAsk('Modifier l\'évènement récurrent', !changedRule, (scope) => {
        if (scope === 'one') {
          skipDay(existing.id, occDate);
          saveEvent(asSingle(Object.assign({}, upd, { id: App.uid(), repeat: 'none' })));
          return done();
        }
        // Date affichée changée : la série est décalée d'autant de jours
        const shift = dn(App.parseKey(upd.date)) - dn(App.parseKey(occDate));
        const moved = (k) => App.dateKey(addDays(App.parseKey(k), shift));
        if (shift && upd.repeat === 'weekly' && sameDays && upd.days.length === 1) upd.days = [(upd.days[0] + shift % 7 + 7) % 7];
        if (scope === 'following' && occDate > existing.date) {
          endBefore(existing.id, occDate);
          saveEvent(Object.assign({}, upd, { id: App.uid(), exceptions: (existing.exceptions || []).filter((d) => d > occDate).map(moved) }));
        } else {
          // Toute la série : les occurrences passées restent
          const span = spanDays(upd);
          if (upd.repeat === 'none') { if (!shift) upd.date = existing.date; delete upd.exceptions; }
          else {
            upd.date = moved(existing.date);
            if (upd.exceptions) upd.exceptions = upd.exceptions.map(moved);
            if (upd.until && upd.until === existing.until) upd.until = moved(upd.until);
          }
          if (upd.endDate) upd.endDate = App.dateKey(addDays(App.parseKey(upd.date), span));
          saveEvent(upd);
        }
        done();
      });
    };
    if (existing) {
      $('#ev-dup').onclick = () => { const upd = collect(); if (!upd) return; $('#ev-dup').disabled = true; const copy = Object.assign({}, upd, { id: App.uid(), title: upd.title + ' (copie)' }); delete copy.exceptions; saveEvent(copy); App.toast('Évènement dupliqué'); done(); };
      $('#ev-del').onclick = () => {
        if (!isSeries) { if (confirm('Supprimer « ' + existing.title + ' » ?')) { removeEvent(existing.id); done(); } return; }
        scopeAsk('Supprimer l\'évènement récurrent', true, (scope) => {
          if (scope === 'one') skipDay(existing.id, occDate);
          else if (scope === 'following' && occDate > existing.date) endBefore(existing.id, occDate);
          else removeEvent(existing.id);
          done();
        });
      };
    }
  }
  function scopeAsk(title, allowOne, cb, onCancel) {
    let chosen = false;
    const m = App.modal(title, `<p class="muted" style="margin-top:0">Cet évènement fait partie d'une série.</p><div class="stack">
      ${allowOne ? `<button class="btn" data-s="one">Cette occurrence seulement</button>` : ''}
      <button class="btn" data-s="following">Cette occurrence et les suivantes</button>
      <button class="btn primary" data-s="all">Toute la série</button></div>`, { onClose: () => { if (!chosen && onCancel) onCancel(); } });
    m.el.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => { if (chosen) return; chosen = true; m.close(); cb(b.dataset.s); });
  }

  /* ================= Catégories : créer, renommer, recolorer, supprimer ================= */
  // Chaque action est enregistrée tout de suite. onDone(id créé le plus récemment) à la fermeture.
  function manageCats(onDone) {
    let created = null, removing = null;
    const known = (id) => cats().some((c) => c.id === id);
    const inCat = (e, id) => e.cat === id || (!known(e.cat) && cats()[0].id === id); // catégorie disparue : comptée dans la première
    const taken = (name, but) => cats().some((c) => c.id !== but && App.normalize(c.name) === App.normalize(name));
    const nEv = (n) => n + ' évènement' + (n > 1 ? 's' : '');
    const m = App.modal('Catégories de l\'agenda', `
      <form class="cat-row cat-new" id="mc-new"><input type="color" id="mc-color" aria-label="Couleur de la nouvelle catégorie"><input type="text" id="mc-name" maxlength="40" placeholder="Nouvelle catégorie" aria-label="Nom de la nouvelle catégorie" autocomplete="off"><button class="btn primary sm" type="submit">${App.icon('plus', 14)}Créer</button></form>
      <div id="mc-list"></div>
      <p class="small muted" style="margin:10px 0 0">Touchez la couleur ou le nom pour les modifier : c'est enregistré aussitôt.</p>
      <div class="row" style="margin-top:14px"><span class="spacer"></span><button class="btn" data-close>Terminé</button></div>`, { onClose: () => { if (onDone) onDone(created && known(created) ? created : null); } });
    const $ = (s) => m.el.querySelector(s);
    const freeColor = () => App.ACCENTS.find((a) => !cats().some((c) => c.color === a)) || App.ACCENTS[cats().length % App.ACCENTS.length];
    const draw = () => {
      const list = cats(), evs = events();
      $('#mc-list').innerHTML = list.map((c) => {
        const n = evs.filter((e) => inCat(e, c.id)).length, id = App.esc(c.id);
        if (removing === c.id) return `<div class="cat-del"><p>Supprimer « ${App.esc(c.name)} » ?${n ? ' ' + nEv(n) + ' à déplacer vers :' : ''}</p>
          <div class="row wrap">${n ? `<select id="mc-to" aria-label="Déplacer vers">${list.filter((x) => x.id !== c.id).map((x) => `<option value="${App.esc(x.id)}">${App.esc(x.name)}</option>`).join('')}</select>` : ''}<span class="spacer"></span><button class="btn sm" data-mno>Annuler</button><button class="btn sm danger" data-myes="${id}">Supprimer</button></div></div>`;
        return `<div class="cat-row"><input type="color" value="${App.esc(c.color)}" data-mc="${id}" aria-label="Couleur de ${App.esc(c.name)}"><input type="text" value="${App.esc(c.name)}" maxlength="40" data-mn="${id}" aria-label="Nom de la catégorie"><span class="small faint cat-n" title="${nEv(n)}">${n}</span><button class="icon-btn" data-md="${id}" aria-label="Supprimer ${App.esc(c.name)}" title="Supprimer">${App.icon('trash', 16)}</button></div>`;
      }).join('');
    };
    const patch = (id, o) => S.set('categories', cats().map((c) => c.id === id ? Object.assign({}, c, o) : c));
    $('#mc-color').value = freeColor(); draw();
    $('#mc-new').onsubmit = (e) => {
      e.preventDefault();
      const name = $('#mc-name').value.trim(); if (!name) { $('#mc-name').focus(); return App.toast('Donnez un nom à la catégorie'); }
      if (taken(name)) return App.toast('« ' + name + ' » existe déjà');
      created = App.uid(); S.set('categories', cats().concat({ id: created, name, color: $('#mc-color').value }));
      $('#mc-name').value = ''; $('#mc-color').value = freeColor(); draw(); App.toast('Catégorie « ' + name + ' » créée');
    };
    $('#mc-list').addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.mc) patch(t.dataset.mc, { color: t.value });
      if (t.dataset.mn) {
        const id = t.dataset.mn, old = catOf(id).name, name = t.value.trim();
        if (!name || taken(name, id)) { t.value = old; App.toast(name ? '« ' + name + ' » existe déjà' : 'Le nom ne peut pas être vide'); return; }
        t.value = name; patch(id, { name });
      }
    });
    $('#mc-list').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset.mn) e.target.blur(); });
    $('#mc-list').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.md) { if (cats().length < 2) return App.toast('Gardez au moins une catégorie'); removing = b.dataset.md; draw(); }
      else if ('mno' in b.dataset) { removing = null; draw(); }
      else if (b.dataset.myes) {
        const id = b.dataset.myes, name = catOf(id).name, to = $('#mc-to') && $('#mc-to').value;
        if (to) S.set('events', events().map((x) => inCat(x, id) ? Object.assign({}, x, { cat: to }) : x));
        const rest = cats().filter((c) => c.id !== id); S.set('categories', rest);
        const p = prefs(); savePrefs({ hidden: (p.hidden || []).filter((h) => h !== id), defaultCat: p.defaultCat === id ? (to || rest[0].id) : p.defaultCat });
        removing = null; draw(); App.toast('Catégorie « ' + name + ' » supprimée');
      }
    });
  }

  /* ================= Personnalisation ================= */
  function customize(onDone) {
    const p = prefs();
    const hours = Array.from({ length: 25 }, (_, i) => i);
    const notif = 'Notification' in window ? Notification.permission : 'unsupported';
    const m = App.modal('Personnaliser le calendrier', `
      <h3 style="margin-top:0">Affichage</h3>
      <div class="fields">
        <label class="field"><span>Début de journée</span><select id="p-ds">${hours.slice(0, 24).map((h) => `<option ${h === p.dayStart ? 'selected' : ''} value="${h}">${App.pad(h)}:00</option>`).join('')}</select></label>
        <label class="field"><span>Fin de journée</span><select id="p-de">${hours.slice(1).map((h) => `<option ${h === p.dayEnd ? 'selected' : ''} value="${h}">${App.pad(h)}:00</option>`).join('')}</select></label>
        <label class="field"><span>Semaine commence le</span><select id="p-ws"><option value="1" ${p.weekStart === 1 ? 'selected' : ''}>Lundi</option><option value="0" ${p.weekStart === 0 ? 'selected' : ''}>Dimanche</option><option value="6" ${p.weekStart === 6 ? 'selected' : ''}>Samedi</option></select></label>
        <label class="field"><span>Hauteur d'une heure</span><select id="p-hh">${[[40, 'Compacte'], [56, 'Normale'], [76, 'Large'], [100, 'Très large']].map(([v, l]) => `<option value="${v}" ${v === p.hourHeight ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="field full row"><input type="checkbox" id="p-wn" ${p.showWeekNumbers ? 'checked' : ''}> Afficher les numéros de semaine</label>
        <label class="field full row"><input type="checkbox" id="p-hol" ${p.holidays ? 'checked' : ''}> Afficher les jours fériés (France)</label>
      </div>
      <h3 style="margin-top:18px">Nouveaux évènements</h3>
      <div class="fields">
        <label class="field"><span>Durée par défaut</span><select id="p-dur">${[[15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 h'], [90, '1 h 30'], [120, '2 h']].map(([v, l]) => `<option value="${v}" ${v === p.defaultDuration ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="field"><span>Catégorie par défaut</span><select id="p-dc">${cats().map((c) => `<option value="${c.id}" ${c.id === p.defaultCat ? 'selected' : ''}>${App.esc(c.name)}</option>`).join('')}</select></label>
        <label class="field"><span>Rappel par défaut</span><select id="p-rm">${REMIND.map(([v, l]) => `<option value="${v}" ${v === p.defaultRemind ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <div class="field"><span>Notifications</span><div class="small muted">${notif === 'granted' ? 'Autorisées ✓' : notif === 'denied' ? 'Refusées dans le navigateur' : notif === 'unsupported' ? 'Non prises en charge ici' : `<button class="btn sm" id="p-notif">Autoriser</button>`}</div></div>
      </div>
      <p class="small muted" style="margin:6px 0 0">Les rappels s'affichent quand l'app est ouverte (ou en arrière-plan récent). Sur iPhone, installez l'app sur l'écran d'accueil pour recevoir les notifications.</p>
      <button class="btn sm" id="p-cats" style="margin-top:14px">${App.icon('filter', 14)}Gérer les catégories</button>
      <div class="row" style="margin-top:18px"><span class="spacer"></span><button class="btn primary" id="p-save">Enregistrer</button></div>`);
    const $ = (s) => m.el.querySelector(s);
    $('#p-cats').onclick = () => manageCats(() => { const sel = $('#p-dc'), v = sel.value; sel.innerHTML = cats().map((c) => `<option value="${App.esc(c.id)}">${App.esc(c.name)}</option>`).join(''); sel.value = catOf(v).id; if (onDone) onDone(); });
    const nb = $('#p-notif'); if (nb) nb.onclick = () => Notification.requestPermission().then((r) => { nb.replaceWith(document.createTextNode(r === 'granted' ? 'Autorisées ✓' : 'Refusées')); });
    $('#p-save').onclick = () => {
      let ds = +$('#p-ds').value, de = +$('#p-de').value; if (de <= ds) de = Math.min(24, ds + 1);
      savePrefs({ dayStart: ds, dayEnd: de, weekStart: +$('#p-ws').value, hourHeight: +$('#p-hh').value, showWeekNumbers: $('#p-wn').checked, holidays: $('#p-hol').checked,
        defaultDuration: +$('#p-dur').value, defaultCat: $('#p-dc').value, defaultRemind: +$('#p-rm').value });
      m.close(); onDone && onDone();
    };
  }

  /* ================= Import / export .ics ================= */
  const RR_DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  function exportIcs() {
    const fmt = (date, time) => date.replace(/-/g, '') + (time ? 'T' + time.replace(':', '') + '00' : '');
    const escI = (s) => String(s || '').replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ecosysteme//FR', 'CALSCALE:GREGORIAN'];
    events().forEach((e) => {
      lines.push('BEGIN:VEVENT', 'UID:' + e.id + '@ecosysteme', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', 'SUMMARY:' + escI(e.title));
      if (e.allDay) lines.push('DTSTART;VALUE=DATE:' + fmt(e.date), 'DTEND;VALUE=DATE:' + fmt(App.dateKey(addDays(App.parseKey(e.endDate || e.date), 1))));
      else lines.push('DTSTART:' + fmt(e.date, e.start), 'DTEND:' + fmt(e.date, e.end || fromMin(toMin(e.start) + 60)));
      if (e.repeat && e.repeat !== 'none') {
        const start = App.parseKey(e.date);
        let r = e.repeat === 'weekdays' ? 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' : 'FREQ=' + { daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY' }[e.repeat];
        if (e.interval > 1) r += ';INTERVAL=' + e.interval;
        if (e.repeat === 'weekly' && e.days && e.days.length) r += ';BYDAY=' + e.days.map((d) => RR_DAYS[d]).join(',');
        if (e.repeat === 'monthly' && e.nth) r += ';BYDAY=' + (e.nth === 5 ? -1 : e.nth) + RR_DAYS[start.getDay()];
        if (e.until) r += ';UNTIL=' + fmt(e.until) + (e.allDay ? '' : 'T235959');
        lines.push('RRULE:' + r);
      }
      (e.exceptions || []).forEach((x) => lines.push(e.allDay ? 'EXDATE;VALUE=DATE:' + fmt(x) : 'EXDATE:' + fmt(x, e.start)));
      if (e.loc) lines.push('LOCATION:' + escI(e.loc));
      if (e.notes) lines.push('DESCRIPTION:' + escI(e.notes));
      if (e.remind) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + escI(e.title), 'TRIGGER:-PT' + e.remind + 'M', 'END:VALARM');
      lines.push('CATEGORIES:' + escI(catOf(e.cat).name), 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ecosysteme.ics';
    document.body.appendChild(a); a.click(); a.remove();
  }
  /** Lit un fichier .ics (Google Agenda, iCloud, Outlook…) et renvoie des évènements au format de l'app. */
  function parseIcs(text) {
    const raw = text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
    const out = []; let cur = null; let inAlarm = false;
    const unesc = (s) => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
    const parseDT = (v) => { // 20250312T140000Z | 20250312
      const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/); if (!m) return null;
      if (m[4] && m[7]) { const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])); return { date: App.dateKey(d), time: App.pad(d.getHours()) + ':' + App.pad(d.getMinutes()) }; }
      return { date: m[1] + '-' + m[2] + '-' + m[3], time: m[4] ? m[4] + ':' + m[5] : null };
    };
    raw.forEach((line) => {
      if (line === 'BEGIN:VEVENT') { cur = { exceptions: [] }; return; }
      if (line === 'BEGIN:VALARM') { inAlarm = true; return; }
      if (line === 'END:VALARM') { inAlarm = false; return; }
      if (line === 'END:VEVENT') { if (cur && cur.title && cur.date) out.push(cur); cur = null; return; }
      if (!cur) return;
      const i = line.indexOf(':'); if (i < 0) return;
      const key = line.slice(0, i), val = line.slice(i + 1), name = key.split(';')[0];
      if (inAlarm) { if (name === 'TRIGGER') { const m = val.match(/-P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/); if (m) cur.remind = (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0); } return; }
      if (name === 'SUMMARY') cur.title = unesc(val);
      else if (name === 'LOCATION') cur.loc = unesc(val);
      else if (name === 'DESCRIPTION') cur.notes = unesc(val).slice(0, 2000);
      else if (name === 'UID') cur.uid = val;
      else if (name === 'DTSTART') { const d = parseDT(val); if (d) { cur.date = d.date; cur.allDay = !d.time; cur.start = d.time || '09:00'; } }
      else if (name === 'DTEND') { const d = parseDT(val); if (d) { if (d.time) { cur.end = d.time; cur._endDate = d.date; } else cur._endExcl = d.date; } }
      else if (name === 'RECURRENCE-ID') { const d = parseDT(val); if (d) cur.recur = d.date; }
      else if (name === 'EXDATE') val.split(',').forEach((x) => { const d = parseDT(x); if (d) cur.exceptions.push(d.date); });
      else if (name === 'RRULE') {
        const r = {}; val.split(';').forEach((kv) => { const [k, v] = kv.split('='); r[k] = v; });
        cur.repeat = { DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly', YEARLY: 'yearly' }[r.FREQ] || 'none';
        if (r.INTERVAL && +r.INTERVAL > 1) cur.interval = +r.INTERVAL;
        if (r.UNTIL) { const d = parseDT(r.UNTIL); if (d) cur.until = d.date; }
        if (r.BYDAY) {
          const parts = r.BYDAY.split(',');
          if (cur.repeat === 'weekly') { cur.days = parts.map((p) => RR_DAYS.indexOf(p.slice(-2))).filter((x) => x >= 0); if (cur.days.join() === '1,2,3,4,5' && !cur.interval) { cur.repeat = 'weekdays'; delete cur.days; } }
          if (cur.repeat === 'monthly') { const m = parts[0].match(/^(-?\d)(\w\w)$/); if (m) cur.nth = +m[1] < 0 ? 5 : +m[1]; }
        }
        if (r.COUNT && !cur.until) cur._count = +r.COUNT;
      }
    });
    // Une occurrence modifiée (RECURRENCE-ID) remplace celle de la série
    out.forEach((e) => { if (e.recur) { const serie = out.find((x) => x.uid === e.uid && !x.recur); if (serie) serie.exceptions.push(e.recur); } });
    const used = new Set();
    return out.map((e) => {
      if (e.allDay && e._endExcl) { const last = App.dateKey(addDays(App.parseKey(e._endExcl), -1)); if (last > e.date) e.endDate = last; }
      if (e._count && e.repeat) { // COUNT → date de la dernière occurrence
        const rule = Object.assign({}, e, { exceptions: [] });
        delete rule.until;
        let d = App.parseKey(e.date);
        for (let i = 0, n = 0; i < 40000 && n < e._count; i++, d = addDays(d, 1)) if (startsOn(rule, d)) { n++; e.until = App.dateKey(d); }
      }
      if (!e.allDay && e._endDate > e.date) e.end = '23:59';
      const clean = e.uid ? e.uid.replace(/@ecosysteme$/, '').replace(/[^\w-]/g, '') : App.uid();
      const own = e.uid && /@ecosysteme$/.test(e.uid); // réimport de notre propre export : même identifiant
      const suffix = e.recur ? '-' + e.recur : '';
      let id = own ? clean + suffix : 'ics-' + clean.slice(0, 40) + suffix;
      if (used.has(id)) id = 'ics-' + clean + suffix;
      used.add(id);
      const ev = { id, title: e.title, date: e.date, start: e.start || '09:00', end: e.end || '', allDay: !!e.allDay, cat: cats()[0].id, repeat: e.repeat || 'none', notes: e.notes || '', loc: e.loc || '' };
      ['endDate', 'interval', 'days', 'nth', 'until', 'remind'].forEach((k) => { if (e[k] != null) ev[k] = e[k]; });
      if (e.exceptions.length) ev.exceptions = e.exceptions;
      return ev;
    });
  }
  function importIcs(onDone) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.ics,text/calendar';
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return;
      f.text().then((txt) => {
        const list = parseIcs(txt);
        if (!list.length) return App.toast('Aucun évènement trouvé dans ce fichier');
        const m = App.modal('Importer ' + list.length + ' évènement(s)', `<p class="muted" style="margin-top:0">${App.esc(f.name)}</p>
          <label class="field"><span>Catégorie</span><select id="im-cat">${cats().map((c) => `<option value="${c.id}">${App.esc(c.name)}</option>`).join('')}</select></label>
          <div class="small muted" style="margin:10px 0;max-height:180px;overflow:auto">${list.slice(0, 50).map((e) => `<div>${e.date} · ${App.esc(e.title)}${e.repeat !== 'none' ? ' <i>(récurrent)</i>' : ''}</div>`).join('')}${list.length > 50 ? '<div>…</div>' : ''}</div>
          <p class="small muted">Les évènements déjà importés (même identifiant) sont mis à jour, pas dupliqués.</p>
          <div class="row"><span class="spacer"></span><button class="btn primary" id="im-go">Importer</button></div>`);
        m.el.querySelector('#im-go').onclick = () => {
          const cat = m.el.querySelector('#im-cat').value;
          S.update('events', [], (l) => { const ids = new Set(list.map((e) => e.id)); return l.filter((x) => !ids.has(x.id)).concat(list.map((e) => Object.assign(e, { cat }))); });
          m.close(); App.toast(list.length + ' évènement(s) importé(s)'); onDone && onDone();
        };
      });
    };
    inp.click();
  }

  /* ================= Rappels ================= */
  const NOTIF_KEY = 'ecocal:notified'; // local à l'appareil, non synchronisé
  function checkReminders() {
    const now = Date.now(); const done = JSON.parse(localStorage.getItem(NOTIF_KEY) || '{}');
    let changed = false;
    [0, 1].forEach((k) => {
      const day = addDays(new Date(), k);
      eventsOn(day, { all: true }).forEach((ev) => {
        if (!ev.remind) return;
        const occ = occurrenceOn(ev, day); if (!occ || !sameDay(occ, day)) return;
        const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, ev.allDay ? 9 * 60 : toMin(ev.start)).getTime() - (ev.allDay ? Math.max(0, ev.remind - 540) : ev.remind) * 60000;
        const key = ev.id + '@' + App.dateKey(day);
        if (now >= at && now - at < 30 * 60000 && !done[key]) {
          done[key] = now; changed = true;
          const body = (ev.allDay ? 'Toute la journée' : ev.start + (ev.end ? ' – ' + ev.end : '')) + (ev.loc ? ' · ' + ev.loc : '');
          notify(ev.title, body);
        }
      });
    });
    if (changed) { Object.keys(done).forEach((k) => { if (now - done[k] > 3 * 86400000) delete done[k]; }); localStorage.setItem(NOTIF_KEY, JSON.stringify(done)); }
  }
  function notify(title, body) {
    App.toast('Rappel : ' + title + ' — ' + body, 6000);
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const opts = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: title };
    if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then((r) => r.showNotification(title, opts)).catch(() => { try { new Notification(title, opts); } catch (e) { /* */ } });
    else try { new Notification(title, opts); } catch (e) { /* */ }
  }

  /* ================= Rendu ================= */
  let cursor = new Date();
  let view = null;
  let nowTimer = null;
  let query = '';

  function render(el) {
    const p = prefs();
    if (!view) view = window.innerWidth < 640 && p.view === 'week' ? 'day' : p.view;
    const title = view === 'month' ? cursor.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
      : view === 'week' ? weekTitle() : view === 'list' ? 'Prochains évènements' : cursor.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    el.innerHTML = `
      <div class="cal-toolbar">
        <div class="cal-title">${title}${view === 'week' && p.showWeekNumbers ? ` <span class="cal-wk">S${isoWeek(startOfWeek(cursor))}</span>` : ''}</div>
        ${view !== 'list' ? `<div class="row"><button class="icon-btn" id="c-prev" aria-label="Précédent">${App.icon('left')}</button>
        <button class="btn sm" id="c-today">Aujourd'hui</button>
        <button class="icon-btn" id="c-next" aria-label="Suivant">${App.icon('right')}</button></div>` : ''}
        <span class="spacer"></span>
        <div class="seg" id="c-view">${[['month', 'Mois'], ['week', 'Semaine'], ['day', 'Jour'], ['list', 'Liste']].map(([v, l]) => `<button data-v="${v}" class="${v === view ? 'on' : ''}">${l}</button>`).join('')}</div>
        <button class="btn sm" data-cats>${App.icon('filter', 15)}Catégories</button>
        <button class="icon-btn" id="c-custom" aria-label="Personnaliser" title="Personnaliser">${App.icon('settings')}</button>
        <button class="btn primary sm" id="c-add">${App.icon('plus', 16)}Nouveau</button>
      </div>
      <div class="cal-quick"><span class="cal-quick-ic">${App.icon('zap', 16)}</span><input type="text" id="c-quick" placeholder="Ajout rapide : « Cours de russe demain 18h-19h30 #cours @ Institut »" autocomplete="off"><span class="small muted cal-quick-prev" id="c-qprev"></span></div>
      <div class="cal-side"><div id="c-main"></div>
        <aside class="stack">
          <div class="card flat"><div class="card-title">${App.icon('clock', 15)}À venir</div><div id="c-agenda"></div></div>
          <div class="card flat"><div class="card-title">${App.icon('filter', 15)}Catégories</div>
            ${cats().map((c) => `<button class="cat-toggle ${(p.hidden || []).includes(c.id) ? 'off' : ''}" data-tog="${c.id}"><span class="dot" style="background:${c.color}"></span>${App.esc(c.name)}<span class="spacer"></span><span class="small faint">${(p.hidden || []).includes(c.id) ? 'masqué' : ''}</span></button>`).join('')}
            <button class="btn sm" data-cats style="margin-top:8px">${App.icon('edit', 14)}Créer, modifier, supprimer</button>
            <div class="row wrap" style="margin-top:12px"><button class="btn sm" id="c-ics">${App.icon('download', 14)}Exporter .ics</button><button class="btn sm" id="c-imp">${App.icon('upload', 14)}Importer .ics</button></div></div>
        </aside></div>`;
    const rerender = () => render(el);
    const step = (dir) => {
      if (view === 'month') cursor = new Date(cursor.getFullYear(), cursor.getMonth() + dir, 1);
      else cursor = addDays(cursor, dir * (view === 'week' ? 7 : 1));
      rerender();
    };
    const $ = (s) => el.querySelector(s);
    if ($('#c-prev')) { $('#c-prev').onclick = () => step(-1); $('#c-next').onclick = () => step(1); $('#c-today').onclick = () => { cursor = new Date(); rerender(); }; }
    $('#c-view').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; view = b.dataset.v; savePrefs({ view }); rerender(); };
    $('#c-add').onclick = () => editEvent(null, App.dateKey(view === 'month' || view === 'list' ? new Date() : cursor), null, rerender);
    $('#c-custom').onclick = () => customize(rerender);
    el.querySelectorAll('[data-cats]').forEach((b) => b.onclick = () => manageCats(rerender));
    $('#c-ics').onclick = exportIcs;
    $('#c-imp').onclick = () => importIcs(rerender);
    el.querySelectorAll('[data-tog]').forEach((b) => b.onclick = () => { const h = new Set(prefs().hidden || []); h.has(b.dataset.tog) ? h.delete(b.dataset.tog) : h.add(b.dataset.tog); savePrefs({ hidden: [...h] }); rerender(); });
    // Saisie rapide : aperçu en direct, Entrée = créer, Maj+Entrée = ouvrir l'éditeur
    const q = $('#c-quick'), prev = $('#c-qprev');
    q.oninput = () => {
      const r = parseQuick(q.value); if (!q.value.trim()) { prev.textContent = ''; return; }
      prev.textContent = '→ ' + (r.date ? App.parseKey(r.date).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) : 'aujourd\'hui') + (r.start ? ' ' + r.start + (r.end ? '–' + r.end : '') : r.date ? ' (journée)' : '') + (r.cat ? ' · ' + catOf(r.cat).name : '') + (r.loc ? ' · ' + r.loc : '');
    };
    q.onkeydown = (e) => {
      if (e.key !== 'Enter' || !q.value.trim()) return;
      const r = parseQuick(q.value); if (!r.title) return App.toast('Ajoutez un titre');
      const ev = quickEvent(r);
      if (e.shiftKey) { editEvent(null, ev.date, ev.start, rerender, ev); return; }
      saveEvent(ev); App.toast('« ' + ev.title + ' » ajouté le ' + App.parseKey(ev.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }));
      cursor = App.parseKey(ev.date); rerender(); setTimeout(() => el.querySelector('#c-quick').focus(), 30);
    };
    renderAgenda($('#c-agenda'), 14, rerender);
    const main = $('#c-main');
    if (view === 'month') renderMonth(main, rerender);
    else if (view === 'list') renderList(main, rerender);
    else renderTimeGrid(main, view === 'week' ? 7 : 1, rerender);

    // Glisser horizontalement (mobile) pour changer de période
    let sx = null, sy = null;
    main.addEventListener('touchstart', (e) => { if (e.target.closest('.cal-block')) { sx = null; return; } sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    main.addEventListener('touchend', (e) => { if (sx == null || view === 'list') return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1); sx = null; });
  }
  function weekTitle() {
    const s = startOfWeek(cursor), e = addDays(s, 6);
    return s.getMonth() === e.getMonth() ? s.getDate() + ' – ' + e.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
      : s.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' – ' + e.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  const dayLabel = (d) => sameDay(d, new Date()) ? 'Aujourd\'hui' : sameDay(d, addDays(new Date(), 1)) ? 'Demain' : d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });

  function renderAgenda(box, days, rerender) {
    const list = upcoming(days).slice(0, 12);
    const tasks = [0, 1, 2].flatMap((k) => sourceItemsOn(addDays(new Date(), k)).filter((t) => !t.done).map((t) => ({ t, day: addDays(new Date(), k) }))).slice(0, 5);
    if (!list.length && !tasks.length) { box.innerHTML = '<div class="small muted">Rien de prévu. Profitez-en !</div>'; return; }
    box.innerHTML = list.map((o, i) => {
      const c = catOf(o.ev.cat).color;
      return `<div class="agenda-item" data-i="${i}" style="--c:${c}"><div class="agenda-bar"></div><div><div class="agenda-time">${dayLabel(o.day)} · ${timeLabel(o.ev)}</div><div style="font-weight:600">${App.esc(o.ev.title)}</div>${o.ev.loc ? `<div class="small muted">${App.esc(o.ev.loc)}</div>` : ''}</div></div>`;
    }).join('') + tasks.map((o, i) => `<div class="agenda-item" data-t="${i}" style="--c:${o.t.color || 'var(--muted)'}"><div class="agenda-bar" style="border-radius:3px;opacity:.6"></div><div><div class="agenda-time">${dayLabel(o.day)} · ${App.esc(o.t.kind || 'tâche')}</div><div style="font-weight:500">${App.esc(o.t.title)}</div></div></div>`).join('');
    box.querySelectorAll('[data-i]').forEach((it) => it.onclick = () => { const o = list[+it.dataset.i]; editEvent(events().find((x) => x.id === o.ev.id), App.dateKey(o.day), null, rerender); });
    box.querySelectorAll('[data-t]').forEach((it) => it.onclick = () => { const o = tasks[+it.dataset.t]; if (o.t.onOpen) o.t.onOpen(); });
  }

  function renderMonth(box, rerender) {
    const p = prefs();
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const gridStart = startOfWeek(first);
    const today = new Date();
    const wn = p.showWeekNumbers;
    let html = `<div class="cal-month ${wn ? 'with-wn' : ''}">`;
    if (wn) html += '<div class="cal-dow cal-wn">sem.</div>';
    for (let i = 0; i < 7; i++) html += '<div class="cal-dow">' + DOW[(p.weekStart + i) % 7] + '</div>';
    for (let i = 0; i < 42; i++) {
      const d = addDays(gridStart, i);
      if (i === 35 && d.getMonth() !== cursor.getMonth()) break;
      if (wn && i % 7 === 0) html += `<div class="cal-wn">${isoWeek(addDays(d, 3))}</div>`;
      const evs = eventsOn(d); const src = sourceItemsOn(d); const hol = holidayOn(d);
      const max = 3;
      html += `<div class="cal-cell ${d.getMonth() !== cursor.getMonth() ? 'out' : ''} ${sameDay(d, today) ? 'today' : ''} ${hol ? 'hol' : ''}" data-d="${App.dateKey(d)}">
        <div class="cal-num">${d.getDate()}</div>
        ${hol ? `<div class="cal-hol" title="Jour férié">${App.esc(hol)}</div>` : ''}
        ${evs.slice(0, max).map((e) => `<div class="cal-ev ${e.endDate ? 'multi' : ''}" data-ev="${e.id}" style="--c:${catOf(e.cat).color}" title="${App.esc(e.title)}">${e.allDay ? '' : '<span class="faint">' + e.start + '</span> '}${App.esc(e.title)}</div>`).join('')}
        ${src.slice(0, Math.max(0, max - evs.length)).map((t, k) => `<div class="cal-ev src ${t.done ? 'done' : ''}" data-src="${k}" style="--c:${t.color || 'var(--muted)'}">${App.esc(t.title)}</div>`).join('')}
        ${evs.length + src.length > max ? `<div class="cal-more">+${evs.length + src.length - max} autre(s)</div>` : ''}</div>`;
    }
    box.innerHTML = html + '</div>';
    box.querySelectorAll('.cal-cell').forEach((c) => c.onclick = (e) => {
      const evEl = e.target.closest('[data-ev]');
      if (evEl) return editEvent(events().find((x) => x.id === evEl.dataset.ev), c.dataset.d, null, rerender);
      const srcEl = e.target.closest('[data-src]');
      if (srcEl) { const it = sourceItemsOn(App.parseKey(c.dataset.d))[+srcEl.dataset.src]; return it && it.onOpen && it.onOpen(); }
      if (window.innerWidth < 640 || e.target.closest('.cal-more')) { cursor = App.parseKey(c.dataset.d); view = 'day'; return rerender(); }
      editEvent(null, c.dataset.d, null, rerender);
    });
  }

  /** Vue liste : 30 prochains jours (puis plus loin à la demande), ou résultats de recherche sur tous les évènements */
  function renderList(box, rerender) {
    box.innerHTML = `<div class="card cal-list"><div class="row" style="margin-bottom:12px"><input type="search" id="cl-q" placeholder="Rechercher un évènement, un lieu, une note…" value="${App.esc(query)}"></div><div id="cl-body"></div></div>`;
    const body = box.querySelector('#cl-body');
    let span = 30; // jours affichés
    const draw = () => {
      const q = App.normalize(query);
      let html = '';
      if (q) {
        const found = events().filter((e) => App.normalize(e.title + ' ' + (e.loc || '') + ' ' + (e.notes || '')).includes(q));
        html = found.length ? found.sort((a, b) => a.date < b.date ? 1 : -1).map((e) => `<div class="agenda-item" data-ev="${e.id}" style="--c:${catOf(e.cat).color}"><div class="agenda-bar"></div><div><div class="agenda-time">${App.parseKey(e.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })} · ${timeLabel(e)}${e.repeat && e.repeat !== 'none' ? ' · ' + App.esc(describeRepeat(e)) : ''}</div><div style="font-weight:600">${App.esc(e.title)}</div>${e.loc ? `<div class="small muted">${App.esc(e.loc)}</div>` : ''}</div></div>`).join('') : '<div class="empty">Aucun résultat</div>';
      } else {
        const today = new Date();
        for (let i = 0; i < span; i++) {
          const d = addDays(today, i); const evs = eventsOn(d); const hol = holidayOn(d); const src = sourceItemsOn(d);
          if (!evs.length && !hol && !src.length) continue;
          html += `<div class="cal-list-day ${i === 0 ? 'today' : ''}"><div class="cal-list-date"><b>${d.getDate()}</b><span>${DOW[d.getDay()]} ${d.toLocaleDateString('fr-FR', { month: 'short' })}</span></div><div style="flex:1">
            ${hol ? `<div class="cal-hol" style="margin-bottom:4px">${App.esc(hol)}</div>` : ''}
            ${evs.map((e) => `<div class="agenda-item" data-ev="${e.id}" data-d="${App.dateKey(d)}" style="--c:${catOf(e.cat).color}"><div class="agenda-bar"></div><div><div class="agenda-time">${timeLabel(e)}${e.repeat && e.repeat !== 'none' ? ' · ' + App.icon('repeat', 12) : ''}</div><div style="font-weight:600">${App.esc(e.title)}</div>${e.loc ? `<div class="small muted">${App.esc(e.loc)}</div>` : ''}</div></div>`).join('')}
            ${src.map((t, k) => `<div class="agenda-item" data-src="${k}" data-d="${App.dateKey(d)}" style="--c:${t.color || 'var(--muted)'}"><div class="agenda-bar" style="opacity:.6"></div><div><div class="agenda-time">${App.esc(t.kind || 'tâche')}</div><div class="${t.done ? 'faint' : ''}" style="${t.done ? 'text-decoration:line-through' : ''}">${App.esc(t.title)}</div></div></div>`).join('')}
          </div></div>`;
        }
        if (!html) html = `<div class="empty">Rien de prévu dans les ${span} prochains jours.</div>`;
        if (span < 365) html += '<div style="text-align:center;margin-top:12px"><button class="btn sm" id="cl-more">Voir plus loin</button></div>';
      }
      body.innerHTML = html;
      const more = body.querySelector('#cl-more'); if (more) more.onclick = () => { span += 60; draw(); };
      body.querySelectorAll('[data-ev]').forEach((it) => it.onclick = () => editEvent(events().find((x) => x.id === it.dataset.ev), it.dataset.d || null, null, rerender));
      body.querySelectorAll('[data-src]').forEach((it) => it.onclick = () => { const t = sourceItemsOn(App.parseKey(it.dataset.d))[+it.dataset.src]; if (t && t.onOpen) t.onOpen(); });
    };
    const inp = box.querySelector('#cl-q'); inp.oninput = () => { query = inp.value; draw(); };
    draw();
  }

  function renderTimeGrid(box, nDays, rerender) {
    const p = prefs();
    const H = p.hourHeight, start = p.dayStart, end = p.dayEnd;
    const first = nDays === 7 ? startOfWeek(cursor) : midnight(cursor);
    const days = Array.from({ length: nDays }, (_, i) => addDays(first, i));
    const cols = '56px repeat(' + nDays + ', 1fr)';
    const today = new Date();
    let html = `<div class="cal-week"><div class="cal-week-head" style="grid-template-columns:${cols}"><div class="small faint" style="align-self:center">${p.showWeekNumbers ? 'S' + isoWeek(first) : ''}</div>` +
      days.map((d) => `<div data-d="${App.dateKey(d)}" class="${sameDay(d, today) ? 'today' : ''}">${DOW[d.getDay()]}<b>${d.getDate()}</b></div>`).join('') + '</div>';
    html += `<div class="cal-allday" style="grid-template-columns:${cols}"><div class="cal-hour" style="transform:none;padding-top:4px">jour</div>` +
      days.map((d) => { const hol = holidayOn(d); return '<div>' + (hol ? `<div class="cal-hol">${App.esc(hol)}</div>` : '') + eventsOn(d).filter((e) => e.allDay).map((e) => `<div class="cal-ev" data-ev="${e.id}" data-d="${App.dateKey(d)}" style="--c:${catOf(e.cat).color}">${App.esc(e.title)}</div>`).join('') + sourceItemsOn(d).map((t, k) => `<div class="cal-ev src ${t.done ? 'done' : ''}" data-src="${k}" data-d="${App.dateKey(d)}" style="--c:${t.color || 'var(--muted)'}">${App.esc(t.title)}</div>`).join('') + '</div>'; }).join('') + '</div>';
    html += `<div class="cal-scroll"><div class="cal-body" style="grid-template-columns:${cols};height:${(end - start) * H}px"><div class="cal-hours">`;
    for (let h = start; h < end; h++) html += `<div class="cal-hour" style="height:${H}px">${h === start ? '' : App.pad(h) + ':00'}</div>`;
    html += '</div>';
    days.forEach((d) => {
      const evs = eventsOn(d).filter((e) => !e.allDay);
      // Mise en colonnes des évènements qui se chevauchent
      const placed = []; const lanes = [];
      evs.forEach((e) => {
        const s = toMin(e.start), f = Math.max(s + 30, e.end ? toMin(e.end) : s + 60);
        let lane = lanes.findIndex((le) => le <= s); if (lane < 0) { lane = lanes.length; lanes.push(0); }
        lanes[lane] = f; placed.push({ e, s, f, lane });
      });
      const nl = Math.max(1, lanes.length);
      html += `<div class="cal-col ${sameDay(d, today) ? 'today' : ''}" data-d="${App.dateKey(d)}" style="background-size:100% ${H}px">` +
        placed.map(({ e, s, f, lane }) => {
          const top = (s - start * 60) / 60 * H, hgt = Math.max(20, (f - s) / 60 * H - 2);
          if (f <= start * 60 || s >= end * 60) return '';
          return `<div class="cal-block" data-ev="${e.id}" data-d="${App.dateKey(d)}" style="--c:${catOf(e.cat).color};top:${top}px;height:${hgt}px;left:calc(${lane / nl * 100}% + 3px);width:calc(${100 / nl}% - 6px);right:auto"><b>${App.esc(e.title)}</b><span>${timeLabel(e)}${e.loc ? ' · ' + App.esc(e.loc) : ''}</span><i class="cal-resize" aria-hidden="true"></i></div>`;
        }).join('') +
        (sameDay(d, today) ? `<div class="cal-now" style="top:${((today.getHours() * 60 + today.getMinutes()) - start * 60) / 60 * H}px"></div>` : '') + '</div>';
    });
    box.innerHTML = html + '</div></div></div>';

    const scroller = box.querySelector('.cal-scroll');
    const nowMin = today.getHours() * 60 + today.getMinutes();
    scroller.scrollTop = Math.max(0, (Math.max(nowMin, (start + 1) * 60) - start * 60 - 90) / 60 * H);
    box.querySelectorAll('.cal-week-head [data-d]').forEach((h) => h.onclick = () => { cursor = App.parseKey(h.dataset.d); view = 'day'; rerender(); });
    box.querySelectorAll('.cal-allday [data-ev]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); editEvent(events().find((x) => x.id === b.dataset.ev), b.dataset.d, null, rerender); });
    box.querySelectorAll('[data-src]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); const t = sourceItemsOn(App.parseKey(b.dataset.d))[+b.dataset.src]; if (t && t.onOpen) t.onOpen(); });
    box.querySelectorAll('.cal-col').forEach((c) => c.onclick = (e) => {
      if (e.target !== c) return;
      const y = e.offsetY; const mins = start * 60 + Math.floor(y / H * 2) * 30;
      editEvent(null, c.dataset.d, fromMin(mins), rerender);
    });
    enableDrag(box, days, H, start, rerender);
    clearInterval(nowTimer);
    nowTimer = setInterval(() => { const line = box.querySelector('.cal-now'); if (!line) return; const t = new Date(); line.style.top = ((t.getHours() * 60 + t.getMinutes()) - start * 60) / 60 * H + 'px'; }, 60000);
  }

  /** Glisser un bloc pour le déplacer (heure et jour), tirer son bord bas pour changer la durée. Pas de 15 min. */
  function enableDrag(box, days, H, start, rerender) {
    const colsEls = [...box.querySelectorAll('.cal-col')];
    box.querySelectorAll('.cal-block').forEach((blk) => {
      blk.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        const resize = e.target.classList.contains('cal-resize');
        const ev = events().find((x) => x.id === blk.dataset.ev); if (!ev) return;
        const x0 = e.clientX, y0 = e.clientY; const top0 = parseFloat(blk.style.top), h0 = parseFloat(blk.style.height);
        const colW = colsEls[0].getBoundingClientRect().width; const di0 = days.findIndex((d) => App.dateKey(d) === blk.dataset.d);
        let moved = false, dMin = 0, dDay = 0, timer = null, armed = e.pointerType === 'mouse';
        // Sur écran tactile, il faut un appui maintenu (300 ms) pour déplacer, sinon on fait défiler
        if (!armed) timer = setTimeout(() => { armed = true; blk.classList.add('dragging'); if (navigator.vibrate) navigator.vibrate(10); }, 300);
        const onMove = (m) => {
          const dx = m.clientX - x0, dy = m.clientY - y0;
          if (!armed) { if (Math.abs(dx) + Math.abs(dy) > 8) { clearTimeout(timer); cleanup(); } return; }
          if (!moved && Math.abs(dx) + Math.abs(dy) < 5) return;
          moved = true; m.preventDefault(); blk.classList.add('dragging');
          dMin = Math.round(dy / H * 4) * 15;
          if (resize) { blk.style.height = Math.max(H / 4, h0 + dMin / 60 * H) + 'px'; return; }
          dDay = Math.max(-di0, Math.min(days.length - 1 - di0, Math.round(dx / colW)));
          blk.style.top = (top0 + dMin / 60 * H) + 'px'; blk.style.transform = 'translateX(' + dDay * colW + 'px)';
          const s = toMin(ev.start) + dMin; blk.querySelector('span').textContent = fromMin(s) + (ev.end ? ' – ' + fromMin(toMin(ev.end) + dMin) : '');
        };
        const cleanup = () => { clearTimeout(timer); document.removeEventListener('pointermove', onMove); document.removeEventListener('pointerup', onUp); document.removeEventListener('pointercancel', cleanup); blk.classList.remove('dragging'); };
        const onUp = () => {
          cleanup();
          if (!moved) { editEvent(ev, blk.dataset.d, null, rerender); return; }
          const isSeries = ev.repeat && ev.repeat !== 'none';
          const apply = (target) => {
            const dur = (ev.end ? toMin(ev.end) : toMin(ev.start) + 60) - toMin(ev.start);
            if (resize) target.end = fromMin(toMin(ev.start) + Math.max(15, dur + dMin));
            else { target.start = fromMin(toMin(ev.start) + dMin); if (ev.end) target.end = fromMin(toMin(ev.end) + dMin); }
            return target;
          };
          if (!isSeries) {
            const upd = apply(Object.assign({}, ev)); if (!resize && dDay) upd.date = App.dateKey(addDays(App.parseKey(ev.date), dDay));
            saveEvent(upd); rerender(); return;
          }
          // Série : déplacer seulement cette occurrence (exception + évènement unique) ou toute la série (heure uniquement)
          scopeAsk('Déplacer l\'évènement récurrent', true, (scope) => {
            if (scope === 'one') {
              const occ = blk.dataset.d;
              skipDay(ev.id, occ);
              saveEvent(asSingle(apply(Object.assign({}, ev, { id: App.uid(), repeat: 'none', date: App.dateKey(addDays(App.parseKey(occ), resize ? 0 : dDay)) }))));
            } else if (scope === 'following' && blk.dataset.d > ev.date) {
              endBefore(ev.id, blk.dataset.d);
              saveEvent(apply(Object.assign({}, ev, { id: App.uid(), date: blk.dataset.d })));
            } else saveEvent(apply(Object.assign({}, ev)));
            rerender();
          }, rerender);
          if (!resize && dDay) App.toast('Pour une série, seul l\'horaire est déplacé (pas le jour)');
        };
        document.addEventListener('pointermove', onMove, { passive: false });
        document.addEventListener('pointerup', onUp);
        document.addEventListener('pointercancel', cleanup);
      });
    });
  }

  let remindTimer = null;
  App.registerModule({
    id: 'calendar',
    title: 'Calendrier',
    short: 'Agenda',
    icon: 'calendar',
    color: '#2f5d8a',
    order: 10,
    widgetSize: 'lg',
    render,
    init() {
      clearInterval(remindTimer);
      setTimeout(checkReminders, 3000);
      remindTimer = setInterval(checkReminders, 30000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) checkReminders(); });
    },
    destroy() { clearInterval(nowTimer); },
    widget(el) {
      const today = new Date();
      const p = prefs();
      const first = new Date(today.getFullYear(), today.getMonth(), 1);
      const gs = startOfWeek(first);
      let mini = '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center;font-size:12px">';
      for (let i = 0; i < 7; i++) mini += '<div class="faint" style="font-weight:700">' + DOW[(p.weekStart + i) % 7].slice(0, 1).toUpperCase() + '</div>';
      for (let i = 0; i < 42; i++) {
        const d = addDays(gs, i); if (i === 35 && d.getMonth() !== today.getMonth()) break;
        const has = eventsOn(d);
        const isT = sameDay(d, today); const hol = holidayOn(d);
        mini += `<div style="padding:4px 0;border-radius:8px;${isT ? 'background:var(--accent);color:#fff;font-weight:700' : d.getMonth() !== today.getMonth() ? 'color:var(--faint)' : hol ? 'color:var(--accent);font-weight:600' : ''}" ${hol ? `title="${App.esc(hol)}"` : ''}>${d.getDate()}<div style="height:4px;display:flex;justify-content:center;gap:2px">${has.slice(0, 3).map((e) => `<i style="width:4px;height:4px;border-radius:50%;background:${isT ? '#fff' : catOf(e.cat).color}"></i>`).join('')}</div></div>`;
      }
      mini += '</div>';
      el.innerHTML = `<div style="display:grid;grid-template-columns:minmax(min(200px,100%),1fr) 1.3fr;gap:20px" class="cal-w">
        <div><div style="font-weight:700;margin-bottom:6px;text-transform:capitalize">${today.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</div>${mini}</div>
        <div><div style="font-weight:700;margin-bottom:6px">Prochains évènements</div><div id="w-agenda"></div>
        <div class="cal-quick sm" style="margin-top:8px"><input type="text" id="w-quick" placeholder="Ajout rapide : « Dentiste jeudi 14h »" autocomplete="off"></div></div></div>`;
      if (window.innerWidth < 640) el.querySelector('.cal-w').style.gridTemplateColumns = '1fr';
      renderAgenda(el.querySelector('#w-agenda'), 7, () => App.route());
      const q = el.querySelector('#w-quick');
      q.onkeydown = (e) => {
        if (e.key !== 'Enter' || !q.value.trim()) return;
        const r = parseQuick(q.value); if (!r.title) return;
        saveEvent(quickEvent(r));
        App.toast('« ' + r.title + ' » ajouté'); App.route();
      };
    },
    /** Données exportées vers le widget iPhone (Scriptable). */
    widgetData() {
      return upcoming(30).slice(0, 40).map((o) => ({ title: o.ev.title, date: App.dateKey(o.day), start: o.ev.allDay ? null : o.ev.start, end: o.ev.allDay ? null : (o.ev.end || null), color: catOf(o.ev.cat).color, cat: catOf(o.ev.cat).name, loc: o.ev.loc || null }));
    },
  });

  App.calendarSources = App.calendarSources || [];
  App.calendar = { parseQuick };
})();
