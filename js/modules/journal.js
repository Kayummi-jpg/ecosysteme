/* Module : Journal
   - Une page par jour : humeur, énergie, 3 gratitudes, texte libre, étiquettes
   - Question de réflexion du jour (tournante)
   - Enregistrement automatique pendant la frappe
   - « Année en pixels », courbe d'humeur, humeur par jour de la semaine et par étiquette,
     lien avec le sommeil / sport / focus via les étiquettes et le module Focus
   Données : entries = { 'AAAA-MM-JJ': { mood, energy, grat:[3], text, tags:[], updated } } */
(function () {
  const S = App.store('journal');
  const MOODS = [
    { v: 1, n: 'Très difficile', c: '#7a4a6a' },
    { v: 2, n: 'Bof', c: '#8a6f9a' },
    { v: 3, n: 'Correct', c: '#b9a77a' },
    { v: 4, n: 'Bien', c: '#7aa57a' },
    { v: 5, n: 'Excellent', c: '#3d7a5a' },
  ];
  const PROMPTS = [
    'Qu\'est-ce qui m\'a donné de l\'énergie aujourd\'hui ? Et qu\'est-ce qui m\'en a pris ?',
    'Quelle petite victoire puis-je célébrer ?',
    'Qu\'ai-je appris aujourd\'hui, même de minuscule ?',
    'Si je revivais cette journée, que ferais-je différemment ?',
    'Quelle conversation m\'a marqué, et pourquoi ?',
    'Sur quoi ai-je passé du temps qui ne comptait pas vraiment ?',
    'Quelle est la chose la plus importante à faire demain ?',
    'De quoi ai-je eu peur, et était-ce justifié ?',
    'Qu\'est-ce que je remets à plus tard en ce moment ? Quel serait le premier pas de 2 minutes ?',
    'Quand me suis-je senti pleinement concentré aujourd\'hui ?',
    'Qu\'est-ce que je ferais si je n\'avais pas peur d\'échouer ?',
    'Quelle habitude m\'a aidé cette semaine ?',
    'Quelle phrase, idée ou lecture m\'a fait réfléchir ?',
    'De quoi suis-je fier, que personne n\'a vu ?',
    'Qu\'est-ce qui me préoccupe ? Qu\'est-ce qui dépend de moi là-dedans ?',
    'À qui pourrais-je dire merci, et pour quoi ?',
    'Quel moment de la journée aimerais-je garder en mémoire ?',
    'Où en suis-je de mes objectifs du mois ?',
    'Qu\'est-ce qui m\'a fait rire ?',
    'Quelle décision ai-je prise aujourd\'hui, et sur quoi reposait-elle ?',
    'Qu\'est-ce que mon corps m\'a dit aujourd\'hui (fatigue, tension, énergie) ?',
    'Quelle croyance sur moi-même a été remise en question ?',
    'Si un ami vivait ma journée, quel conseil lui donnerais-je ?',
    'Qu\'est-ce que j\'ai évité, et pourquoi ?',
    'Quelle compétence ai-je fait progresser ?',
    'Comment ai-je pris soin de moi ?',
    'Qu\'est-ce que j\'attends avec impatience ?',
    'Quel est le meilleur usage de mon temps libre demain ?',
    'Quelle erreur m\'a appris quelque chose ?',
    'En trois mots, comment résumerais-je cette journée ?',
  ];
  const TAGS = ['sport', 'bien dormi', 'mal dormi', 'amis', 'famille', 'études', 'travail', 'lecture', 'nature', 'écrans', 'malade', 'voyage', 'créatif', 'stress'];
  const entries = () => S.get('entries', {});
  const td = () => App.dateKey();
  const addDays = (k, n) => { const d = App.parseKey(k); d.setDate(d.getDate() + n); return App.dateKey(d); };
  const promptFor = (k) => PROMPTS[((App.dayNumber(App.parseKey(k)) % PROMPTS.length) + PROMPTS.length) % PROMPTS.length];
  const moodC = (v) => (MOODS[v - 1] || {}).c || 'var(--card2)';
  function saveEntry(k, patch) {
    S.update('entries', {}, (e) => {
      const cur = Object.assign({ grat: ['', '', ''], tags: [], text: '' }, e[k] || {}, patch, { updated: Date.now() });
      const empty = !cur.mood && !cur.energy && !cur.text.trim() && !cur.grat.some((g) => g.trim()) && !cur.tags.length;
      const c = Object.assign({}, e); if (empty) delete c[k]; else c[k] = cur; return c;
    });
  }
  function streak() {
    const e = entries(); let k = e[td()] ? td() : addDays(td(), -1); let n = 0;
    while (e[k]) { n++; k = addDays(k, -1); }
    return n;
  }

  let tab = 'today', day = null, q = '', lastToday = null;
  function render(el, params) {
    // params : arrivée sur la page. Si l'on était sur « aujourd'hui » et que la date a changé, on suit.
    if (!day || (params && day === lastToday)) day = td();
    lastToday = td();
    el.innerHTML = `
      <div class="page-head"><div><h1>Journal</h1><div class="sub">${Object.keys(entries()).length} page(s)${streak() > 1 ? ' · ' + streak() + ' jours d\'affilée' : ''}</div></div></div>
      <div class="tabs" id="jr-tabs">${[['today', 'Écrire'], ['history', 'Relire'], ['mood', 'Humeur']].map(([a, b]) => `<button data-t="${a}" class="${a === tab ? 'on' : ''}">${b}</button>`).join('')}</div>
      <div id="jr-main"></div>`;
    const rerender = () => render(el);
    el.querySelector('#jr-tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; if (tab === 'today') day = td(); rerender(); } };
    const main = el.querySelector('#jr-main');
    if (tab === 'today') writeView(main, rerender);
    else if (tab === 'history') historyView(main, rerender);
    else moodView(main, rerender);
  }

  function writeView(main, rerender) {
    const all = entries(), shown = day; // « shown » : la page affichée, même si « day » change avant l'enregistrement
    const e = Object.assign({ grat: ['', '', ''], tags: [], text: '' }, all[day] || {});
    const d = App.parseKey(day);
    // « Il y a un an » : relire une ancienne page renforce la mémoire autobiographique
    const past = [365, 180, 30, 7].map((n) => [n, addDays(day, -n)]).filter(([, k]) => all[k] && (all[k].text || '').trim());
    const extraTags = [...new Set(Object.values(all).flatMap((x) => x.tags || []))].filter((t) => !TAGS.includes(t));
    main.innerHTML = `
      <div class="row" style="margin-bottom:14px"><button class="icon-btn" id="jr-prev">${App.icon('left')}</button>
        <div style="font-family:var(--font-display);font-size:20px;text-transform:capitalize">${day === td() ? 'Aujourd\'hui' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
        <button class="icon-btn" id="jr-next" ${day >= td() ? 'disabled style="opacity:.3"' : ''}>${App.icon('right')}</button><span class="spacer"></span><span class="small faint" id="jr-saved"></span></div>
      <div class="jr-grid">
        <div class="stack">
          <div class="card"><div class="card-title">Humeur</div><div class="jr-moods" id="jr-mood">${MOODS.map((m) => `<button data-m="${m.v}" class="${e.mood === m.v ? 'on' : ''}" style="--mc:${m.c}"><i></i><span>${m.n}</span></button>`).join('')}</div>
            <div class="card-title" style="margin-top:16px">Énergie</div><div class="jr-energy" id="jr-en">${[1, 2, 3, 4, 5].map((v) => `<button data-e="${v}" class="${(e.energy || 0) >= v ? 'on' : ''}" aria-label="Énergie ${v}"></button>`).join('')}</div></div>
          <div class="card"><div class="card-title">${App.icon('sparkles', 15)}Trois gratitudes</div>
            ${[0, 1, 2].map((i) => `<input type="text" class="jr-grat" data-g="${i}" value="${App.esc(e.grat[i] || '')}" placeholder="${['Une personne…', 'Un moment…', 'Une chose simple…'][i]}">`).join('')}
            <p class="small faint" style="margin:6px 0 0">Noter trois choses précises chaque jour améliore durablement le bien-être (Emmons & McCullough, 2003 ; Seligman, 2005).</p></div>
          <div class="card"><div class="card-title">${App.icon('filter', 15)}Étiquettes</div><div class="row wrap" id="jr-tags">${TAGS.concat(extraTags).map((t) => `<button class="chip jr-tag ${e.tags.includes(t) ? 'on' : ''}" data-tag="${App.esc(t)}">${App.esc(t)}</button>`).join('')}</div>
            <input type="text" id="jr-newtag" placeholder="+ étiquette (Entrée)" style="margin-top:8px"></div>
        </div>
        <div class="card jr-write"><div class="jr-prompt">${App.icon('pen', 15)} ${App.esc(promptFor(day))}</div>
          <textarea id="jr-text" placeholder="Écrivez librement… (enregistrement automatique)">${App.esc(e.text || '')}</textarea>
          <div class="small faint" id="jr-count"></div>
          ${past.length ? `<div class="jr-past">${past.map(([n, k]) => `<button class="jr-pastbtn" data-k="${k}"><b>${n === 365 ? 'Il y a un an' : n === 180 ? 'Il y a 6 mois' : n === 30 ? 'Il y a un mois' : 'Il y a une semaine'}</b><span>${App.esc(all[k].text.slice(0, 110))}${all[k].text.length > 110 ? '…' : ''}</span></button>`).join('')}</div>` : ''}
        </div>
      </div>`;
    const $ = (s) => main.querySelector(s);
    const saved = () => { $('#jr-saved').textContent = 'Enregistré ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };
    const words = () => { const n = ($('#jr-text').value.match(/\S+/g) || []).length; $('#jr-count').textContent = n ? n + ' mot' + (n > 1 ? 's' : '') : ''; };
    words();
    $('#jr-prev').onclick = () => { day = addDays(day, -1); rerender(); };
    $('#jr-next').onclick = () => { if (day < td()) { day = addDays(day, 1); rerender(); } };
    $('#jr-mood').onclick = (ev) => { const b = ev.target.closest('[data-m]'); if (!b) return; const v = +b.dataset.m; const nv = e.mood === v ? null : v; e.mood = nv; saveEntry(shown, { mood: nv }); main.querySelectorAll('[data-m]').forEach((x) => x.classList.toggle('on', +x.dataset.m === nv)); saved(); };
    $('#jr-en').onclick = (ev) => { const b = ev.target.closest('[data-e]'); if (!b) return; const v = +b.dataset.e; const nv = e.energy === v ? null : v; e.energy = nv; saveEntry(shown, { energy: nv }); main.querySelectorAll('[data-e]').forEach((x) => x.classList.toggle('on', nv && +x.dataset.e <= nv)); saved(); };
    let tmr = null;
    // gratitudes et texte s'enregistrent ensemble : un minuteur commun n'en oublie aucun
    const saveTexts = () => saveEntry(shown, { grat: [...main.querySelectorAll('.jr-grat')].map((x) => x.value), text: $('#jr-text').value });
    const deb = () => { clearTimeout(tmr); tmr = setTimeout(() => { saveTexts(); saved(); }, 500); };
    main.querySelectorAll('.jr-grat').forEach((inp) => inp.oninput = deb);
    $('#jr-text').oninput = () => { words(); deb(); };
    $('#jr-text').onblur = () => { clearTimeout(tmr); saveTexts(); };
    $('#jr-tags').onclick = (ev) => { const b = ev.target.closest('[data-tag]'); if (!b) return; const t = b.dataset.tag; e.tags = e.tags.includes(t) ? e.tags.filter((x) => x !== t) : e.tags.concat(t); b.classList.toggle('on'); saveEntry(shown, { tags: e.tags }); saved(); };
    $('#jr-newtag').onkeydown = (ev) => { if (ev.key !== 'Enter') return; const t = ev.target.value.trim().toLowerCase(); if (!t) return; if (!e.tags.includes(t)) e.tags = e.tags.concat(t); saveEntry(shown, { tags: e.tags }); rerender(); };
    main.querySelectorAll('.jr-pastbtn').forEach((b) => b.onclick = () => { day = b.dataset.k; rerender(); });
    // autofocus du texte sur ordinateur uniquement (sur iPhone le clavier masquerait l'humeur)
    if (window.innerWidth > 820 && day === td()) setTimeout(() => { const t = $('#jr-text'); if (t && !t.value) t.focus(); }, 50);
  }

  function historyView(main, rerender) {
    main.innerHTML = `<input type="search" id="jr-q" placeholder="Rechercher dans le journal (texte, gratitude, étiquette)…" value="${App.esc(q)}" style="margin-bottom:14px"><div id="jr-list"></div>`;
    const draw = () => {
      const qn = App.normalize(q);
      const list = Object.entries(entries()).sort((a, b) => a[0] < b[0] ? 1 : -1)
        .filter(([, e]) => !qn || App.normalize((e.text || '') + ' ' + (e.grat || []).join(' ') + ' ' + (e.tags || []).join(' ')).includes(qn));
      main.querySelector('#jr-list').innerHTML = list.length ? list.slice(0, 200).map(([k, e]) => `<div class="card jr-entry" data-k="${k}" style="--mc:${moodC(e.mood)}">
        <div class="row"><b style="text-transform:capitalize">${App.parseKey(k).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</b><span class="spacer"></span>${e.mood ? `<span class="small" style="color:${moodC(e.mood)}">● ${MOODS[e.mood - 1].n}</span>` : ''}</div>
        ${e.text ? `<p style="margin:8px 0 0;white-space:pre-wrap">${App.esc(e.text.length > 400 ? e.text.slice(0, 400) + '…' : e.text)}</p>` : ''}
        ${(e.grat || []).some((g) => g.trim()) ? `<div class="small muted" style="margin-top:6px">Merci : ${(e.grat || []).filter((g) => g.trim()).map(App.esc).join(' · ')}</div>` : ''}
        ${(e.tags || []).length ? `<div class="row wrap" style="margin-top:8px;gap:4px">${e.tags.map((t) => `<span class="chip">${App.esc(t)}</span>`).join('')}</div>` : ''}</div>`).join('') : '<div class="card empty">Aucune page' + (q ? ' trouvée' : ' pour l\'instant') + '.</div>';
      main.querySelectorAll('.jr-entry').forEach((c) => c.onclick = () => { day = c.dataset.k; tab = 'today'; rerender(); });
    };
    main.querySelector('#jr-q').oninput = (e) => { q = e.target.value; draw(); };
    draw();
  }

  function moodView(main) {
    const E = entries(); const year = new Date().getFullYear();
    // Année en pixels
    let px = '<div class="jr-pixels"><div></div>' + 'JFMAMJJASOND'.split('').map((m) => `<div class="small faint" style="text-align:center">${m}</div>`).join('');
    for (let dd = 1; dd <= 31; dd++) {
      px += `<div class="small faint" style="text-align:right;padding-right:4px;font-size:10px">${dd % 5 === 0 || dd === 1 ? dd : ''}</div>`;
      for (let mo = 0; mo < 12; mo++) {
        const d = new Date(year, mo, dd);
        if (d.getMonth() !== mo) { px += '<i class="na"></i>'; continue; }
        const e = E[App.dateKey(d)];
        px += `<i style="${e && e.mood ? 'background:' + moodC(e.mood) : ''}" title="${d.toLocaleDateString('fr-FR')}${e && e.mood ? ' — ' + MOODS[e.mood - 1].n : ''}"></i>`;
      }
    }
    px += '</div>';
    // Courbe 30 jours
    const days = Array.from({ length: 30 }, (_, i) => addDays(td(), i - 29));
    const W = 600, H = 140;
    const pts = days.map((k, i) => E[k] && E[k].mood ? [i / 29 * W, H - (E[k].mood - 1) / 4 * (H - 20) - 10] : null);
    const path = pts.reduce((acc, p) => p ? acc + (acc && acc.slice(-1) !== 'M' ? ' L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1) : acc, '');
    const svg = `<svg viewBox="0 0 ${W} ${H}" class="jr-curve" preserveAspectRatio="none">${[1, 2, 3, 4, 5].map((v) => `<line x1="0" x2="${W}" y1="${H - (v - 1) / 4 * (H - 20) - 10}" y2="${H - (v - 1) / 4 * (H - 20) - 10}" class="jr-gl"/>`).join('')}<path d="${path}" class="jr-line"/>${pts.map((p, i) => p ? `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${moodC(E[days[i]].mood)}"/>` : '').join('')}</svg>`;
    // Par jour de semaine et par étiquette
    const avg = (arr) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
    const all = Object.entries(E).filter(([, e]) => e.mood);
    const base = avg(all.map(([, e]) => e.mood));
    const wd = [1, 2, 3, 4, 5, 6, 0].map((w) => [w, avg(all.filter(([k]) => App.parseKey(k).getDay() === w).map(([, e]) => e.mood))]);
    const tagStats = {}; all.forEach(([, e]) => (e.tags || []).forEach((t) => { (tagStats[t] = tagStats[t] || []).push(e.mood); }));
    const tagRows = Object.entries(tagStats).filter(([, a]) => a.length >= 3).map(([t, a]) => [t, avg(a), a.length]).sort((a, b) => b[1] - a[1]);
    // Focus : humeur les jours avec ≥ 50 min de concentration
    let focusLine = '';
    if (App.focus) {
      const by = App.focus.stats().byDay;
      const hi = all.filter(([k]) => (by[k] || 0) >= 50).map(([, e]) => e.mood), lo = all.filter(([k]) => (by[k] || 0) < 50).map(([, e]) => e.mood);
      if (hi.length >= 3 && lo.length >= 3) focusLine = `<p class="small muted">Jours avec ≥ 50 min de focus : humeur moyenne <b>${avg(hi).toFixed(1)}</b> contre <b>${avg(lo).toFixed(1)}</b> les autres jours.</p>`;
    }
    const DN = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
    main.innerHTML = all.length < 2 ? `<div class="card empty"><div class="big-mark">${App.icon('chart', 26)}</div>Notez votre humeur quelques jours pour voir apparaître vos tendances.</div>` : `
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr))">
        <div class="card"><div class="card-title">30 derniers jours</div>${svg}<div class="row small faint" style="justify-content:space-between"><span>${App.parseKey(days[0]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span><span>aujourd'hui</span></div></div>
        <div class="card"><div class="card-title">Par jour de la semaine</div>${wd.map(([w, a]) => `<div class="jr-bar"><span>${DN[w]}</span><div class="progress"><i style="width:${a ? (a - 1) / 4 * 100 : 0}%;background:${a ? moodC(Math.round(a)) : 'transparent'}"></i></div><span class="small faint">${a ? a.toFixed(1) : '—'}</span></div>`).join('')}</div>
        <div class="card"><div class="card-title">Ce qui accompagne vos bons jours</div>${tagRows.length ? tagRows.slice(0, 10).map(([t, a, n]) => `<div class="jr-bar"><span>${App.esc(t)}</span><div class="progress"><i style="width:${(a - 1) / 4 * 100}%;background:${moodC(Math.round(a))}"></i></div><span class="small ${a > base + 0.2 ? '' : 'faint'}" style="${a > base + 0.2 ? 'color:#3d7a5a' : a < base - 0.2 ? 'color:#9a3f5a' : ''}">${a.toFixed(1)}</span></div>`).join('') + `<p class="small faint">Moyenne générale : ${base.toFixed(1)}. Étiquettes utilisées au moins 3 fois. Corrélation ≠ causalité !</p>` : '<p class="small muted">Ajoutez des étiquettes à vos pages (sport, bien dormi…) pour voir lesquelles vont avec vos meilleurs jours.</p>'}${focusLine}</div>
        <div class="card"><div class="card-title">Année ${year} en pixels</div>${px}<div class="row wrap" style="margin-top:10px;gap:10px">${MOODS.map((m) => `<span class="small"><i class="dot" style="background:${m.c}"></i> ${m.n}</span>`).join('')}</div></div>
      </div>`;
  }

  App.registerModule({
    id: 'journal',
    title: 'Journal',
    short: 'Journal',
    icon: 'pen',
    color: '#6b4f8a',
    order: 18,
    widgetSize: 'sm',
    render,
    widget(el) {
      const k = td(); const e = entries()[k] || {};
      el.innerHTML = `<div class="small muted" style="margin-bottom:8px">Comment ça va aujourd'hui ?</div>
        <div class="jr-moods mini">${MOODS.map((m) => `<button data-m="${m.v}" class="${e.mood === m.v ? 'on' : ''}" style="--mc:${m.c}" title="${m.n}"><i></i></button>`).join('')}</div>
        <a href="#/journal" class="small jr-wprompt">${App.icon('pen', 13)} ${App.esc(promptFor(k))}</a>`;
      el.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => { const v = +b.dataset.m; saveEntry(k, { mood: e.mood === v ? null : v }); this.widget(el); });
    },
    widgetData() { const e = entries()[td()] || {}; return { mood: e.mood || null, written: !!(e.text || '').trim(), streak: streak(), prompt: promptFor(td()) }; },
  });
})();
