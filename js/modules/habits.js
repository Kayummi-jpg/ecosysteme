/* Module : Habitudes
   Fondé sur la recherche :
   - Intentions de mise en œuvre (Gollwitzer, 1999) : « Quand [déclencheur], je [action] » → champ « déclencheur »
   - Ancrage / habit stacking : on accroche la nouvelle habitude à une routine existante
   - Automatisation progressive (Lally et al., 2010) : ~66 jours en médiane, un oubli isolé ne casse rien
     → on affiche un « score de force » lissé plutôt que de tout miser sur la série
   - Objectif hebdomadaire possible (ex. 3× / semaine) : la série compte alors en semaines
   Données : habits = [{id,name,cue,color,target(1-7 par semaine),created,archived,order}]
             log = { habitId: { 'AAAA-MM-JJ': 1 } } */
(function () {
  const S = App.store('habits');
  const habits = () => S.get('habits', []).filter((h) => !h.archived).sort((a, b) => (a.order || 0) - (b.order || 0));
  const allHabits = () => S.get('habits', []);
  const log = () => S.get('log', {});
  const td = () => App.dateKey();
  const addDays = (k, n) => { const d = App.parseKey(k); d.setDate(d.getDate() + n); return App.dateKey(d); };
  const mondayOf = (k) => { const d = App.parseKey(k); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return App.dateKey(d); };
  const isDone = (h, k) => !!(log()[h.id] || {})[k];

  function toggle(h, k) {
    S.update('log', {}, (l) => {
      const m = Object.assign({}, l[h.id] || {});
      if (m[k]) delete m[k]; else m[k] = 1;
      return Object.assign({}, l, { [h.id]: m });
    });
  }

  /** Premier jour suivi : la création, ou avant si des jours antérieurs ont été cochés */
  function firstDay(h, m) {
    const made = h.created ? App.dateKey(new Date(h.created)) : td();
    const first = Object.keys(m).sort()[0];
    return first && first < made ? first : made;
  }

  /** Série actuelle et meilleure série. Quotidienne → jours ; hebdomadaire → semaines où l'objectif est atteint. */
  function streaks(h) {
    const m = log()[h.id] || {};
    const created = firstDay(h, m);
    let cur = 0, best = 0, run = 0;
    if ((h.target || 7) >= 7) {
      // aujourd'hui pas encore fait ne casse pas la série
      let k = m[td()] ? td() : addDays(td(), -1);
      while (m[k]) { cur++; k = addDays(k, -1); }
      const keys = Object.keys(m).sort();
      let prev = null;
      keys.forEach((x) => { run = prev && addDays(prev, 1) === x ? run + 1 : 1; best = Math.max(best, run); prev = x; });
      return { cur, best, unit: 'j' };
    }
    const weekOk = (mon) => { let c = 0; for (let i = 0; i < 7; i++) if (m[addDays(mon, i)]) c++; return c >= h.target; };
    let mon = mondayOf(td());
    if (!weekOk(mon)) mon = addDays(mon, -7); // semaine en cours pas encore validée
    while (mon >= mondayOf(created) && weekOk(mon)) { cur++; mon = addDays(mon, -7); }
    for (let w = mondayOf(created); w <= mondayOf(td()); w = addDays(w, 7)) { run = weekOk(w) ? run + 1 : 0; best = Math.max(best, run); }
    return { cur, best, unit: 'sem.' };
  }
  /** Force de l'habitude (0-100) : moyenne exponentielle des réussites, demi-vie ~ 2 semaines.
      Un oubli fait baisser un peu, une longue régularité fait monter : plus fidèle à l'automatisation qu'une série. */
  function strength(h) {
    const m = log()[h.id] || {};
    const rate = (h.target || 7) / 7; // fréquence attendue
    const alpha = 1 - Math.pow(0.5, 1 / 14);
    // au-delà de 800 jours, le passé ne pèse plus rien : on part des 800 derniers
    const first = firstDay(h, m), oldest = addDays(td(), -800);
    let s = 0, k = first > oldest ? first : oldest;
    // le jour en cours ne compte que s'il est déjà fait
    while (k < td() || (k === td() && m[k])) {
      s = s + alpha * ((m[k] ? 1 : 0) - s);
      k = addDays(k, 1);
    }
    // la moyenne tend vers la fréquence réelle : on la rapporte à l'objectif (3×/sem. tenu = 100 %)
    return Math.min(100, Math.round(s / rate * 100));
  }
  const weekCount = (h) => { const m = log()[h.id] || {}; const mon = mondayOf(td()); let c = 0; for (let i = 0; i < 7; i++) if (m[addDays(mon, i)]) c++; return c; };
  const rate30 = (h) => {
    const m = log()[h.id] || {};
    const created = firstDay(h, m);
    let done = 0, days = 0;
    for (let i = 0; i < 30; i++) { const k = addDays(td(), -i); if (k < created) break; days++; if (m[k]) done++; }
    return days ? Math.min(100, Math.round(done / (days * (h.target || 7) / 7) * 100)) : 0;
  };

  function edit(h, onDone) {
    const x = h ? Object.assign({}, h) : { id: App.uid(), name: '', cue: '', color: App.ACCENTS[habits().length % App.ACCENTS.length], target: 7, created: Date.now(), order: habits().length };
    const SUGG = ['Lire 10 pages', 'Réviser mes cartes de langue', 'Méditer 5 minutes', 'Faire 20 pompes', 'Boire 1,5 L d\'eau', 'Pas d\'écran 30 min avant de dormir', 'Marcher 8 000 pas', 'Écrire mon journal'];
    const m = App.modal(h ? 'Modifier l\'habitude' : 'Nouvelle habitude', `
      <div class="fields">
        <label class="field full"><span>Habitude</span><input type="text" id="h-name" value="${App.esc(x.name)}" placeholder="Ex. Lire 10 pages"></label>
        ${h ? '' : `<div class="field full"><div class="row wrap" id="h-sugg">${SUGG.map((s) => `<button type="button" class="chip" style="cursor:pointer">${s}</button>`).join('')}</div></div>`}
        <label class="field full"><span>Déclencheur — « Quand… » (intention de mise en œuvre)</span><input type="text" id="h-cue" value="${App.esc(x.cue || '')}" placeholder="Ex. Après mon café du matin, à mon bureau"></label>
        <label class="field"><span>Objectif</span><select id="h-target">${[7, 6, 5, 4, 3, 2, 1].map((n) => `<option value="${n}" ${n === (x.target || 7) ? 'selected' : ''}>${n === 7 ? 'Tous les jours' : n + ' fois par semaine'}</option>`).join('')}</select></label>
        <label class="field"><span>Couleur</span><input type="color" id="h-color" value="${x.color}"></label>
      </div>
      <p class="small muted">Formuler « Quand X, je fais Y » double environ le taux de passage à l'acte (méta-analyse de Gollwitzer & Sheeran, 2006). Accrochez l'habitude à une routine déjà solide.</p>
      <div class="row wrap" style="margin-top:14px">${h ? `<button class="btn ghost" id="h-arch">Archiver</button><button class="btn danger ghost" id="h-del">${App.icon('trash', 16)}Supprimer</button>` : ''}<span class="spacer"></span><button class="btn ghost" data-close>Annuler</button><button class="btn primary" id="h-save">Enregistrer</button></div>`);
    const $ = (s) => m.el.querySelector(s);
    const sg = $('#h-sugg'); if (sg) sg.onclick = (e) => { const b = e.target.closest('button'); if (b) $('#h-name').value = b.textContent; };
    setTimeout(() => $('#h-name').focus(), 50);
    const done = () => { m.close(); onDone && onDone(); };
    $('#h-save').onclick = () => {
      const name = $('#h-name').value.trim(); if (!name) return $('#h-name').focus();
      Object.assign(x, { name, cue: $('#h-cue').value.trim(), target: +$('#h-target').value, color: $('#h-color').value });
      S.update('habits', [], (l) => l.filter((y) => y.id !== x.id).concat(x)); done();
    };
    if (h) {
      $('#h-arch').onclick = () => { S.update('habits', [], (l) => l.map((y) => y.id === x.id ? Object.assign({}, y, { archived: true }) : y)); done(); };
      $('#h-del').onclick = () => { if (!confirm('Supprimer « ' + x.name + ' » et tout son historique ?')) return; S.update('habits', [], (l) => l.filter((y) => y.id !== x.id)); S.update('log', {}, (l) => { const c = Object.assign({}, l); delete c[x.id]; return c; }); done(); };
    }
  }

  /** Carte de chaleur sur ~26 semaines */
  function heatmap(h, weeks) {
    const m = log()[h.id] || {};
    const start = addDays(mondayOf(td()), -7 * (weeks - 1));
    let html = '<div class="hb-heat" style="grid-template-columns:repeat(' + weeks + ',minmax(0,15px))">';
    for (let w = 0; w < weeks; w++) {
      html += '<div class="hb-heat-col">';
      for (let d = 0; d < 7; d++) {
        const k = addDays(start, w * 7 + d);
        const fut = k > td();
        html += `<i class="${fut ? 'fut' : m[k] ? 'on' : ''}" title="${App.parseKey(k).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}" style="${m[k] ? 'background:' + h.color : ''}"></i>`;
      }
      html += '</div>';
    }
    return html + '</div>';
  }

  let tab = 'today';
  function render(el) {
    const hs = habits();
    const k = td();
    const doneN = hs.filter((h) => isDone(h, k)).length;
    el.innerHTML = `
      <div class="page-head"><div><h1>Habitudes</h1><div class="sub">${hs.length ? doneN + ' / ' + hs.length + ' aujourd\'hui' : 'Construisez des routines solides'}</div></div>
        <span class="spacer"></span><button class="btn primary sm" id="hb-add">${App.icon('plus', 16)}Nouvelle habitude</button></div>
      <div class="tabs" id="hb-tabs">${[['today', 'Aujourd\'hui'], ['stats', 'Progression'], ['method', 'Méthode']].map(([a, b]) => `<button data-t="${a}" class="${a === tab ? 'on' : ''}">${b}</button>`).join('')}</div>
      <div id="hb-main"></div>`;
    const rerender = () => render(el);
    el.querySelector('#hb-add').onclick = () => edit(null, rerender);
    el.querySelector('#hb-tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; rerender(); } };
    const main = el.querySelector('#hb-main');
    if (tab === 'method') { main.innerHTML = methodHtml(); return; }
    if (!hs.length) { main.innerHTML = `<div class="card empty"><div class="big-mark">${App.icon('repeat', 26)}</div>Aucune habitude pour l'instant.<div class="small" style="margin-top:6px">Commencez petit : une seule habitude, facile, accrochée à une routine existante.</div><button class="btn primary" id="hb-first" style="margin-top:14px">Créer ma première habitude</button></div>`; main.querySelector('#hb-first').onclick = () => edit(null, rerender); return; }
    if (tab === 'today') {
      const nd = window.innerWidth < 480 ? 5 : 7; const days = Array.from({ length: nd }, (_, i) => addDays(k, i - nd + 1)); const gcols = window.innerWidth < 640 ? `minmax(min(80px,100%),1fr) repeat(${nd},32px) 44px` : `minmax(min(130px,100%),1fr) repeat(${nd},40px) 62px`;
      main.innerHTML = `<div class="card hb-table"><div class="hb-row hb-head" style="grid-template-columns:${gcols}"><div></div>${days.map((d) => `<div class="${d === k ? 'today' : ''}">${App.parseKey(d).toLocaleDateString('fr-FR', { weekday: 'narrow' })}<b>${App.parseKey(d).getDate()}</b></div>`).join('')}<div>Série</div></div>
        ${hs.map((h) => { const st = streaks(h); const wc = weekCount(h); return `<div class="hb-row" style="--hc:${h.color};grid-template-columns:${gcols}"><div class="hb-name" data-edit="${h.id}"><b>${App.esc(h.name)}</b><span class="small muted">${h.cue ? App.esc(h.cue) : (h.target || 7) < 7 ? wc + ' / ' + h.target + ' cette semaine' : ''}</span></div>
          ${days.map((d) => `<button class="hb-cell ${isDone(h, d) ? 'on' : ''} ${d === k ? 'today' : ''}" data-h="${h.id}" data-d="${d}" aria-label="${App.esc(h.name)} ${d}">${isDone(h, d) ? App.icon('check', 15) : ''}</button>`).join('')}
          <div class="hb-streak">${st.cur ? App.icon('flame', 14) : ''}${st.cur}<span class="small faint"> ${st.unit}</span></div></div>`; }).join('')}</div>
        <p class="small muted" style="margin-top:10px">Touchez une case pour cocher ou décocher (les derniers jours restent modifiables). Touchez le nom pour modifier.</p>`;
      main.querySelectorAll('.hb-cell').forEach((b) => b.onclick = () => {
        const h = hs.find((x) => x.id === b.dataset.h); toggle(h, b.dataset.d);
        if (b.dataset.d === k && isDone(h, k)) { b.classList.add('pop'); const s = streaks(h); if (s.cur && s.cur % 7 === 0 && s.unit === 'j') App.toast(s.cur + ' jours d\'affilée — bravo !'); }
        setTimeout(rerender, 120);
      });
      main.querySelectorAll('[data-edit]').forEach((n) => n.onclick = () => edit(hs.find((x) => x.id === n.dataset.edit), rerender));
    } else {
      const weeks = window.innerWidth < 640 ? 17 : 26;
      main.innerHTML = hs.map((h) => { const st = streaks(h); const f = strength(h); return `<div class="card" style="margin-bottom:14px;--hc:${h.color}">
        <div class="row" style="margin-bottom:12px"><span class="dot" style="background:${h.color};width:12px;height:12px"></span><h3 style="font-size:19px">${App.esc(h.name)}</h3><span class="spacer"></span><button class="icon-btn sm-ic" data-edit="${h.id}" aria-label="Modifier">${App.icon('edit', 15)}</button></div>
        <div class="stats" style="margin-bottom:14px"><div class="stat"><b>${f}<small style="font-size:16px">%</small></b><span>force de l'habitude</span></div><div class="stat"><b>${st.cur}</b><span>série actuelle (${st.unit})</span></div><div class="stat"><b>${st.best}</b><span>meilleure série</span></div><div class="stat"><b>${rate30(h)}%</b><span>objectif atteint (30 j)</span></div></div>
        <div class="progress" style="margin-bottom:14px"><i style="width:${f}%;background:${h.color}"></i></div>
        ${heatmap(h, weeks)}</div>`; }).join('') +
        (allHabits().some((h) => h.archived) ? `<div class="card flat"><div class="card-title">Archivées</div>${allHabits().filter((h) => h.archived).map((h) => `<div class="row" style="padding:4px 0"><span>${App.esc(h.name)}</span><span class="spacer"></span><button class="btn sm ghost" data-unarch="${h.id}">Réactiver</button></div>`).join('')}</div>` : '');
      main.querySelectorAll('[data-edit]').forEach((n) => n.onclick = () => edit(hs.find((x) => x.id === n.dataset.edit), rerender));
      main.querySelectorAll('[data-unarch]').forEach((b) => b.onclick = () => { S.update('habits', [], (l) => l.map((y) => y.id === b.dataset.unarch ? Object.assign({}, y, { archived: false }) : y)); rerender(); });
    }
  }
  function methodHtml() {
    const cards = [
      ['Intention de mise en œuvre', 'Écrire « Quand [situation], je [action] » transforme une intention vague en réflexe conditionné. Effet moyen d = 0,65 sur 94 études (Gollwitzer & Sheeran, 2006).'],
      ['Ancrage (habit stacking)', 'Accrochez l\'habitude à une routine déjà automatique : « Après m\'être brossé les dents, je fais 10 pompes ». Le déclencheur existant porte la nouvelle action.'],
      ['Commencer ridiculement petit', 'La répétition dans un contexte stable compte plus que l\'intensité. Une version de 2 minutes faite tous les jours bat une heure faite au hasard.'],
      ['66 jours, pas 21', 'Dans l\'étude de Lally (2010), l\'automatisation atteint un plateau en 66 jours en médiane (de 18 à 254). Le « score de force » suit cette courbe plutôt qu\'une simple série.'],
      ['Un oubli ne casse rien', 'Manquer une fois n\'a pas d\'effet mesurable sur l\'automatisation. La règle utile : ne jamais manquer deux fois de suite.'],
      ['Environnement', 'Réduisez la friction des bonnes habitudes (livre posé sur l\'oreiller), augmentez celle des mauvaises (téléphone dans une autre pièce).'],
    ];
    return `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr))">${cards.map(([a, b]) => `<div class="card"><h3 style="font-size:18px;margin-bottom:8px">${a}</h3><p class="muted" style="margin:0;line-height:1.55">${b}</p></div>`).join('')}</div>`;
  }

  App.registerModule({
    id: 'habits',
    title: 'Habitudes',
    short: 'Habitudes',
    icon: 'repeat',
    color: '#3d7a5a',
    order: 14,
    widgetSize: 'md',
    render,
    widget(el) {
      const hs = habits(); const k = td();
      if (!hs.length) { el.innerHTML = '<div class="small muted">Aucune habitude. <a href="#/habits">En créer une</a></div>'; return; }
      el.innerHTML = `<div class="hb-w">${hs.map((h) => { const st = streaks(h); return `<button class="hb-w-item ${isDone(h, k) ? 'on' : ''}" data-h="${h.id}" style="--hc:${h.color}"><span class="hb-w-box">${isDone(h, k) ? App.icon('check', 14) : ''}</span><span class="hb-w-name">${App.esc(h.name)}</span><span class="small faint">${st.cur ? st.cur + ' ' + st.unit : ''}</span></button>`; }).join('')}</div>`;
      el.querySelectorAll('[data-h]').forEach((b) => b.onclick = () => { toggle(hs.find((x) => x.id === b.dataset.h), k); this.widget(el); });
    },
    widgetData() {
      const k = td();
      return habits().map((h) => ({ name: h.name, done: isDone(h, k), streak: streaks(h).cur, color: h.color }));
    },
  });
})();
