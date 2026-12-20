/* Module : Calendrier
   Vues Mois / Semaine / Jour, catégories colorées, heures d'affichage
   réglables, évènements récurrents, export .ics, données pour widget iPhone. */
(function () {
  const S = App.store('calendar');
  const DEFAULT_CATS = [
    { id: 'perso', name: 'Personnel', color: '#b4532a' },
    { id: 'cours', name: 'Cours / études', color: '#2f5d8a' },
    { id: 'sport', name: 'Sport', color: '#3d7a5a' },
    { id: 'travail', name: 'Travail', color: '#b07a1c' },
    { id: 'social', name: 'Amis / famille', color: '#9a3f5a' },
  ];
  const DEFAULT_PREFS = { dayStart: 7, dayEnd: 23, weekStart: 1, hourHeight: 56, view: 'month', showWeekNumbers: false };
  const DOW = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  const REPEAT = { none: 'Jamais', daily: 'Chaque jour', weekdays: 'Jours de semaine', weekly: 'Chaque semaine', monthly: 'Chaque mois', yearly: 'Chaque année' };

  const cats = () => S.get('categories', DEFAULT_CATS);
  const prefs = () => Object.assign({}, DEFAULT_PREFS, S.get('prefs', {}));
  const events = () => S.get('events', []);
  const catOf = (id) => cats().find((c) => c.id === id) || cats()[0] || { color: '#b4532a', name: '—' };
  const toMin = (t) => { if (!t) return 0; const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const sameDay = (a, b) => App.dateKey(a) === App.dateKey(b);
  const startOfWeek = (d) => { const p = prefs(); const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const diff = (x.getDay() - p.weekStart + 7) % 7; return addDays(x, -diff); };

  /** Une occurrence a-t-elle lieu ce jour-là ? (gère la récurrence) */
  function occursOn(ev, day) {
    const start = App.parseKey(ev.date);
    const d = new Date(day.getFullYear(), day.getMonth(), day.getDate());
    if (d < start) return false;
    if (ev.until && d > App.parseKey(ev.until)) return false;
    if ((ev.exceptions || []).includes(App.dateKey(d))) return false;
    switch (ev.repeat || 'none') {
      case 'none': return sameDay(start, d);
      case 'daily': return true;
      case 'weekdays': return d.getDay() !== 0 && d.getDay() !== 6;
      case 'weekly': return d.getDay() === start.getDay();
      case 'monthly': return d.getDate() === start.getDate();
      case 'yearly': return d.getDate() === start.getDate() && d.getMonth() === start.getMonth();
    }
    return false;
  }
  function eventsOn(day) {
    return events().filter((e) => occursOn(e, day)).sort((a, b) => (a.allDay ? -1 : 0) - (b.allDay ? -1 : 0) || toMin(a.start) - toMin(b.start));
  }
  function upcoming(days) {
    const out = []; const today = new Date();
    for (let i = 0; i < days; i++) { const d = addDays(today, i); eventsOn(d).forEach((ev) => out.push({ ev, day: d })); }
    const nowMin = today.getHours() * 60 + today.getMinutes();
    return out.filter((o) => !(sameDay(o.day, today) && !o.ev.allDay && toMin(o.ev.end || o.ev.start) < nowMin));
  }
  const timeLabel = (ev) => ev.allDay ? 'Journée' : ev.start + (ev.end ? ' – ' + ev.end : '');

  /* ---------- Éditeur d'évènement ---------- */
  function editEvent(existing, presetDate, presetStart, onDone) {
    const ev = existing || { id: App.uid(), title: '', date: presetDate || App.dateKey(), start: presetStart || '09:00', end: '', allDay: false, cat: cats()[0].id, repeat: 'none', notes: '' };
    if (!existing && presetStart) { const m = toMin(presetStart) + 60; ev.end = App.pad(Math.min(23, Math.floor(m / 60))) + ':' + App.pad(m % 60); }
    const html = `
      <div class="fields">
        <label class="field full"><span>Titre</span><input type="text" id="ev-title" value="${App.esc(ev.title)}" placeholder="Ex. Cours de russe" autofocus></label>
        <label class="field"><span>Date</span><input type="date" id="ev-date" value="${ev.date}"></label>
        <label class="field"><span>Répéter</span><select id="ev-repeat">${Object.entries(REPEAT).map(([k, v]) => `<option value="${k}" ${k === ev.repeat ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="field full row"><input type="checkbox" id="ev-allday" ${ev.allDay ? 'checked' : ''}> Toute la journée</label>
        <label class="field ev-t"><span>Début</span><input type="time" id="ev-start" value="${ev.start || ''}"></label>
        <label class="field ev-t"><span>Fin</span><input type="time" id="ev-end" value="${ev.end || ''}"></label>
        <div class="field full"><span class="small muted" style="font-weight:600">Catégorie</span>
          <div class="row wrap" id="ev-cats" style="margin-top:6px">${cats().map((c) => `<button type="button" class="chip" data-cat="${c.id}" style="${c.id === ev.cat ? 'outline:2px solid ' + c.color : ''}"><span class="dot" style="background:${c.color}"></span>${App.esc(c.name)}</button>`).join('')}</div></div>
        <label class="field full"><span>Notes</span><textarea id="ev-notes" rows="2">${App.esc(ev.notes || '')}</textarea></label>
      </div>
      <div class="row" style="margin-top:16px">
        ${existing ? '<button class="btn danger ghost" id="ev-del">' + App.icon('trash', 16) + 'Supprimer</button>' : ''}
        <span class="spacer"></span><button class="btn ghost" data-close>Annuler</button><button class="btn primary" id="ev-save">Enregistrer</button>
      </div>`;
    const m = App.modal(existing ? 'Modifier l\'évènement' : 'Nouvel évènement', html);
    const $ = (s) => m.el.querySelector(s);
    let cat = ev.cat;
    const syncAllDay = () => m.el.querySelectorAll('.ev-t').forEach((x) => x.classList.toggle('hidden', $('#ev-allday').checked));
    syncAllDay(); $('#ev-allday').onchange = syncAllDay;
    $('#ev-cats').onclick = (e) => {
      const b = e.target.closest('[data-cat]'); if (!b) return; cat = b.dataset.cat;
      m.el.querySelectorAll('[data-cat]').forEach((x) => x.style.outline = x.dataset.cat === cat ? '2px solid ' + catOf(cat).color : '');
    };
    setTimeout(() => $('#ev-title').focus(), 50);
    $('#ev-save').onclick = () => {
      const title = $('#ev-title').value.trim();
      if (!title) { $('#ev-title').focus(); return App.toast('Donnez un titre'); }
      const upd = Object.assign({}, ev, {
        title, date: $('#ev-date').value || App.dateKey(), repeat: $('#ev-repeat').value, allDay: $('#ev-allday').checked,
        start: $('#ev-start').value || '09:00', end: $('#ev-end').value, cat, notes: $('#ev-notes').value.trim(),
      });
      if (upd.end && toMin(upd.end) <= toMin(upd.start)) upd.end = '';
      S.update('events', [], (list) => list.filter((x) => x.id !== upd.id).concat(upd));
      m.close(); onDone && onDone();
    };
    if (existing) $('#ev-del').onclick = () => {
      if (existing.repeat && existing.repeat !== 'none') {
        const only = confirm('Évènement récurrent.\nOK = supprimer seulement cette occurrence (' + (presetDate || existing.date) + ')\nAnnuler = supprimer toute la série');
        if (only) { S.update('events', [], (l) => l.map((x) => x.id === existing.id ? Object.assign({}, x, { exceptions: (x.exceptions || []).concat(presetDate || existing.date) }) : x)); m.close(); return onDone && onDone(); }
      }
      S.update('events', [], (l) => l.filter((x) => x.id !== existing.id)); m.close(); onDone && onDone();
    };
  }

  /* ---------- Personnalisation ---------- */
  function customize(onDone) {
    const p = prefs();
    const hours = Array.from({ length: 25 }, (_, i) => i);
    const catRows = () => cats().map((c, i) => `<div class="cat-row"><input type="color" value="${c.color}" data-ci="${i}"><input type="text" value="${App.esc(c.name)}" data-cn="${i}"><button class="icon-btn" data-cd="${i}" aria-label="Supprimer">${App.icon('trash', 16)}</button></div>`).join('');
    const m = App.modal('Personnaliser le calendrier', `
      <div class="fields">
        <label class="field"><span>Début de journée</span><select id="p-ds">${hours.slice(0, 24).map((h) => `<option ${h === p.dayStart ? 'selected' : ''} value="${h}">${App.pad(h)}:00</option>`).join('')}</select></label>
        <label class="field"><span>Fin de journée</span><select id="p-de">${hours.slice(1).map((h) => `<option ${h === p.dayEnd ? 'selected' : ''} value="${h}">${App.pad(h)}:00</option>`).join('')}</select></label>
        <label class="field"><span>Semaine commence le</span><select id="p-ws"><option value="1" ${p.weekStart === 1 ? 'selected' : ''}>Lundi</option><option value="0" ${p.weekStart === 0 ? 'selected' : ''}>Dimanche</option><option value="6" ${p.weekStart === 6 ? 'selected' : ''}>Samedi</option></select></label>
        <label class="field"><span>Hauteur d'une heure</span><select id="p-hh">${[[40, 'Compacte'], [56, 'Normale'], [76, 'Large'], [100, 'Très large']].map(([v, l]) => `<option value="${v}" ${v === p.hourHeight ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      </div>
      <h3 style="margin-top:18px">Catégories & couleurs</h3>
      <div id="p-cats">${catRows()}</div>
      <button class="btn sm" id="p-addcat" style="margin-top:8px">${App.icon('plus', 14)}Ajouter une catégorie</button>
      <div class="row" style="margin-top:18px"><span class="spacer"></span><button class="btn primary" id="p-save">Enregistrer</button></div>`);
    const $ = (s) => m.el.querySelector(s);
    let list = cats().map((c) => Object.assign({}, c));
    const bind = () => {
      m.el.querySelectorAll('[data-ci]').forEach((x) => x.oninput = () => list[x.dataset.ci].color = x.value);
      m.el.querySelectorAll('[data-cn]').forEach((x) => x.oninput = () => list[x.dataset.cn].name = x.value);
      m.el.querySelectorAll('[data-cd]').forEach((x) => x.onclick = () => { if (list.length > 1) { list.splice(+x.dataset.cd, 1); redraw(); } });
    };
    const redraw = () => { S.set('categories', list); $('#p-cats').innerHTML = catRows(); list = cats().map((c) => Object.assign({}, c)); bind(); };
    bind();
    $('#p-addcat').onclick = () => { list.push({ id: App.uid(), name: 'Nouvelle', color: App.ACCENTS[list.length % App.ACCENTS.length] }); redraw(); };
    $('#p-save').onclick = () => {
      let ds = +$('#p-ds').value, de = +$('#p-de').value; if (de <= ds) de = Math.min(24, ds + 1);
      S.set('prefs', Object.assign(prefs(), { dayStart: ds, dayEnd: de, weekStart: +$('#p-ws').value, hourHeight: +$('#p-hh').value }));
      S.set('categories', list.filter((c) => c.name.trim()));
      m.close(); onDone && onDone();
    };
  }

  /* ---------- Export .ics (importable dans Calendrier iOS / Outlook) ---------- */
  function exportIcs() {
    const fmt = (date, time) => date.replace(/-/g, '') + (time ? 'T' + time.replace(':', '') + '00' : '');
    const rrule = { daily: 'FREQ=DAILY', weekdays: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', weekly: 'FREQ=WEEKLY', monthly: 'FREQ=MONTHLY', yearly: 'FREQ=YEARLY' };
    const escI = (s) => String(s || '').replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ecosysteme//FR', 'CALSCALE:GREGORIAN'];
    events().forEach((e) => {
      lines.push('BEGIN:VEVENT', 'UID:' + e.id + '@ecosysteme', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', 'SUMMARY:' + escI(e.title));
      if (e.allDay) { lines.push('DTSTART;VALUE=DATE:' + fmt(e.date), 'DTEND;VALUE=DATE:' + fmt(App.dateKey(addDays(App.parseKey(e.date), 1)))); }
      else { lines.push('DTSTART:' + fmt(e.date, e.start), 'DTEND:' + fmt(e.date, e.end || App.pad(Math.min(23, Math.floor(toMin(e.start) / 60) + 1)) + ':' + App.pad(toMin(e.start) % 60))); }
      if (rrule[e.repeat]) lines.push('RRULE:' + rrule[e.repeat] + (e.until ? ';UNTIL=' + fmt(e.until) : ''));
      (e.exceptions || []).forEach((x) => lines.push(e.allDay ? 'EXDATE;VALUE=DATE:' + fmt(x) : 'EXDATE:' + fmt(x, e.start)));
      if (e.notes) lines.push('DESCRIPTION:' + escI(e.notes));
      lines.push('CATEGORIES:' + escI(catOf(e.cat).name), 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ecosysteme.ics';
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- Rendu ---------- */
  let cursor = new Date();
  let view = null;
  let nowTimer = null;

  function render(el) {
    const p = prefs();
    if (!view) view = window.innerWidth < 640 && p.view === 'week' ? 'day' : p.view;
    const title = view === 'month' ? cursor.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
      : view === 'week' ? weekTitle() : cursor.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    el.innerHTML = `
      <div class="cal-toolbar">
        <div class="cal-title">${title}</div>
        <div class="row"><button class="icon-btn" id="c-prev" aria-label="Précédent">${App.icon('left')}</button>
        <button class="btn sm" id="c-today">Aujourd'hui</button>
        <button class="icon-btn" id="c-next" aria-label="Suivant">${App.icon('right')}</button></div>
        <span class="spacer"></span>
        <div class="seg" id="c-view">${[['month', 'Mois'], ['week', 'Semaine'], ['day', 'Jour']].map(([v, l]) => `<button data-v="${v}" class="${v === view ? 'on' : ''}">${l}</button>`).join('')}</div>
        <button class="icon-btn" id="c-custom" aria-label="Personnaliser" title="Personnaliser">${App.icon('settings')}</button>
        <button class="btn primary sm" id="c-add">${App.icon('plus', 16)}Nouveau</button>
      </div>
      <div class="cal-side"><div id="c-main"></div>
        <aside class="stack">
          <div class="card flat"><div class="card-title">${App.icon('clock', 15)}À venir</div><div id="c-agenda"></div></div>
          <div class="card flat"><div class="card-title">${App.icon('layers', 15)}Catégories</div>${cats().map((c) => `<div class="row small" style="padding:3px 0"><span class="dot" style="width:10px;height:10px;border-radius:50%;background:${c.color}"></span>${App.esc(c.name)}</div>`).join('')}
            <div class="row wrap" style="margin-top:12px"><button class="btn sm" id="c-ics">Exporter .ics</button></div></div>
        </aside></div>`;
    const rerender = () => render(el);
    const step = (dir) => {
      if (view === 'month') cursor = new Date(cursor.getFullYear(), cursor.getMonth() + dir, 1);
      else cursor = addDays(cursor, dir * (view === 'week' ? 7 : 1));
      rerender();
    };
    el.querySelector('#c-prev').onclick = () => step(-1);
    el.querySelector('#c-next').onclick = () => step(1);
    el.querySelector('#c-today').onclick = () => { cursor = new Date(); rerender(); };
    el.querySelector('#c-view').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; view = b.dataset.v; S.set('prefs', Object.assign(prefs(), { view })); rerender(); };
    el.querySelector('#c-add').onclick = () => editEvent(null, App.dateKey(view === 'month' ? new Date() : cursor), null, rerender);
    el.querySelector('#c-custom').onclick = () => customize(rerender);
    el.querySelector('#c-ics').onclick = exportIcs;
    renderAgenda(el.querySelector('#c-agenda'), 14, rerender);
    const main = el.querySelector('#c-main');
    if (view === 'month') renderMonth(main, rerender); else renderTimeGrid(main, view === 'week' ? 7 : 1, rerender);

    // Glisser horizontalement (mobile) pour changer de période
    let sx = null;
    main.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
    main.addEventListener('touchend', (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 70) step(dx < 0 ? 1 : -1); sx = null; });
  }
  function weekTitle() {
    const s = startOfWeek(cursor), e = addDays(s, 6);
    return s.getMonth() === e.getMonth() ? s.getDate() + ' – ' + e.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
      : s.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' – ' + e.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function renderAgenda(box, days, rerender) {
    const list = upcoming(days).slice(0, 12);
    if (!list.length) { box.innerHTML = '<div class="small muted">Rien de prévu. Profitez-en !</div>'; return; }
    box.innerHTML = list.map((o, i) => {
      const c = catOf(o.ev.cat).color;
      const d = sameDay(o.day, new Date()) ? 'Aujourd\'hui' : sameDay(o.day, addDays(new Date(), 1)) ? 'Demain' : o.day.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
      return `<div class="agenda-item" data-i="${i}" style="--c:${c}"><div class="agenda-bar"></div><div><div class="agenda-time">${d} · ${timeLabel(o.ev)}</div><div style="font-weight:600">${App.esc(o.ev.title)}</div></div></div>`;
    }).join('');
    if (rerender) box.querySelectorAll('.agenda-item').forEach((it) => it.onclick = () => { const o = list[+it.dataset.i]; editEvent(o.ev, App.dateKey(o.day), null, rerender); });
  }

  function renderMonth(box, rerender) {
    const p = prefs();
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const gridStart = startOfWeek(first);
    const today = new Date();
    let html = '<div class="cal-month">';
    for (let i = 0; i < 7; i++) html += '<div class="cal-dow">' + DOW[(p.weekStart + i) % 7] + '</div>';
    for (let i = 0; i < 42; i++) {
      const d = addDays(gridStart, i);
      if (i === 35 && d.getMonth() !== cursor.getMonth()) break;
      const evs = eventsOn(d);
      const max = 3;
      html += `<div class="cal-cell ${d.getMonth() !== cursor.getMonth() ? 'out' : ''} ${sameDay(d, today) ? 'today' : ''}" data-d="${App.dateKey(d)}">
        <div class="cal-num">${d.getDate()}</div>
        ${evs.slice(0, max).map((e) => `<div class="cal-ev" data-ev="${e.id}" style="--c:${catOf(e.cat).color}" title="${App.esc(e.title)}">${e.allDay ? '' : '<span class="faint">' + e.start + '</span> '}${App.esc(e.title)}</div>`).join('')}
        ${evs.length > max ? `<div class="cal-more">+${evs.length - max} autre(s)</div>` : ''}</div>`;
    }
    box.innerHTML = html + '</div>';
    box.querySelectorAll('.cal-cell').forEach((c) => c.onclick = (e) => {
      const evEl = e.target.closest('[data-ev]');
      if (evEl) return editEvent(events().find((x) => x.id === evEl.dataset.ev), c.dataset.d, null, rerender);
      if (window.innerWidth < 640 || e.target.closest('.cal-more')) { cursor = App.parseKey(c.dataset.d); view = 'day'; return rerender(); }
      editEvent(null, c.dataset.d, null, rerender);
    });
  }

  function renderTimeGrid(box, nDays, rerender) {
    const p = prefs();
    const H = p.hourHeight, start = p.dayStart, end = p.dayEnd;
    const first = nDays === 7 ? startOfWeek(cursor) : new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
    const days = Array.from({ length: nDays }, (_, i) => addDays(first, i));
    const cols = '56px repeat(' + nDays + ', 1fr)';
    const today = new Date();
    let html = `<div class="cal-week"><div class="cal-week-head" style="grid-template-columns:${cols}"><div></div>` +
      days.map((d) => `<div data-d="${App.dateKey(d)}" class="${sameDay(d, today) ? 'today' : ''}">${DOW[d.getDay()]}<b>${d.getDate()}</b></div>`).join('') + '</div>';
    html += `<div class="cal-allday" style="grid-template-columns:${cols}"><div class="cal-hour" style="transform:none;padding-top:4px">jour</div>` +
      days.map((d) => '<div>' + eventsOn(d).filter((e) => e.allDay).map((e) => `<div class="cal-ev" data-ev="${e.id}" data-d="${App.dateKey(d)}" style="--c:${catOf(e.cat).color}">${App.esc(e.title)}</div>`).join('') + '</div>').join('') + '</div>';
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
          return `<div class="cal-block" data-ev="${e.id}" style="--c:${catOf(e.cat).color};top:${top}px;height:${hgt}px;left:calc(${lane / nl * 100}% + 3px);width:calc(${100 / nl}% - 6px);right:auto"><b>${App.esc(e.title)}</b><span>${timeLabel(e)}</span></div>`;
        }).join('') +
        (sameDay(d, today) ? `<div class="cal-now" style="top:${((today.getHours() * 60 + today.getMinutes()) - start * 60) / 60 * H}px"></div>` : '') + '</div>';
    });
    box.innerHTML = html + '</div></div></div>';

    const scroller = box.querySelector('.cal-scroll');
    const nowMin = today.getHours() * 60 + today.getMinutes();
    scroller.scrollTop = Math.max(0, (Math.max(nowMin, (start + 1) * 60) - start * 60 - 90) / 60 * H);
    box.querySelectorAll('.cal-week-head [data-d]').forEach((h) => h.onclick = () => { cursor = App.parseKey(h.dataset.d); view = 'day'; rerender(); });
    box.querySelectorAll('[data-ev]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); editEvent(events().find((x) => x.id === b.dataset.ev), b.dataset.d || b.closest('[data-d]').dataset.d, null, rerender); });
    box.querySelectorAll('.cal-col').forEach((c) => c.onclick = (e) => {
      if (e.target !== c) return;
      const y = e.offsetY; const mins = start * 60 + Math.floor(y / H * 2) * 30;
      editEvent(null, c.dataset.d, App.pad(Math.floor(mins / 60)) + ':' + App.pad(mins % 60), rerender);
    });
    clearInterval(nowTimer);
    nowTimer = setInterval(() => { const line = box.querySelector('.cal-now'); if (!line) return; const t = new Date(); line.style.top = ((t.getHours() * 60 + t.getMinutes()) - start * 60) / 60 * H + 'px'; }, 60000);
  }

  App.registerModule({
    id: 'calendar',
    title: 'Calendrier',
    short: 'Agenda',
    icon: 'calendar',
    color: '#2f5d8a',
    order: 10,
    widgetSize: 'lg',
    render,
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
        const isT = sameDay(d, today);
        mini += `<div style="padding:4px 0;border-radius:8px;${isT ? 'background:var(--accent);color:#fff;font-weight:700' : d.getMonth() !== today.getMonth() ? 'color:var(--faint)' : ''}">${d.getDate()}<div style="height:4px;display:flex;justify-content:center;gap:2px">${has.slice(0, 3).map((e) => `<i style="width:4px;height:4px;border-radius:50%;background:${isT ? '#fff' : catOf(e.cat).color}"></i>`).join('')}</div></div>`;
      }
      mini += '</div>';
      el.innerHTML = `<div style="display:grid;grid-template-columns:minmax(200px,1fr) 1.3fr;gap:20px" class="cal-w">
        <div><div style="font-weight:700;margin-bottom:6px;text-transform:capitalize">${today.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</div>${mini}</div>
        <div><div style="font-weight:700;margin-bottom:6px">Prochains évènements</div><div id="w-agenda"></div>
        <button class="btn sm" id="w-add" style="margin-top:8px">${App.icon('plus', 14)}Ajouter</button></div></div>`;
      if (window.innerWidth < 640) el.querySelector('.cal-w').style.gridTemplateColumns = '1fr';
      renderAgenda(el.querySelector('#w-agenda'), 7, () => App.route());
      el.querySelector('#w-add').onclick = () => editEvent(null, App.dateKey(), null, () => App.route());
    },
    /** Données exportées vers le widget iPhone (Scriptable). */
    widgetData() {
      return upcoming(30).slice(0, 40).map((o) => ({ title: o.ev.title, date: App.dateKey(o.day), start: o.ev.allDay ? null : o.ev.start, end: o.ev.allDay ? null : (o.ev.end || null), color: catOf(o.ev.cat).color, cat: catOf(o.ev.cat).name }));
    },
  });

  App.calendar = { eventsOn, upcoming, editEvent };
})();
