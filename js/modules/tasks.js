/* Module : Tâches
   - Saisie rapide en français : « Rendre le devoir vendredi !1 #cours » (date, heure, priorité, liste)
   - Listes (projets), priorités, échéance, sous-tâches, notes, tâches récurrentes
   - Vues : Aujourd'hui (+ en retard), À venir, Matrice d'Eisenhower, Toutes, Terminées
   - Les tâches datées apparaissent dans le Calendrier ; le module Focus peut s'y rattacher
   Format : { id, title, notes, due?, time?, prio 0-3, list, done, doneAt?, created, repeat?, sub:[{id,t,d}], urgent?, est? } */
(function () {
  const S = App.store('tasks');
  const DEFAULT_LISTS = [
    { id: 'inbox', name: 'Boîte de réception', color: '#5a554c' },
    { id: 'perso', name: 'Personnel', color: '#b4532a' },
    { id: 'etudes', name: 'Études', color: '#2f5d8a' },
  ];
  const PRIO = [
    { n: 'Aucune', c: 'var(--faint)' },
    { n: 'Haute', c: '#b4322a' },
    { n: 'Moyenne', c: '#b07a1c' },
    { n: 'Basse', c: '#2f5d8a' },
  ];
  const REP = { none: 'Jamais', daily: 'Chaque jour', weekdays: 'Jours ouvrés', weekly: 'Chaque semaine', monthly: 'Chaque mois', yearly: 'Chaque année' };

  const lists = () => S.peek('lists', DEFAULT_LISTS);
  const listOf = (id) => lists().find((l) => l.id === id) || lists()[0];
  const items = () => S.peek('items', []);
  const save = (t) => S.update('items', [], (l) => l.filter((x) => x.id !== t.id).concat(t));
  const remove = (id) => S.update('items', [], (l) => l.filter((x) => x.id !== id));
  const today = () => App.dateKey();
  const addDays = (k, n) => { const d = App.parseKey(k); d.setDate(d.getDate() + n); return App.dateKey(d); };
  const prioRank = (p) => p ? p : 9;
  const sortTasks = (a, b) => (a.due || '9999') < (b.due || '9999') ? -1 : (a.due || '9999') > (b.due || '9999') ? 1
    : prioRank(a.prio) - prioRank(b.prio) || (a.time || '99') .localeCompare(b.time || '99') || a.created - b.created;

  /** Prochaine échéance d'une tâche récurrente : toujours après aujourd'hui, au même rythme */
  function nextDue(t) {
    const base = App.parseKey(t.due || today());
    const d = new Date(base);
    let k = 0;
    do {
      k++;
      if (t.repeat === 'monthly' || t.repeat === 'yearly') {
        // le 31 ou le 29 février : dernier jour du mois quand il est plus court
        const y = base.getFullYear(), m = base.getMonth() + k * (t.repeat === 'yearly' ? 12 : 1);
        d.setTime(new Date(y, m, Math.min(base.getDate(), new Date(y, m + 1, 0).getDate())));
      } else if (t.repeat === 'weekdays') {
        do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0 || d.getDay() === 6);
      } else d.setDate(d.getDate() + (t.repeat === 'weekly' ? 7 : 1));
    } while (App.dateKey(d) <= today());
    return App.dateKey(d);
  }
  function toggleDone(id) {
    const t = items().find((x) => x.id === id); if (!t) return;
    if (!t.done && t.repeat && t.repeat !== 'none') {
      // tâche récurrente : on archive cette occurrence et on reprogramme
      const next = nextDue(t);
      save(Object.assign({}, t, { due: next, sub: (t.sub || []).map((s) => Object.assign({}, s, { d: false })) }));
      const log = Object.assign({}, t, { id: App.uid(), done: true, doneAt: Date.now(), repeat: 'none', fromRepeat: t.id });
      save(log);
      App.toast('Bien joué ! Prochaine fois : ' + App.parseKey(next).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' }));
    } else {
      save(Object.assign({}, t, { done: !t.done, doneAt: t.done ? null : Date.now() }));
    }
  }

  /* ---------- Saisie rapide ---------- */
  function parseQuick(text) {
    let t = ' ' + text + ' ';
    let prio = 0, list = null;
    const m1 = t.match(/\s!([123])(?=\s)/); if (m1) { prio = +m1[1]; t = t.replace(m1[0], ' '); }
    const m2 = t.match(/\s#(\S+)/);
    if (m2) { const q = App.normalize(m2[1]); const l = lists().find((x) => App.normalize(x.name).startsWith(q) || x.id === q); if (l) { list = l.id; t = t.replace(m2[0], ' '); } }
    let due = null, time = null, title = t.trim();
    if (App.calendar && App.calendar.parseQuick) {
      const r = App.calendar.parseQuick(t, { dateOnly: true });
      if (r.date || r.start) { due = r.date || today(); time = r.start; title = r.title; }
    }
    return { title: title.replace(/\s+/g, ' ').trim(), prio, list, due, time };
  }

  /* ---------- Éditeur ---------- */
  function edit(task, onDone, preset) {
    const t = task ? JSON.parse(JSON.stringify(task)) : Object.assign({ id: App.uid(), title: '', notes: '', prio: 0, list: 'inbox', done: false, created: Date.now(), sub: [], repeat: 'none' }, preset || {});
    t.sub = t.sub || [];
    const m = App.modal(task ? 'Modifier la tâche' : 'Nouvelle tâche', `
      <div class="fields">
        <label class="field full"><span>Titre</span><input type="text" id="t-title" value="${App.esc(t.title)}" placeholder="Ex. Réviser le chapitre 3"></label>
        <label class="field"><span>Échéance</span><input type="date" id="t-due" value="${t.due || ''}"></label>
        <label class="field"><span>Heure (facultatif)</span><input type="time" id="t-time" value="${t.time || ''}"></label>
        <label class="field"><span>Liste</span><select id="t-list">${lists().map((l) => `<option value="${l.id}" ${l.id === t.list ? 'selected' : ''}>${App.esc(l.name)}</option>`).join('')}</select></label>
        <label class="field"><span>Répéter</span><select id="t-rep">${Object.entries(REP).map(([k, v]) => `<option value="${k}" ${k === (t.repeat || 'none') ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <div class="field full"><span class="small muted" style="font-weight:600">Priorité</span><div class="row wrap" id="t-prio" style="margin-top:6px">${[1, 2, 3, 0].map((p) => `<button type="button" class="chip prio-chip ${p === t.prio ? 'on' : ''}" data-p="${p}"><span class="dot" style="background:${PRIO[p].c}"></span>${PRIO[p].n}</button>`).join('')}</div></div>
        <label class="field full row"><input type="checkbox" id="t-urg" ${t.urgent ? 'checked' : ''}> Urgent (pour la matrice d'Eisenhower)</label>
        <label class="field"><span>Estimation (pomodoros)</span><input type="number" id="t-est" min="0" max="20" value="${t.est || ''}" placeholder="—"></label>
        <div class="field full"><span class="small muted" style="font-weight:600">Sous-tâches</span><div id="t-subs" class="stack" style="gap:4px;margin-top:6px"></div>
          <input type="text" id="t-newsub" placeholder="+ Ajouter une étape (Entrée)" style="margin-top:6px"></div>
        <label class="field full"><span>Notes</span><textarea id="t-notes" rows="3">${App.esc(t.notes || '')}</textarea></label>
      </div>
      <div class="row wrap" style="margin-top:16px">
        ${task ? `<button class="btn danger ghost" id="t-del">${App.icon('trash', 16)}Supprimer</button>` : ''}
        ${task && App.getModule('focus') ? `<button class="btn ghost" id="t-focus">${App.icon('timer', 16)}Se concentrer</button>` : ''}
        <span class="spacer"></span><button class="btn ghost" data-close>Annuler</button><button class="btn primary" id="t-save">Enregistrer</button></div>`);
    const $ = (s) => m.el.querySelector(s);
    let prio = t.prio || 0;
    const drawSubs = () => {
      $('#t-subs').innerHTML = t.sub.map((s, i) => `<div class="row sub-row"><input type="checkbox" data-sc="${i}" ${s.d ? 'checked' : ''}><input type="text" data-st="${i}" value="${App.esc(s.t)}"><button class="icon-btn sm-ic" data-sd="${i}" aria-label="Retirer">${App.icon('x', 14)}</button></div>`).join('');
      m.el.querySelectorAll('[data-sc]').forEach((x) => x.onchange = () => { t.sub[+x.dataset.sc].d = x.checked; });
      m.el.querySelectorAll('[data-st]').forEach((x) => x.oninput = () => { t.sub[+x.dataset.st].t = x.value; });
      m.el.querySelectorAll('[data-sd]').forEach((x) => x.onclick = () => { t.sub.splice(+x.dataset.sd, 1); drawSubs(); });
    };
    drawSubs();
    $('#t-newsub').onkeydown = (e) => { if (e.key === 'Enter' && e.target.value.trim()) { e.preventDefault(); t.sub.push({ id: App.uid(), t: e.target.value.trim(), d: false }); e.target.value = ''; drawSubs(); } };
    $('#t-prio').onclick = (e) => { const b = e.target.closest('[data-p]'); if (!b) return; prio = +b.dataset.p; m.el.querySelectorAll('[data-p]').forEach((x) => x.classList.toggle('on', +x.dataset.p === prio)); };
    setTimeout(() => $('#t-title').focus(), 50);
    const done = () => { m.close(); onDone && onDone(); };
    $('#t-save').onclick = () => {
      const title = $('#t-title').value.trim(); if (!title) { $('#t-title').focus(); return; }
      // une étape tapée sans appuyer sur Entrée ne doit pas être perdue
      const pending = $('#t-newsub').value.trim(); if (pending) t.sub.push({ id: App.uid(), t: pending, d: false });
      Object.assign(t, { title, due: $('#t-due').value || null, time: $('#t-time').value || null, list: $('#t-list').value, repeat: $('#t-rep').value, prio, urgent: $('#t-urg').checked, est: +$('#t-est').value || null, notes: $('#t-notes').value.trim() });
      t.sub = t.sub.filter((s) => s.t.trim());
      if (t.repeat !== 'none' && !t.due) t.due = today();
      save(t); done();
    };
    if (task) {
      $('#t-del').onclick = () => { if (confirm('Supprimer « ' + t.title + ' » ?')) { remove(t.id); done(); } };
      const f = $('#t-focus'); if (f) f.onclick = () => { m.close(); App.go('focus/' + t.id); };
    }
  }

  /* ---------- Rendu d'une ligne ---------- */
  function dueLabel(t) {
    if (!t.due) return '';
    const diff = Math.round((App.parseKey(t.due) - App.parseKey(today())) / 86400000);
    const txt = diff === 0 ? 'Aujourd\'hui' : diff === 1 ? 'Demain' : diff === -1 ? 'Hier' : diff < 0 ? 'Il y a ' + -diff + ' j' : diff < 7 ? App.parseKey(t.due).toLocaleDateString('fr-FR', { weekday: 'long' }) : App.parseKey(t.due).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    return `<span class="tk-due ${!t.done && diff < 0 ? 'late' : diff === 0 ? 'today' : ''}">${App.icon('calendar', 12)}${txt}${t.time ? ' ' + t.time : ''}</span>`;
  }
  function rowHtml(t, opts) {
    const l = listOf(t.list);
    const subDone = (t.sub || []).filter((s) => s.d).length;
    return `<div class="tk-row ${t.done ? 'done' : ''}" data-id="${t.id}">
      <button class="tk-check" data-chk="${t.id}" style="--pc:${PRIO[t.prio || 0].c}" aria-label="${t.done ? 'Marquer non faite' : 'Marquer faite'}">${t.done ? App.icon('check', 14) : ''}</button>
      <div class="tk-main"><div class="tk-title">${App.esc(t.title)}</div>
        <div class="tk-meta">${dueLabel(t)}${t.repeat && t.repeat !== 'none' ? `<span>${App.icon('repeat', 12)}${REP[t.repeat]}</span>` : ''}${(t.sub || []).length ? `<span>${App.icon('list', 12)}${subDone}/${t.sub.length}</span>` : ''}${t.est ? `<span>${App.icon('timer', 12)}${t.est}</span>` : ''}${t.notes ? `<span>${App.icon('text', 12)}</span>` : ''}${!opts || !opts.hideList ? `<span><i class="dot" style="background:${l.color}"></i>${App.esc(l.name)}</span>` : ''}</div></div>
    </div>`;
  }
  function bindRows(box, rerender) {
    box.querySelectorAll('[data-chk]').forEach((b) => b.onclick = (e) => {
      e.stopPropagation();
      b.disabled = true; // un double clic cocherait deux fois
      const row = b.closest('.tk-row'); row.classList.add('pop');
      setTimeout(() => { toggleDone(b.dataset.chk); rerender(); }, 180);
    });
    box.querySelectorAll('.tk-row').forEach((r) => r.onclick = () => edit(items().find((x) => x.id === r.dataset.id), rerender));
  }

  /* ---------- Page ---------- */
  let tab = 'today', listFilter = null, search = '', limit = 40; // limit : lignes affichées par section
  function render(el) {
    const all = items();
    const open = all.filter((t) => !t.done);
    const td = today();
    const late = open.filter((t) => t.due && t.due < td);
    const todayT = open.filter((t) => t.due === td);
    const doneToday = all.filter((t) => t.done && t.doneAt && App.dateKey(new Date(t.doneAt)) === td).length;
    el.innerHTML = `
      <div class="page-head"><div><h1>Tâches</h1><div class="sub">${open.length} en cours · ${late.length ? `<span style="color:#b4322a">${late.length} en retard</span> · ` : ''}${doneToday} faite(s) aujourd'hui</div></div>
        <span class="spacer"></span><button class="btn primary sm" id="tk-add">${App.icon('plus', 16)}Nouvelle tâche</button></div>
      <div class="cal-quick"><span class="cal-quick-ic">${App.icon('plus', 16)}</span><input type="text" id="tk-quick" placeholder="Ajout rapide : « Rendre l'exposé vendredi 10h !1 #études »" autocomplete="off"><span class="small muted cal-quick-prev" id="tk-qprev"></span></div>
      <div class="tabs" id="tk-tabs">${[['today', 'Aujourd\'hui'], ['upcoming', 'À venir'], ['matrix', 'Matrice'], ['all', 'Toutes'], ['done', 'Terminées']].map(([k, v]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${v}</button>`).join('')}</div>
      <div class="cal-side"><div id="tk-main"></div>
        <aside class="stack"><div class="card flat"><div class="card-title">${App.icon('list', 15)}Listes</div>
          <button class="cat-toggle ${!listFilter ? '' : 'off'}" data-l="">Toutes les listes<span class="spacer"></span><span class="small faint">${open.length}</span></button>
          ${lists().map((l) => `<button class="cat-toggle ${listFilter && listFilter !== l.id ? 'off' : ''}" data-l="${l.id}"><span class="dot" style="background:${l.color}"></span>${App.esc(l.name)}<span class="spacer"></span><span class="small faint">${open.filter((t) => t.list === l.id).length}</span></button>`).join('')}
          <button class="btn sm" id="tk-lists" style="margin-top:10px">${App.icon('edit', 14)}Gérer les listes</button></div>
          <div class="card flat"><div class="card-title">${App.icon('chart', 15)}7 derniers jours</div><div id="tk-week"></div></div></aside></div>`;
    const rerender = () => render(el);
    const $ = (s) => el.querySelector(s);
    $('#tk-add').onclick = () => edit(null, rerender, { list: listFilter || 'inbox', due: tab === 'today' ? td : null });
    $('#tk-tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; limit = 40; rerender(); } };
    el.querySelectorAll('[data-l]').forEach((b) => b.onclick = () => { listFilter = b.dataset.l || null; rerender(); });
    $('#tk-lists').onclick = () => manageLists(rerender);
    const q = $('#tk-quick');
    q.oninput = () => {
      if (!q.value.trim()) { $('#tk-qprev').textContent = ''; return; }
      const r = parseQuick(q.value);
      $('#tk-qprev').textContent = '→ ' + [r.due ? App.parseKey(r.due).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) + (r.time ? ' ' + r.time : '') : 'sans date', r.prio ? PRIO[r.prio].n : '', r.list ? listOf(r.list).name : ''].filter(Boolean).join(' · ');
    };
    q.onkeydown = (e) => {
      if (e.key !== 'Enter' || !q.value.trim()) return;
      const r = parseQuick(q.value); if (!r.title) return;
      save({ id: App.uid(), title: r.title, notes: '', prio: r.prio, list: r.list || listFilter || 'inbox', due: r.due || (tab === 'today' ? td : null), time: r.time, done: false, created: Date.now(), sub: [], repeat: 'none' });
      rerender(); setTimeout(() => el.querySelector('#tk-quick').focus(), 20);
    };
    // Mini graphique : tâches terminées par jour
    const days = Array.from({ length: 7 }, (_, i) => addDays(td, i - 6));
    const counts = days.map((d) => all.filter((t) => t.done && t.doneAt && App.dateKey(new Date(t.doneAt)) === d).length);
    const mx = Math.max(1, ...counts);
    $('#tk-week').innerHTML = `<div class="mini-bars">${counts.map((c, i) => `<div title="${c}"><i style="height:${c / mx * 100}%"></i><span>${App.parseKey(days[i]).toLocaleDateString('fr-FR', { weekday: 'narrow' })}</span></div>`).join('')}</div><div class="small muted" style="margin-top:6px">${counts.reduce((a, b) => a + b, 0)} tâches terminées</div>`;

    const main = $('#tk-main');
    const pool = (listFilter ? all.filter((t) => t.list === listFilter) : all);
    const openP = pool.filter((t) => !t.done).sort(sortTasks);
    const section = (title, arr, opts) => arr.length ? `<div class="tk-sec"><div class="tk-sec-h">${title}<span class="faint">${arr.length}</span></div>${arr.slice(0, limit).map((t) => rowHtml(t, opts)).join('')}${arr.length > limit ? `<button class="btn sm ghost tk-more">Afficher plus (${arr.length - limit})</button>` : ''}</div>` : '';
    if (tab === 'today') {
      const l = openP.filter((t) => t.due && t.due < td), n = openP.filter((t) => t.due === td);
      const doneT = pool.filter((t) => t.done && t.doneAt && App.dateKey(new Date(t.doneAt)) === td);
      const nodate = openP.filter((t) => !t.due && t.prio === 1).slice(0, 5);
      main.innerHTML = (l.length + n.length + nodate.length ? section('En retard', l) + section('Aujourd\'hui', n) + section('Prioritaires sans date', nodate) : `<div class="card empty"><div class="big-mark">${App.icon('check', 26)}</div>Rien pour aujourd'hui.<div class="small" style="margin-top:6px">Ajoutez une tâche ci-dessus, ou planifiez depuis « Toutes ».</div></div>`)
        + (doneT.length ? section('Terminées aujourd\'hui', doneT) : '');
    } else if (tab === 'upcoming') {
      let html = '';
      for (let i = 1; i <= 14; i++) { const d = addDays(td, i); const arr = openP.filter((t) => t.due === d); if (arr.length) html += section(App.parseKey(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }), arr); }
      const later = openP.filter((t) => t.due && t.due > addDays(td, 14));
      html += section('Plus tard', later);
      main.innerHTML = html || '<div class="card empty">Rien de planifié dans les deux prochaines semaines.</div>';
    } else if (tab === 'matrix') {
      // Eisenhower : important = priorité haute/moyenne ; urgent = coché, ou échéance ≤ 2 jours
      const soon = addDays(td, 2);
      const urgent = (t) => t.urgent || (t.due && t.due <= soon);
      const imp = (t) => t.prio === 1 || t.prio === 2;
      const quads = [
        ['Faire maintenant', 'Important & urgent', openP.filter((t) => imp(t) && urgent(t)), '#b4322a'],
        ['Planifier', 'Important, pas urgent', openP.filter((t) => imp(t) && !urgent(t)), '#2f5d8a'],
        ['Déléguer / expédier', 'Urgent, peu important', openP.filter((t) => !imp(t) && urgent(t)), '#b07a1c'],
        ['Abandonner ?', 'Ni urgent ni important', openP.filter((t) => !imp(t) && !urgent(t)), '#5a554c'],
      ];
      main.innerHTML = `<div class="tk-matrix">${quads.map(([a, b, arr, c]) => `<div class="card tk-quad" style="--qc:${c}"><div class="tk-quad-h"><b>${a}</b><span class="small muted">${b}</span></div>${arr.slice(0, 12).map((t) => rowHtml(t)).join('') || '<div class="small faint" style="padding:8px 0">—</div>'}${arr.length > 12 ? `<div class="small muted">+${arr.length - 12}</div>` : ''}</div>`).join('')}</div>
        <p class="small muted" style="margin-top:10px">Important = priorité haute ou moyenne. Urgent = case « urgent » cochée ou échéance dans les 2 jours.</p>`;
    } else if (tab === 'all') {
      main.innerHTML = `<input type="search" id="tk-search" placeholder="Rechercher…" value="${App.esc(search)}" style="margin-bottom:12px"><div id="tk-res"></div>`;
      const draw = () => {
        const qn = App.normalize(search);
        const arr = openP.filter((t) => !qn || App.normalize(t.title + ' ' + (t.notes || '')).includes(qn));
        const byList = lists().map((l) => section(`<i class="dot" style="background:${l.color}"></i> ${App.esc(l.name)}`, arr.filter((t) => t.list === l.id), { hideList: true })).join('');
        main.querySelector('#tk-res').innerHTML = byList || '<div class="card empty">Aucune tâche.</div>';
        bindRows(main.querySelector('#tk-res'), rerender);
      };
      main.querySelector('#tk-search').oninput = (e) => { search = e.target.value; draw(); };
      draw(); return;
    } else {
      const arr = pool.filter((t) => t.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
      main.innerHTML = arr.length ? `<div class="row" style="margin-bottom:10px"><span class="small muted">${arr.length} tâche(s) terminée(s)</span><span class="spacer"></span><button class="btn sm ghost" id="tk-purge">${App.icon('trash', 14)}Effacer celles de plus de 30 jours</button></div>` + arr.slice(0, 150).map((t) => rowHtml(t)).join('') : '<div class="card empty">Aucune tâche terminée.</div>';
      const pb = main.querySelector('#tk-purge');
      if (pb) pb.onclick = () => { const lim = Date.now() - 30 * 86400000; S.update('items', [], (l) => l.filter((t) => !t.done || (t.doneAt || 0) > lim)); rerender(); };
    }
    bindRows(main, rerender);
    main.querySelectorAll('.tk-more').forEach((b) => b.onclick = () => { limit += 100; rerender(); });
  }

  function manageLists(onDone) {
    let ls = lists().map((l) => Object.assign({}, l));
    const m = App.modal('Listes', `<div id="ml"></div><button class="btn sm" id="ml-add" style="margin-top:8px">${App.icon('plus', 14)}Nouvelle liste</button>
      <p class="small muted">Supprimer une liste déplace ses tâches dans la boîte de réception.</p>
      <div class="row" style="margin-top:14px"><span class="spacer"></span><button class="btn primary" id="ml-save">Enregistrer</button></div>`);
    const draw = () => {
      m.el.querySelector('#ml').innerHTML = ls.map((l, i) => `<div class="cat-row"><input type="color" value="${l.color}" data-c="${i}"><input type="text" value="${App.esc(l.name)}" data-n="${i}">${l.id === 'inbox' ? '<span style="width:34px"></span>' : `<button class="icon-btn" data-d="${i}">${App.icon('trash', 16)}</button>`}</div>`).join('');
      m.el.querySelectorAll('[data-c]').forEach((x) => x.oninput = () => ls[x.dataset.c].color = x.value);
      m.el.querySelectorAll('[data-n]').forEach((x) => x.oninput = () => ls[x.dataset.n].name = x.value);
      m.el.querySelectorAll('[data-d]').forEach((x) => x.onclick = () => { ls.splice(+x.dataset.d, 1); draw(); });
    };
    draw();
    m.el.querySelector('#ml-add').onclick = () => { ls.push({ id: App.uid(), name: 'Nouvelle liste', color: App.ACCENTS[ls.length % App.ACCENTS.length] }); draw(); };
    m.el.querySelector('#ml-save').onclick = () => {
      ls = ls.filter((l) => l.id === 'inbox' || l.name.trim()); S.set('lists', ls);
      const ids = new Set(ls.map((l) => l.id));
      S.update('items', [], (arr) => arr.map((t) => ids.has(t.list) ? t : Object.assign({}, t, { list: 'inbox' })));
      m.close(); onDone && onDone();
    };
  }

  App.registerModule({
    id: 'tasks',
    title: 'Tâches',
    short: 'Tâches',
    icon: 'tasks',
    color: '#b4322a',
    order: 12,
    widgetSize: 'md',
    render,
    widget(el) {
      const td = today();
      const open = items().filter((t) => !t.done && t.due && t.due <= td).sort(sortTasks);
      const pr = items().filter((t) => !t.done && !t.due && t.prio === 1).slice(0, 3);
      const show = open.concat(pr).slice(0, 6);
      el.innerHTML = (show.length ? show.map((t) => rowHtml(t, { hideList: true })).join('') : '<div class="small muted" style="padding:6px 0">Rien d\'urgent aujourd\'hui.</div>') +
        (open.length + pr.length > 6 ? `<div class="small muted">+${open.length + pr.length - 6} autre(s)</div>` : '') +
        `<div class="cal-quick sm" style="margin-top:8px"><input type="text" id="w-tk" placeholder="+ Tâche (Entrée)" autocomplete="off"></div>`;
      bindRows(el, () => App.route());
      el.querySelector('#w-tk').onkeydown = (e) => {
        if (e.key !== 'Enter' || !e.target.value.trim()) return;
        const r = parseQuick(e.target.value); if (!r.title) return;
        save({ id: App.uid(), title: r.title, notes: '', prio: r.prio, list: r.list || 'inbox', due: r.due || td, time: r.time, done: false, created: Date.now(), sub: [], repeat: 'none' });
        App.route();
      };
    },
    widgetData() {
      const td = today();
      return items().filter((t) => !t.done && t.due && t.due <= td).sort(sortTasks).slice(0, 12).map((t) => ({ title: t.title, due: t.due, time: t.time || null, prio: t.prio || 0, late: t.due < td }));
    },
  });

  // Les tâches datées apparaissent dans le calendrier
  App.calendarSources = App.calendarSources || [];
  App.calendarSources.push({
    id: 'tasks',
    itemsOn(day) {
      const k = App.dateKey(day);
      return items().filter((t) => t.due === k).sort(sortTasks).map((t) => ({ title: (t.time ? t.time + ' ' : '') + t.title, done: t.done, color: t.prio ? PRIO[t.prio].c : listOf(t.list).color, kind: 'tâche', onOpen: () => edit(items().find((x) => x.id === t.id), () => App.route()) }));
    },
  });
  App.tasks = { items, open: () => items().filter((t) => !t.done).sort(sortTasks), toggleDone, save };
})();
