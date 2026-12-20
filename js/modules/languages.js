/* Module : Langues (chinois, russe, espagnol — extensible)
   ---------------------------------------------------------------------
   Inspiré de Duolingo pour la forme (parcours d'unités, leçons courtes,
   XP, série de jours), mais le cœur est la RÉPÉTITION ESPACÉE :
     1. Leçon  : découverte en flashcards + exercices variés (QCM, écoute,
                 saisie). Une erreur fait revenir l'item en fin de leçon.
     2. Mémoire: chaque mot devient une carte FSRS (difficulté, stabilité,
                 probabilité de rappel). Sa 1re révision est prévue demain.
     3. Révision: flashcards recto/verso notées Oublié/Difficile/Bien/Facile.
                 FSRS replanifie la carte juste avant que vous l'oubliiez.
     4. Courbe : visualisation de votre courbe de l'oubli et prévisions.
   Ajouter une langue : créez data/lang-xx.js sur le modèle des autres.
   ===================================================================== */
(function () {
  const S = App.store('lang');
  const LANGS = () => window.ECO_LANGS || {};
  const DAY = 86400000;

  /* ---------- Index des items ---------- */
  let INDEX = null;
  /** Une unité peut fournir directement `items` : on la découpe en leçons de ~7 mots. */
  function prepare() {
    Object.values(LANGS()).forEach((L) => L.units.forEach((u) => {
      if (u.lessons || !u.items) return;
      const n = Math.max(1, Math.round(u.items.length / (u.size || 7)));
      const per = Math.ceil(u.items.length / n);
      u.lessons = [];
      for (let i = 0; i < u.items.length; i += per) {
        const items = u.items.slice(i, i + per);
        u.lessons.push({ title: items.slice(0, 3).map((it) => it[0]).join(' · ') + (items.length > 3 ? ' …' : ''), items });
      }
    }));
  }
  function index() {
    if (INDEX) return INDEX;
    prepare();
    INDEX = {};
    Object.values(LANGS()).forEach((L) => L.units.forEach((u, ui) => u.lessons.forEach((les, li) => les.items.forEach((it) => {
      const id = L.id + ':' + it[0];
      if (!INDEX[id]) INDEX[id] = { id, lang: L.id, term: it[0], fr: it[1], roman: it[2] || '', unit: ui, lesson: li, letter: /^\S \S$/.test(it[0]) };
    }))));
    return INDEX;
  }
  const prefs = () => Object.assign({ retention: 0.9, autoplay: true, dailyGoal: 20, levels: {} }, S.get('prefs', {}));
  const cards = () => S.get('cards', {});
  const saveCard = (c) => S.update('cards', {}, (all) => { all[c.id] = c; return all; });
  /** Clé stable d'une leçon (titre d'unité + numéro), pour pouvoir ajouter du contenu sans casser la progression. */
  const lessonKey = (L, ui, li) => L.units[ui].title + '#' + li;
  /* ---------- Niveaux (ex. B2, A2, HSK 1) ---------- */
  const levelOf = (L) => prefs().levels[L.id] || L.defaultLevel || (L.levels || [''])[0];
  const rank = (L, lvl) => Math.max(0, (L.levels || []).indexOf(lvl));
  const progress = (lang) => (S.get('lessons', {})[lang] || {});
  function markActive(xp) {
    S.update('xp', 0, (x) => x + xp);
    S.update('days', {}, (d) => { const k = App.dateKey(); d[k] = (d[k] || 0) + xp; return d; });
  }
  function streak() {
    const d = S.get('days', {}); let n = 0;
    for (let i = 0; i < 3650; i++) { const k = new Date(); k.setDate(k.getDate() - i); if (d[App.dateKey(k)]) n++; else if (i > 0) break; }
    return n;
  }
  function dueCards(lang) {
    const now = Date.now(), all = cards(), idx = index();
    return Object.values(all).filter((c) => idx[c.id] && (!lang || idx[c.id].lang === lang) && c.due <= now)
      .sort((a, b) => (FSRS.currentR(a) || 0) - (FSRS.currentR(b) || 0));
  }
  const langCards = (lang) => Object.values(cards()).filter((c) => index()[c.id] && index()[c.id].lang === lang);
  const say = (item) => App.speak(item.letter ? item.term.split(' ')[0] : item.term.replace(/…/g, ''), LANGS()[item.lang].tts);
  /** Pastille de langue (les drapeaux emoji ne s'affichent pas sous Windows). */
  const badge = (L, size) => '<span class="lang-badge" style="background:' + L.color + ';width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * .5) + 'px">' + L.glyph + '</span>';
  const accepted = (s) => s.replace(/\(.*?\)/g, '').split(/[\/,;]| ou /).map(App.normalize).filter(Boolean);

  /* ---------- Vues ---------- */
  let active = null;   // langue courante
  let tab = 'path';
  let elRef = null;

  function render(el, params) {
    elRef = el;
    index();
    const prev = active;
    active = params[0] && LANGS()[params[0]] ? params[0] : null;
    if (active !== prev) tab = 'path';
    if (params[0] === 'review') {
      el.innerHTML = `<div class="page-head"><a class="icon-btn" href="#/lang" aria-label="Retour">${App.icon('left')}</a><div><h1>Révision</h1><div class="sub">Toutes les langues · flashcards FSRS</div></div></div><div id="rv-all"></div>`;
      return review(el.querySelector('#rv-all'), null);
    }
    if (params[1]) tab = params[1];
    if (!active) return renderHome(el);
    renderLang(el);
  }

  function renderHome(el) {
    const all = Object.values(LANGS());
    const due = dueCards().length;
    el.innerHTML = `
      <div class="page-head"><div><h1>Langues</h1><div class="sub">Leçons courtes + répétition espacée (FSRS) pour ne jamais oublier</div></div><span class="spacer"></span>
        <span class="chip">${App.icon('flame', 14)} ${streak()} j</span><span class="chip">${S.get('xp', 0)} XP</span></div>
      ${due ? `<div class="card row wrap" style="margin-bottom:16px;border-color:var(--accent)"><div><b>${due} carte(s) à réviser</b><div class="small muted">Réviser maintenant, c'est réviser au moment optimal de la courbe de l'oubli.</div></div><span class="spacer"></span><a class="btn primary" href="#/lang/review">Réviser tout</a></div>` : ''}
      <div class="lang-pick">${all.map((L) => {
        const lc = langCards(L.id); const d = dueCards(L.id).length;
        const total = L.units.reduce((s, u) => s + u.lessons.length, 0);
        const done = Object.keys(progress(L.id)).length;
        return `<div class="card lang-card" data-l="${L.id}" style="--mc:${L.color}">
          <div class="row">${badge(L, 46)}<div><h2>${L.name}</h2><div class="muted small">${L.native}</div></div></div>
          <div class="progress" style="margin:14px 0 8px"><i style="width:${done / total * 100}%;background:${L.color}"></i></div>
          <div class="row small muted"><span>${done}/${total} leçons</span><span class="spacer"></span><span>${lc.length} mots</span>${d ? `<span class="chip" style="color:${L.color}">${d} à revoir</span>` : ''}</div>
        </div>`;
      }).join('')}</div>
      <div class="card" style="margin-top:16px"><div class="card-title">Activité (XP par jour)</div>${heatmap()}</div>`;
    el.querySelectorAll('.lang-card').forEach((c) => c.onclick = () => App.go('lang/' + c.dataset.l));
  }

  function heatmap() {
    const d = S.get('days', {}); const cells = [];
    for (let i = 7 * 20 - 1; i >= 0; i--) {
      const k = new Date(); k.setDate(k.getDate() - i); const v = d[App.dateKey(k)] || 0;
      const a = v ? Math.min(1, .25 + v / 60) : 0;
      cells.push(`<i title="${App.dateKey(k)} : ${v} XP" style="${v ? 'background:color-mix(in srgb, var(--accent) ' + Math.round(a * 100) + '%, var(--card2))' : ''}"></i>`);
    }
    return '<div class="heat" style="grid-template-rows:repeat(7,14px);grid-auto-flow:column;grid-template-columns:none;grid-auto-columns:14px">' + cells.join('') + '</div>';
  }

  function renderLang(el) {
    const L = LANGS()[active];
    const d = dueCards(active).length;
    el.innerHTML = `
      <div class="page-head"><button class="icon-btn" id="l-back" aria-label="Retour">${App.icon('left')}</button>
        <div><h1 class="row">${badge(L, 34)}${L.name}</h1><div class="sub">${L.native} · ${Object.values(index()).filter((x) => x.lang === L.id).length} mots au programme</div></div><span class="spacer"></span>
        ${L.levels ? `<label class="row small muted">Mon niveau <select id="l-level" style="width:auto;padding:6px 10px">${L.levels.map((v) => `<option ${v === levelOf(L) ? 'selected' : ''}>${v}</option>`).join('')}</select></label>` : ''}
        <span class="chip">${App.icon('flame', 14)} ${streak()} j</span></div>
      <div class="tabs">${[['path', 'Parcours'], ['review', 'Réviser' + (d ? ' (' + d + ')' : '')], ['curve', 'Courbe de l\'oubli'], ['cards', 'Mes cartes']].map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div id="l-body"></div>`;
    el.querySelector('#l-back').onclick = () => App.go('lang');
    const lv = el.querySelector('#l-level');
    if (lv) lv.onchange = () => { const p = prefs(); p.levels[L.id] = lv.value; S.set('prefs', p); renderLang(el); };
    el.querySelector('.tabs').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.t; renderLang(el); };
    const body = el.querySelector('#l-body');
    if (tab === 'path') renderPath(body, L);
    else if (tab === 'review') review(body, active);
    else if (tab === 'curve') renderCurve(body, L);
    else renderCards(body, L);
  }

  /* ---------- Parcours (style Duolingo) ---------- */
  function renderPath(body, L) {
    const prog = progress(L.id);
    const myRank = rank(L, levelOf(L));
    const idx = index();
    const learned = langCards(L.id).length;
    const totalLessons = L.units.reduce((s, u) => s + u.lessons.length, 0);
    const doneLessons = L.units.reduce((s, u, ui) => s + u.lessons.filter((_, li) => prog[lessonKey(L, ui, li)]).length, 0);
    let unlocked = true; let todoMarked = false;
    let html = `<div class="card row wrap" style="margin-bottom:6px">
      <div><b>${doneLessons}/${totalLessons} leçons</b> · ${learned} mots en mémoire<div class="small muted">Niveau ${App.esc(levelOf(L))} : les unités en dessous sont ouvertes en révision, la suite se débloque leçon par leçon.</div></div>
      <span class="spacer"></span><button class="btn" id="l-practice" ${learned < 4 ? 'disabled' : ''}>${App.icon('sparkles', 16)}Pratique libre</button></div><div class="path">`;
    const zig = [0, 50, 80, 50, 0, -50, -80, -50];
    let n = 0;
    L.units.forEach((u, ui) => {
      const below = u.level && rank(L, u.level) < myRank;
      const uDone = u.lessons.filter((_, li) => prog[lessonKey(L, ui, li)]).length;
      html += `<div class="unit-banner" style="background:linear-gradient(135deg, ${L.color}, color-mix(in srgb, ${L.color} 55%, #000))${below ? ';opacity:.75' : ''}">
        <div class="small row" style="opacity:.9;font-weight:700;gap:6px">UNITÉ ${ui + 1}${u.level ? ` · ${App.esc(u.level)}` : ''}${below ? ' · RÉVISION' : ''}<span class="spacer"></span>${uDone}/${u.lessons.length}</div>
        <div class="row"><h3>${App.esc(u.title)}</h3><span class="spacer"></span>
        ${below ? `<button class="btn sm" data-toggle="${ui}" style="background:rgba(255,255,255,.18);border-color:transparent;color:#fff">Afficher</button>` : ''}
        <button class="btn sm" data-guide="${ui}" style="background:rgba(255,255,255,.18);border-color:transparent;color:#fff">${App.icon('book', 14)}Guide</button></div></div>
        <div class="path ${below ? 'hidden' : ''}" id="unit-${ui}" style="padding:0;width:100%">`;
      u.lessons.forEach((les, li) => {
        const p = prog[lessonKey(L, ui, li)];
        const isOpen = below || unlocked;
        const todo = isOpen && !p && !below && !todoMarked;
        if (todo) todoMarked = true;
        html += `<button class="node ${isOpen ? '' : 'locked'}" ${todo ? 'data-todo="1"' : ''} data-u="${ui}" data-li="${li}" style="background:${L.color};transform:translateX(${zig[n % zig.length]}px)" ${isOpen ? '' : 'aria-disabled="true"'} aria-label="${App.esc(les.title)}">
          ${p ? '★' : isOpen ? '▶' : '🔒'}${p ? `<span class="crown">${p.done}</span>` : ''}</button>
          <div class="node-label" style="transform:translateX(${zig[n % zig.length]}px)">${App.esc(les.title)}</div>`;
        if (!p && !below) unlocked = false;
        n++;
      });
      html += '</div>';
    });
    body.innerHTML = html + '</div>';
    body.querySelector('#l-practice').onclick = () => practice(body, L);
    body.querySelectorAll('[data-toggle]').forEach((b) => b.onclick = () => {
      const box = body.querySelector('#unit-' + b.dataset.toggle); box.classList.toggle('hidden');
      b.textContent = box.classList.contains('hidden') ? 'Afficher' : 'Masquer';
    });
    body.querySelectorAll('[data-guide]').forEach((b) => b.onclick = () => {
      const ui = +b.dataset.guide; const u = L.units[ui];
      const m = App.modal('Guide — ' + u.title, `${u.tip ? `<div class="explain">${u.tip}</div>` : ''}
        <div class="row wrap" style="margin-top:12px"><button class="btn sm" id="g-known">${App.icon('check', 14)}Je connais déjà toute l'unité</button></div>
        <h3 style="margin:16px 0 8px">Vocabulaire de l'unité (${u.lessons.reduce((s, l) => s + l.items.length, 0)} mots)</h3>` +
        u.lessons.map((les) => `<div class="small muted" style="margin-top:10px;font-weight:700">${App.esc(les.title)}</div>` + les.items.map((it) => `<div class="row" style="padding:4px 0"><b style="min-width:120px">${App.esc(it[0])}</b><span class="muted">${App.esc(it[2] || '')}</span><span class="spacer"></span><span style="text-align:right">${App.esc(it[1])}</span></div>`).join('')).join(''));
      m.el.querySelector('#g-known').onclick = () => {
        if (!confirm('Marquer les ' + u.lessons.length + ' leçons de « ' + u.title + ' » comme acquises ? Les mots seront ajoutés à vos révisions avec un long intervalle.')) return;
        u.lessons.forEach((les, li) => markKnown(L, ui, li));
        m.close(); renderPath(body, L);
      };
    });
    body.querySelectorAll('.node').forEach((b) => b.onclick = () => {
      if (b.classList.contains('locked')) return App.toast('Terminez la leçon précédente pour débloquer celle-ci');
      const ui = +b.dataset.u, li = +b.dataset.li; const les = L.units[ui].lessons[li];
      const m = App.modal(les.title, `<div class="small muted" style="margin-bottom:8px">${App.esc(L.units[ui].title)} · ${les.items.length} mots</div>` +
        les.items.map((it) => `<div class="row" style="padding:4px 0;border-bottom:1px solid var(--line)"><b>${App.esc(it[0])}</b><span class="muted small">${App.esc(it[2] || '')}</span><span class="spacer"></span><span style="text-align:right">${App.esc(it[1])}</span></div>`).join('') +
        `<div class="row wrap" style="margin-top:16px"><button class="btn" id="n-known">${App.icon('check', 16)}Je les connais déjà</button><span class="spacer"></span><button class="btn primary" id="n-go">${App.icon('zap', 16)}Commencer</button></div>`);
      m.el.querySelector('#n-go').onclick = () => { m.close(); lesson(body, L, les.items.map((it) => idx[L.id + ':' + it[0]]), { key: lessonKey(L, ui, li) }); };
      m.el.querySelector('#n-known').onclick = () => { markKnown(L, ui, li); m.close(); App.toast('Leçon validée — les mots reviendront en révision dans ~2 semaines'); renderPath(body, L); };
    });
    const target = body.querySelector('.node[data-todo]');
    if (target) setTimeout(() => target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
  }

  /** « Je connais déjà » : la leçon est validée et ses mots entrent en mémoire comme « Faciles ». */
  function markKnown(L, ui, li) {
    const now = Date.now(); const ret = prefs().retention; const les = L.units[ui].lessons[li];
    les.items.forEach((it) => { const id = L.id + ':' + it[0]; if (!cards()[id]) saveCard(FSRS.review(FSRS.newCard(id), 4, now, ret)); });
    S.update('lessons', {}, (all) => { const p = all[L.id] = all[L.id] || {}; const k = lessonKey(L, ui, li); p[k] = { done: Math.max(1, (p[k] && p[k].done) || 0), last: App.dateKey(), known: true }; return all; });
  }

  /** Pratique libre, illimitée : exercices sur les mots appris les plus fragiles. */
  function practice(body, L) {
    const idx = index();
    const weak = langCards(L.id).map((c) => ({ c, r: FSRS.currentR(c) || 0 })).sort((a, b) => a.r - b.r);
    const pick = App.shuffle(weak.slice(0, 20)).slice(0, 8).map((x) => idx[x.c.id]);
    lesson(body, L, pick, { practice: true });
  }

  /* ---------- Leçon : découverte + exercices ---------- */
  function lesson(body, L, items, opts) {
    opts = opts || {};
    const idx = index();
    const pool = Object.values(idx).filter((x) => x.lang === L.id);
    const distract = (item, field) => App.shuffle(pool.filter((x) => x.id !== item.id && x[field] !== item[field] && x.letter === item.letter)).slice(0, 3);
    const romanHint = L.id === 'zh' ? 'en pinyin (sans les tons) ou en caractères' : L.id === 'ru' ? 'en translittération ou en cyrillique' : '';

    // Construction de la file d'exercices
    const queue = [];
    if (!opts.practice) items.forEach((it) => queue.push({ kind: 'intro', it }));
    const ex = [];
    items.forEach((it) => {
      ex.push({ kind: 't2f', it });
      ex.push({ kind: Math.random() < .5 ? 'listen' : 'f2t', it });
      if (!it.letter) ex.push({ kind: 'type', it });
    });
    queue.push(...App.shuffle(ex));
    const errors = {};
    const total = queue.length;
    const exCount = ex.length;
    let doneCount = 0, combo = 0;

    const header = () => `<div class="lesson-top"><button class="icon-btn" id="ls-quit" aria-label="Quitter">${App.icon('x')}</button>
      <div class="progress"><i style="width:${doneCount / total * 100}%;background:${L.color}"></i></div>${combo >= 3 ? `<span class="chip" style="color:var(--warn)">${App.icon('flame', 13)} ${combo}</span>` : ''}</div>`;

    const step = () => {
      if (!queue.length) return finish();
      const q = queue.shift();
      const it = q.it;
      if (q.kind === 'intro') {
        body.innerHTML = header() + `<div class="lesson-box"><div class="ex-prompt" style="text-align:center">Nouveau mot · touchez la carte pour la retourner</div>
          <div class="flashcard" id="fc"><div class="flash-inner">
            <div class="flash-face"><div class="flash-term">${App.esc(it.term)}</div>${it.roman ? `<div class="flash-sub">${App.esc(it.roman)}</div>` : ''}</div>
            <div class="flash-face flash-back"><div class="flash-term" style="font-size:32px">${App.esc(it.fr)}</div><div class="flash-sub">${App.esc(it.term)} ${it.roman ? '· ' + App.esc(it.roman) : ''}</div></div>
          </div></div>
          <div class="row" style="justify-content:center;margin-top:18px"><button class="btn" id="ls-say">${App.icon('volume', 16)}Écouter</button><button class="btn primary" id="ls-next">Continuer</button></div></div>`;
        const fc = body.querySelector('#fc');
        fc.onclick = () => fc.classList.toggle('flipped');
        body.querySelector('#ls-say').onclick = () => say(it);
        if (prefs().autoplay) say(it);
        body.querySelector('#ls-next').onclick = () => { doneCount++; step(); };
        bindQuit(); return;
      }
      let prompt, termHtml, options = null, answer, isTyping = false;
      if (q.kind === 't2f') {
        prompt = 'Que signifie…'; termHtml = App.esc(it.term) + (it.roman ? `<div class="flash-sub">${App.esc(it.roman)}</div>` : '');
        options = App.shuffle([it].concat(distract(it, 'fr'))); answer = it;
      } else if (q.kind === 'f2t') {
        prompt = 'Comment dit-on…'; termHtml = App.esc(it.fr);
        options = App.shuffle([it].concat(distract(it, 'term'))); answer = it;
      } else if (q.kind === 'listen') {
        prompt = 'Écoutez et choisissez'; termHtml = `<button class="btn lg" id="ls-play">${App.icon('volume', 22)}Réécouter</button>`;
        options = App.shuffle([it].concat(distract(it, 'term'))); answer = it;
      } else {
        isTyping = true;
        prompt = 'Écrivez en ' + L.name.toLowerCase() + (romanHint ? ' — ' + romanHint : ''); termHtml = App.esc(it.fr);
      }
      body.innerHTML = header() + `<div class="lesson-box"><div class="ex-prompt">${prompt}</div><div class="ex-term">${termHtml}</div>
        ${isTyping ? `<input type="text" id="ls-in" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Votre réponse"><div class="row" style="margin-top:12px"><button class="btn ghost" id="ls-dunno">Je ne sais pas</button><span class="spacer"></span><button class="btn primary" id="ls-check">Vérifier</button></div>`
          : `<div class="ex-opts">${options.map((o, k) => `<button class="quiz-opt" data-k="${k}" style="margin:0">${q.kind === 't2f' ? App.esc(o.fr) : App.esc(o.term) + (o.roman && q.kind !== 'listen' ? ' <span class="muted small">' + App.esc(o.roman) + '</span>' : '')}</button>`).join('')}</div>`}
        <div id="ls-fb"></div></div>`;
      bindQuit();
      if (q.kind === 'listen') { say(it); body.querySelector('#ls-play').onclick = () => say(it); }
      const resolve = (ok, given) => {
        doneCount += ok ? 1 : 0; combo = ok ? combo + 1 : 0;
        if (!ok) { errors[it.id] = (errors[it.id] || 0) + 1; queue.push(q); } // l'exercice raté revient
        body.querySelector('.lesson-top .progress i').style.width = (doneCount / total * 100) + '%';
        const fb = body.querySelector('#ls-fb');
        fb.innerHTML = `<div class="feedback ${ok ? 'ok' : 'ko'}">${ok ? ['Excellent !', 'Bravo !', 'Parfait !', 'Bien joué !'][App.rand(0, 3)] : 'Bonne réponse :'}
          <div style="color:var(--text);font-weight:500;margin-top:4px"><b>${App.esc(it.term)}</b> ${it.roman ? '(' + App.esc(it.roman) + ')' : ''} — ${App.esc(it.fr)}</div></div>
          <div class="row" style="margin-top:12px"><button class="btn" id="ls-say2">${App.icon('volume', 16)}</button><span class="spacer"></span><button class="btn primary" id="ls-cont">Continuer</button></div>`;
        if (ok && prefs().autoplay && q.kind !== 'listen') say(it);
        fb.querySelector('#ls-say2').onclick = () => say(it);
        const cont = fb.querySelector('#ls-cont'); cont.focus();
        cont.onclick = step;
      };
      if (isTyping) {
        const inp = body.querySelector('#ls-in'); inp.focus();
        const check = () => {
          if (body.querySelector('.feedback')) return;
          const v = App.normalize(inp.value);
          if (!v) return;
          const ok = [App.normalize(it.term), App.normalize(it.roman)].concat(accepted(it.term)).filter(Boolean).some((a) => a === v || a.replace(/ /g, '') === v.replace(/ /g, ''));
          inp.disabled = true; resolve(ok);
        };
        body.querySelector('#ls-check').onclick = check;
        inp.onkeydown = (e) => { if (e.key === 'Enter') check(); };
        body.querySelector('#ls-dunno').onclick = () => { if (!body.querySelector('.feedback')) { inp.disabled = true; resolve(false); } };
      } else {
        body.querySelectorAll('.quiz-opt').forEach((b) => b.onclick = () => {
          if (body.querySelector('.feedback')) return;
          const o = options[+b.dataset.k]; const ok = o.id === answer.id;
          body.querySelectorAll('.quiz-opt').forEach((x) => { if (options[+x.dataset.k].id === answer.id) x.classList.add('right'); });
          if (!ok) b.classList.add('wrong');
          resolve(ok);
        });
      }
    };
    const bindQuit = () => { body.querySelector('#ls-quit').onclick = () => { if (confirm('Quitter la leçon ? La progression de cette leçon sera perdue.')) renderLang(elRef); }; };

    const finish = () => {
      const now = Date.now(); const ret = prefs().retention;
      items.forEach((it) => {
        const e = errors[it.id] || 0;
        const grade = e === 0 ? 3 : e === 1 ? 2 : 1;
        const existing = cards()[it.id];
        let c;
        if (existing && existing.state === 'review') {
          // Leçon refaite : on compte comme une révision réelle
          c = FSRS.review(existing, grade, now, ret);
        } else {
          c = FSRS.review(FSRS.newCard(it.id), grade, now, ret);
          // Courbe de l'oubli : la toute première consolidation est la plus fragile → révision dès demain
          c.state = 'review'; c.due = Math.min(c.due, now + DAY);
          if (grade === 1) c.due = now + 10 * 60000;
        }
        saveCard(c);
      });
      const errCount = Object.values(errors).reduce((s, x) => s + x, 0);
      const xp = (opts.practice ? 5 : 10) + Math.max(0, 5 - errCount);
      markActive(xp);
      if (opts.key) S.update('lessons', {}, (all) => { const p = all[L.id] = all[L.id] || {}; const k = opts.key; p[k] = { done: ((p[k] && p[k].done) || 0) + 1, last: App.dateKey() }; return all; });
      body.innerHTML = `<div class="card lesson-box" style="text-align:center;padding:34px">
        <div class="big-mark">${App.icon('check', 24)}</div><h2>${opts.practice ? 'Pratique terminée !' : 'Leçon terminée !'}</h2>
        <div class="stats" style="margin:20px 0"><div class="stat"><b>+${xp}</b><span>XP</span></div><div class="stat"><b>${Math.round(exCount / (exCount + errCount) * 100)} %</b><span>précision</span></div><div class="stat"><b>${items.length}</b><span>mots en mémoire</span></div></div>
        <p class="muted small">Ces mots sont maintenant dans votre mémoire espacée. <b>Première révision demain</b> : c'est là que la courbe de l'oubli chute le plus vite.</p>
        <div class="row" style="justify-content:center">${opts.practice ? '<button class="btn" id="ls-more">Encore</button>' : ''}<button class="btn primary" id="ls-path">Continuer le parcours</button></div></div>`;
      body.querySelector('#ls-path').onclick = () => { tab = 'path'; renderLang(elRef); };
      if (opts.practice) body.querySelector('#ls-more').onclick = () => practice(body, L);
    };
    step();
  }

  /* ---------- Révision en flashcards (FSRS) ---------- */
  function review(body, lang) {
    const idx = index();
    const queue = dueCards(lang).slice(0, 200);
    const ret = prefs().retention;
    let doneN = 0; const startN = queue.length; const results = { 1: 0, 2: 0, 3: 0, 4: 0 };
    if (!queue.length) {
      const next = Object.values(cards()).filter((c) => idx[c.id] && (!lang || idx[c.id].lang === lang)).sort((a, b) => a.due - b.due)[0];
      body.innerHTML = `<div class="card empty" style="padding:40px"><div class="big-mark">${App.icon('check', 24)}</div><h2>Tout est à jour</h2>
        <p>${next ? 'Prochaine révision : ' + new Date(next.due).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' }) : 'Commencez une leçon pour créer vos premières cartes.'}</p>
        ${lang ? '' : '<a class="btn" href="#/lang">Retour aux langues</a>'}</div>`;
      return;
    }
    const show = () => {
      if (!queue.length) {
        markActive(Math.max(1, doneN));
        body.innerHTML = `<div class="card lesson-box" style="text-align:center;padding:34px"><div class="big-mark">${App.icon('sparkles', 24)}</div><h2>Session terminée</h2>
          <div class="stats" style="margin:18px 0"><div class="stat"><b>${doneN}</b><span>révisions</span></div><div class="stat"><b>${Math.round((doneN - results[1]) / Math.max(1, doneN) * 100)} %</b><span>retenus</span></div><div class="stat"><b>+${Math.max(1, doneN)}</b><span>XP</span></div></div>
          <a class="btn primary" href="#/lang${lang ? '/' + lang : ''}">Terminer</a></div>`;
        return;
      }
      const c = queue[0]; const it = idx[c.id]; const L = LANGS()[it.lang];
      // Cartes solides : parfois en sens inverse (français → langue) pour renforcer le rappel actif
      const reverse = c.S > 5 && Math.random() < .35;
      const pv = FSRS.preview(c, Date.now(), ret);
      const r = FSRS.currentR(c);
      body.innerHTML = `<div class="lesson-top">${badge(L, 26)}<div class="progress"><i style="width:${Math.min(100, doneN / (doneN + queue.length) * 100)}%;background:${L.color}"></i></div><span class="small muted">${queue.length} restante(s)</span></div>
        <div class="flashcard" id="fc"><div class="flash-inner">
          <div class="flash-face">
            ${reverse ? `<div class="small muted" style="margin-bottom:8px">Comment dit-on…</div><div class="flash-term" style="font-size:34px">${App.esc(it.fr)}</div>`
              : `<div class="flash-term">${App.esc(it.term)}</div>`}
            <div class="small faint" style="margin-top:18px">Touchez pour voir la réponse</div></div>
          <div class="flash-face flash-back">
            <div class="flash-term" style="font-size:${reverse ? 44 : 32}px">${App.esc(reverse ? it.term : it.fr)}</div>
            <div class="flash-sub">${App.esc(reverse ? it.fr : it.term)}${it.roman ? ' · ' + App.esc(it.roman) : ''}</div>
            ${r != null ? `<div class="small faint" style="margin-top:14px">Probabilité de rappel avant révision : ${Math.round(r * 100)} %</div>` : ''}
          </div></div></div>
        <div class="row" style="justify-content:center;margin-top:12px"><button class="btn sm" id="rv-say">${App.icon('volume', 14)}Écouter</button><button class="btn primary" id="rv-show">Afficher la réponse</button></div>
        <div class="grade-bar hidden" id="rv-grades">
          <button class="g1" data-g="1">Oublié<small>${FSRS.humanInterval(pv[1])}</small></button>
          <button class="g2" data-g="2">Difficile<small>${FSRS.humanInterval(pv[2])}</small></button>
          <button class="g3" data-g="3">Bien<small>${FSRS.humanInterval(pv[3])}</small></button>
          <button class="g4" data-g="4">Facile<small>${FSRS.humanInterval(pv[4])}</small></button></div>
        <p class="small muted" style="text-align:center;margin-top:10px">Raccourcis : Espace = retourner · 1 2 3 4 = noter</p>`;
      const fc = body.querySelector('#fc');
      const flip = () => { fc.classList.add('flipped'); body.querySelector('#rv-grades').classList.remove('hidden'); body.querySelector('#rv-show').classList.add('hidden'); if (prefs().autoplay && reverse) say(it); };
      fc.onclick = flip; body.querySelector('#rv-show').onclick = flip;
      body.querySelector('#rv-say').onclick = () => say(it);
      if (prefs().autoplay && !reverse) say(it);
      const grade = (g) => {
        const upd = FSRS.review(c, g, Date.now(), ret);
        saveCard(upd); results[g]++; doneN++; queue.shift();
        if (upd.due - Date.now() < 20 * 60000) queue.push(upd); // revient dans cette session
        show();
      };
      body.querySelectorAll('[data-g]').forEach((b) => b.onclick = () => grade(+b.dataset.g));
      keyHandler = (e) => {
        if (e.target.tagName === 'INPUT') return;
        if (e.code === 'Space') { e.preventDefault(); flip(); }
        else if (fc.classList.contains('flipped') && ['1', '2', '3', '4'].includes(e.key)) grade(+e.key);
      };
    };
    document.removeEventListener('keydown', onKey);
    document.addEventListener('keydown', onKey);
    show();
  }
  let keyHandler = null;
  const onKey = (e) => { if (keyHandler && document.querySelector('#rv-grades')) keyHandler(e); };

  /* ---------- Courbe de l'oubli ---------- */
  function renderCurve(body, L) {
    const lc = langCards(L.id);
    const p = prefs();
    const now = Date.now();
    // 1) Illustration pédagogique : une carte révisée au bon moment
    const sim = simulate(p.retention);
    // 2) Mémoire actuelle de vos cartes si vous arrêtez de réviser
    const days = 60;
    const decay = Array.from({ length: days + 1 }, (_, d) => lc.length ? lc.reduce((s, c) => s + FSRS.retrievability(Math.max(0, (now - c.last) / DAY + d), c.S), 0) / lc.length : 0);
    // 3) Prévision de charge de révisions (14 jours)
    const forecast = Array.from({ length: 14 }, (_, d) => lc.filter((c) => { const t = (c.due - now) / DAY; return d === 0 ? t < 1 : t >= d && t < d + 1; }).length);
    // 4) Répartition des cartes par probabilité de rappel
    const buckets = [0, 0, 0, 0, 0];
    lc.forEach((c) => { const r = FSRS.currentR(c) || 0; buckets[r >= .95 ? 4 : r >= .9 ? 3 : r >= .8 ? 2 : r >= .6 ? 1 : 0]++; });
    const avgR = lc.length ? lc.reduce((s, c) => s + (FSRS.currentR(c) || 0), 0) / lc.length : 0;
    const avgS = lc.length ? lc.reduce((s, c) => s + c.S, 0) / lc.length : 0;

    body.innerHTML = `
      <div class="card stack">
        <h2>Comment fonctionne votre mémoire</h2>
        <p class="muted" style="margin:6px 0 0">En 1885, Hermann Ebbinghaus montre qu'un souvenir s'efface très vite après l'apprentissage, puis de plus en plus lentement :
        c'est la <b>courbe de l'oubli</b>. Chaque révision faite <i>juste avant</i> d'oublier rend le souvenir plus <b>stable</b> : la courbe suivante descend moins vite.
        L'algorithme <b>FSRS</b> (utilisé par Anki) modélise chaque carte par sa <b>stabilité S</b> (jours avant de tomber à 90 % de rappel) et sa <b>difficulté D</b>,
        avec la loi R(t) = (1 + 19/81 · t/S)<sup>−0,5</sup>, et planifie la révision quand R atteint votre <b>rétention cible</b>.</p>
        <div class="curve-wrap">${sawtooth(sim, p.retention)}</div>
        <div class="small muted">Simulation : un mot appris aujourd'hui puis révisé à chaque fois que la probabilité de rappel atteint ${Math.round(p.retention * 100)} %.
        Révisions aux jours ${sim.reviews.map((x) => Math.round(x)).join(', ')} — les intervalles s'allongent naturellement.</div>
      </div>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr));margin-top:16px">
        <div class="card"><div class="card-title">Vos ${lc.length} cartes</div><div class="stats">
          <div class="stat"><b>${lc.length ? Math.round(avgR * 100) + ' %' : '—'}</b><span>rappel moyen aujourd'hui</span></div>
          <div class="stat"><b>${lc.length ? FSRS.humanInterval(avgS * DAY) : '—'}</b><span>stabilité moyenne</span></div>
          <div class="stat"><b>${dueCards(L.id).length}</b><span>à réviser</span></div></div>
          <div style="margin-top:16px">${bars(buckets, ['< 60 %', '60–80', '80–90', '90–95', '≥ 95 %'], ['var(--bad)', '#fb923c', 'var(--warn)', '#a3e635', 'var(--ok)'])}</div>
          <div class="small muted">Répartition par probabilité de rappel actuelle</div></div>
        <div class="card"><div class="card-title">Si vous arrêtez de réviser…</div>
          <div class="curve-wrap">${lc.length ? curve(decay, days) : '<div class="small muted">Terminez une leçon pour voir votre propre courbe.</div>'}</div>
          <div class="small muted">Rappel moyen prévu de vos cartes sur ${days} jours sans aucune révision.</div></div>
        <div class="card"><div class="card-title">Révisions prévues (14 jours)</div>${bars(forecast, forecast.map((_, i) => i === 0 ? 'auj.' : '+' + i), forecast.map(() => L.color))}</div>
        <div class="card stack"><div class="card-title">Réglages de mémoire</div>
          <label class="field"><span>Rétention cible : <b id="rt-v">${Math.round(p.retention * 100)} %</b></span>
          <input type="range" id="rt" min="0.8" max="0.97" step="0.01" value="${p.retention}" style="width:100%"></label>
          <p class="small muted" style="margin:0">Plus haut = vous oubliez moins mais révisez plus souvent. 90 % est le meilleur compromis pour la plupart des gens.</p>
          <label class="row"><input type="checkbox" id="ap" ${p.autoplay ? 'checked' : ''}> Lecture audio automatique</label></div>
      </div>`;
    const rt = body.querySelector('#rt');
    rt.oninput = () => body.querySelector('#rt-v').textContent = Math.round(rt.value * 100) + ' %';
    rt.onchange = () => { S.set('prefs', Object.assign(prefs(), { retention: +rt.value })); renderCurve(body, L); };
    body.querySelector('#ap').onchange = (e) => S.set('prefs', Object.assign(prefs(), { autoplay: e.target.checked }));
  }

  function simulate(ret) {
    let c = FSRS.review(FSRS.newCard('sim'), 3, 0, ret);
    c.due = DAY; // 1re révision le lendemain (comme dans les leçons)
    const reviews = []; let t = c.due;
    while (t / DAY < 90 && reviews.length < 8) { reviews.push(t / DAY); c = FSRS.review(c, 3, t, ret); t = c.due; }
    // Reconstruit la courbe point par point
    const pts = []; let card = FSRS.review(FSRS.newCard('sim'), 3, 0, ret); let last = 0; let ri = 0;
    for (let d = 0; d <= 90; d += 0.25) {
      if (ri < reviews.length && d >= reviews[ri]) { pts.push([reviews[ri], FSRS.retrievability(reviews[ri] - last, card.S)]); card = FSRS.review(card, 3, reviews[ri] * DAY, ret); last = reviews[ri]; pts.push([reviews[ri], 1]); ri++; }
      pts.push([d, FSRS.retrievability(d - last, card.S)]);
    }
    const noReview = []; const c0 = FSRS.review(FSRS.newCard('x'), 3, 0, ret);
    for (let d = 0; d <= 90; d += 0.5) noReview.push([d, FSRS.retrievability(d, c0.S)]);
    return { pts, reviews, noReview };
  }
  function sawtooth(sim, ret) {
    const W = 700, H = 230, P = 34, maxD = 90;
    const x = (d) => P + d / maxD * (W - P - 10), y = (r) => 10 + (1 - r) * (H - P - 10) / 1;
    const path = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join(' ');
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Courbe de l'oubli avec et sans révisions">
      ${[1, .75, .5, .25, 0].map((r) => `<line x1="${P}" x2="${W - 10}" y1="${y(r)}" y2="${y(r)}" stroke="var(--line)"/><text x="${P - 6}" y="${y(r) + 4}" text-anchor="end" font-size="11" fill="var(--faint)">${r * 100}%</text>`).join('')}
      <line x1="${P}" x2="${W - 10}" y1="${y(ret)}" y2="${y(ret)}" stroke="var(--accent)" stroke-dasharray="4 4" opacity=".7"/>
      <text x="${W - 12}" y="${y(ret) - 5}" text-anchor="end" font-size="11" fill="var(--accent)">rétention cible</text>
      ${[0, 15, 30, 45, 60, 75, 90].map((d) => `<text x="${x(d)}" y="${H - 12}" text-anchor="middle" font-size="11" fill="var(--faint)">J${d}</text>`).join('')}
      <path d="${path(sim.noReview)}" fill="none" stroke="var(--bad)" stroke-width="2" stroke-dasharray="5 4" opacity=".8"/>
      <path d="${path(sim.pts)}" fill="none" stroke="var(--ok)" stroke-width="2.5" stroke-linejoin="round"/>
      ${sim.reviews.map((d) => `<circle cx="${x(d)}" cy="${y(1)}" r="4" fill="var(--ok)"/>`).join('')}
      <g font-size="12" font-weight="600"><rect x="${W - 250}" y="${H - 72}" width="12" height="3" fill="var(--bad)"/><text x="${W - 232}" y="${H - 67}" fill="var(--muted)">sans révision</text>
      <rect x="${W - 250}" y="${H - 54}" width="12" height="3" fill="var(--ok)"/><text x="${W - 232}" y="${H - 49}" fill="var(--muted)">avec répétition espacée</text></g>
    </svg>`;
  }
  function curve(vals, days) {
    const W = 600, H = 170, P = 30;
    const x = (d) => P + d / days * (W - P - 8), y = (r) => 8 + (1 - r) * (H - P - 8);
    return `<svg viewBox="0 0 ${W} ${H}">${[1, .5, 0].map((r) => `<line x1="${P}" x2="${W - 8}" y1="${y(r)}" y2="${y(r)}" stroke="var(--line)"/><text x="${P - 5}" y="${y(r) + 4}" text-anchor="end" font-size="11" fill="var(--faint)">${r * 100}%</text>`).join('')}
      <path d="M${vals.map((v, i) => x(i) + ' ' + y(v)).join(' L')}" fill="none" stroke="var(--accent)" stroke-width="2.5"/>
      ${[0, 15, 30, 45, 60].map((d) => `<text x="${x(d)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--faint)">+${d} j</text>`).join('')}
      <text x="${x(days)}" y="${y(vals[days]) - 6}" text-anchor="end" font-size="12" font-weight="700" fill="var(--text)">${Math.round(vals[days] * 100)} %</text></svg>`;
  }
  function bars(vals, labels, colors) {
    const max = Math.max(1, ...vals);
    return `<div style="display:flex;align-items:flex-end;gap:4px;height:120px">${vals.map((v, i) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end">
      <span class="small" style="font-weight:700">${v || ''}</span><div style="width:100%;height:${v / max * 80}%;min-height:${v ? 3 : 0}px;background:${colors[i]};border-radius:6px 6px 2px 2px"></div>
      <span class="faint" style="font-size:10.5px;white-space:nowrap">${labels[i]}</span></div>`).join('')}</div>`;
  }

  /* ---------- Liste des cartes ---------- */
  function renderCards(body, L) {
    const idx = index(); const cs = cards();
    const items = Object.values(idx).filter((x) => x.lang === L.id);
    const learned = items.filter((x) => cs[x.id]);
    body.innerHTML = `<div class="card"><div class="row" style="margin-bottom:8px"><b>${learned.length}</b>&nbsp;mots appris sur ${items.length}<span class="spacer"></span><input type="search" id="lc-q" placeholder="Rechercher…" style="max-width:240px"></div>
      <table class="list"><thead><tr><th>Mot</th><th>Sens</th><th>Rappel</th><th>Prochaine</th></tr></thead><tbody id="lc-rows"></tbody></table></div>`;
    const draw = (q) => {
      q = App.normalize(q || '');
      body.querySelector('#lc-rows').innerHTML = items.filter((x) => !q || App.normalize(x.term + ' ' + x.fr + ' ' + x.roman).includes(q)).map((x) => {
        const c = cs[x.id]; const r = FSRS.currentR(c);
        return `<tr><td><b>${App.esc(x.term)}</b> <span class="muted small">${App.esc(x.roman)}</span> <button class="icon-btn" data-say="${App.esc(x.id)}" style="width:28px;height:28px" aria-label="Écouter">${App.icon('volume', 14)}</button></td><td>${App.esc(x.fr)}</td>
          <td>${r == null ? '<span class="faint small">non appris</span>' : `<div class="progress" style="width:80px"><i style="width:${Math.round(r * 100)}%;background:${r > .85 ? 'var(--ok)' : r > .6 ? 'var(--warn)' : 'var(--bad)'}"></i></div>`}</td>
          <td class="small muted">${c ? (c.due <= Date.now() ? '<b style="color:var(--accent)">maintenant</b>' : FSRS.humanInterval(c.due - Date.now())) : '—'}</td></tr>`;
      }).join('');
      body.querySelectorAll('[data-say]').forEach((b) => b.onclick = () => say(idx[b.dataset.say]));
    };
    draw(); body.querySelector('#lc-q').oninput = (e) => draw(e.target.value);
  }

  App.registerModule({
    id: 'lang',
    title: 'Langues',
    short: 'Langues',
    icon: 'globe',
    color: '#3d7a5a',
    order: 30,
    widgetSize: 'md',
    render,
    destroy() { document.removeEventListener('keydown', onKey); keyHandler = null; },
    widget(el) {
      const L = Object.values(LANGS());
      const total = dueCards().length;
      el.innerHTML = `<div class="row" style="margin-bottom:12px"><span class="chip">${App.icon('flame', 14)} ${streak()} jours</span><span class="chip">${S.get('xp', 0)} XP</span><span class="spacer"></span>${total ? `<a class="btn primary sm" href="#/lang/review">Réviser (${total})</a>` : '<span class="small muted">Rien à réviser ✓</span>'}</div>
        ${L.map((l) => { const d = dueCards(l.id).length; const n = langCards(l.id).length; const tot = l.units.reduce((s, u) => s + u.lessons.length, 0); const done = Object.keys(progress(l.id)).length;
          return `<a href="#/lang/${l.id}" class="row" style="text-decoration:none;padding:7px 0">${badge(l, 32)}<div style="flex:1"><div class="row"><b>${l.name}</b><span class="spacer"></span><span class="small muted">${n} mots${d ? ' · <b style="color:' + l.color + '">' + d + ' à revoir</b>' : ''}</span></div>
          <div class="progress" style="height:6px;margin-top:4px"><i style="width:${done / tot * 100}%;background:${l.color}"></i></div></div></a>`; }).join('')}`;
    },
    widgetData() {
      return { due: dueCards().length, streak: streak(), perLang: Object.values(LANGS()).map((l) => ({ name: l.name, flag: l.flag, due: dueCards(l.id).length })) };
    },
  });
})();
