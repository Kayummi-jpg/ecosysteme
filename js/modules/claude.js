/* =====================================================================
   MODULE « CLAUDE » — maîtriser Claude & Claude Code
   - Parcours : chapitres → leçons (lecture, points clés, quiz)
   - Mémo : aide-mémoire cherchable (raccourcis, commandes, fichiers…)
   - Atelier : réécrire des prompts faibles, comparer à une version forte
   - Quiz : questions mélangées sur les leçons lues, répétées selon FSRS
   - Les notions de chaque leçon peuvent être envoyées dans le module Flashcards
   Contenu : app/data/claude-course.js
   ===================================================================== */
(function () {
  'use strict';
  const S = App.store('claude');
  const esc = App.esc;
  const C = () => window.ECO_CLAUDE || { chapters: [], cheats: [], workshop: [] };
  const done = () => S.get('done', {});              // { 'chap/lecon': date }
  const qcards = () => S.get('qcards', {});          // cartes FSRS des questions de quiz
  const lessonKey = (ch, l) => ch.id + '/' + l.id;
  const allLessons = () => C().chapters.flatMap((ch) => ch.lessons.map((l) => ({ ch, l, key: lessonKey(ch, l) })));
  const nextLesson = () => { const d = done(); return allLessons().find((x) => !d[x.key]); };
  const DECK = 'Claude & Claude Code';

  function render(el, params) {
    keyHandler = null;
    const tab = params[0] || 'path';
    if (tab === 'lesson') return lessonView(el, params[1], params[2]);
    const all = allLessons(), d = done(); const n = all.filter((x) => d[x.key]).length;
    const dueQ = dueQuestions().length;
    el.innerHTML = `<div class="page-head"><div><h1>Claude & Claude Code</h1><div class="sub">Prompting, Claude Code, skills, sous-agents, hooks, MCP, plugins — ${n}/${all.length} leçons</div></div><span class="spacer"></span>
      ${nextLesson() ? `<a class="btn primary" href="#/claude/lesson/${nextLesson().ch.id}/${nextLesson().l.id}">${n ? 'Continuer' : 'Commencer'}</a>` : ''}</div>
      <div class="tabs">${[['path', 'Parcours'], ['quiz', 'Quiz' + (dueQ ? ' (' + dueQ + ')' : '')], ['defis', 'Défis pratiques'], ['memo', 'Mémo'], ['atelier', 'Atelier de prompts']].map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div><div id="cl-body"></div>`;
    el.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => App.go('claude/' + b.dataset.t));
    const body = el.querySelector('#cl-body');
    ({ path: pathView, quiz: quizView, defis: challengeView, memo: memoView, atelier: workshopView }[tab] || pathView)(body);
  }

  /* ---------------- Parcours ---------------- */
  function pathView(body) {
    const d = done();
    body.innerHTML = `<div class="cl-chapters">${C().chapters.map((ch, i) => {
      const n = ch.lessons.filter((l) => d[lessonKey(ch, l)]).length;
      return `<section class="cl-chap"><div class="cl-chap-head"><span class="cl-num">${String(i + 1).padStart(2, '0')}</span>
        <div style="flex:1"><h2>${esc(ch.title)}</h2><div class="small muted">${n}/${ch.lessons.length} leçons</div></div>
        <div class="progress" style="width:90px"><i style="width:${n / ch.lessons.length * 100}%"></i></div></div>
        <ol class="cl-lessons">${ch.lessons.map((l) => `<li><a href="#/claude/lesson/${ch.id}/${l.id}" class="${d[lessonKey(ch, l)] ? 'done' : ''}">
          <span class="cl-check">${d[lessonKey(ch, l)] ? App.icon('check', 14) : ''}</span><span class="cl-title">${esc(l.title)}</span><span class="small faint">${l.min} min</span></a></li>`).join('')}</ol></section>`;
    }).join('')}</div>
    <p class="small faint" style="margin-top:22px">Contenu vérifié sur la documentation officielle d'Anthropic (décembre 2026). Claude Code évolue vite : <code>/help</code> et code.claude.com/docs font foi.</p>`;
  }

  /* ---------------- Leçon ---------------- */
  function lessonView(el, chId, lId) {
    const list = allLessons(); const idx = list.findIndex((x) => x.ch.id === chId && x.l.id === lId);
    if (idx < 0) return App.go('claude');
    const { ch, l, key } = list[idx]; const prev = list[idx - 1], next = list[idx + 1];
    const chNum = C().chapters.indexOf(ch) + 1;
    el.innerHTML = `<article class="cl-lesson">
      <a class="btn ghost sm" href="#/claude">${App.icon('left', 14)}Parcours</a>
      <div class="cl-kicker">Chapitre ${chNum} · ${esc(ch.title)} · ${l.min} min</div>
      <h1>${esc(l.title)}</h1>
      <div class="cl-text">${l.body}</div>
      ${App.sourcesHtml('claude:' + key)}
      ${App.reportBtn('Cours Claude', 'claude:' + key, l.title)}
      <aside class="cl-points"><div class="card-title">À retenir</div><ul>${l.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></aside>
      <section class="cl-quiz"><div class="card-title">Vérifiez</div><div id="cl-q"></div></section>
      <div class="row wrap cl-foot">
        ${l.cards && l.cards.length ? `<button class="btn sm" id="cl-cards">${App.icon('cards', 14)}Ajouter ${l.cards.length} notion(s) à mes flashcards</button>` : ''}
        <span class="spacer"></span>
        ${prev ? `<a class="btn sm ghost" href="#/claude/lesson/${prev.ch.id}/${prev.l.id}">${App.icon('left', 14)}Précédente</a>` : ''}
        <button class="btn primary" id="cl-done">${next ? 'Leçon suivante' : 'Terminer le parcours'}</button></div></article>`;
    // Quiz de la leçon
    const qBox = el.querySelector('#cl-q'); let answered = 0;
    qBox.innerHTML = l.quiz.map((q, qi) => `<div class="cl-qitem" data-qi="${qi}"><p class="cl-qtext">${esc(q.q)}</p>
      ${App.shuffle(q.o.map((o, oi) => oi)).map((oi) => `<button class="quiz-opt" data-oi="${oi}">${esc(q.o[oi])}</button>`).join('')}<div class="cl-why hidden"></div></div>`).join('');
    qBox.querySelectorAll('.cl-qitem').forEach((item) => {
      const q = l.quiz[+item.dataset.qi];
      item.querySelectorAll('[data-oi]').forEach((b) => b.onclick = () => {
        if (item.dataset.answered) return; item.dataset.answered = 1; answered++;
        const ok = +b.dataset.oi === q.a;
        item.querySelectorAll('[data-oi]').forEach((x) => { if (+x.dataset.oi === q.a) x.classList.add('right'); });
        if (!ok) b.classList.add('wrong');
        const why = item.querySelector('.cl-why'); why.classList.remove('hidden'); why.innerHTML = `<b class="${ok ? 'ok' : 'ko'}">${ok ? 'Exact.' : 'Pas tout à fait.'}</b> ${esc(q.why)}<div>${App.reportBtn('Cours Claude', 'claude', q.q + ' → ' + q.o[q.a] + ' · ' + q.why)}</div>`;
        gradeQuestion(key + '#' + item.dataset.qi, ok ? 3 : 1);
      });
    });
    const cb = el.querySelector('#cl-cards');
    if (cb) cb.onclick = () => {
      if (!App.flash) return App.toast('Module Flashcards indisponible');
      const decks = App.flash.decks(); let deck = decks.find((d) => d.id === 'claude') || decks.find((d) => d.name === DECK); // l'id d'abord : un paquet renommé n'est pas recréé en double if (!deck) deck = App.flash.newDeck(DECK, { id: 'claude', color: '#b4532a', created: 0 });
      const existing = new Set(Object.values(App.flash.cards()).filter((c) => c.deck === deck.id).map((c) => c.front));
      const fresh = l.cards.filter(([f]) => !existing.has(f));
      fresh.forEach(([f, b]) => App.flash.createBasic(deck.id, { front: f, back: b, tags: 'claude ' + ch.id }));
      App.toast(fresh.length ? fresh.length + ' carte(s) ajoutée(s) au paquet « ' + DECK + ' »' : 'Déjà dans vos flashcards');
      cb.disabled = true;
    };
    el.querySelector('#cl-done').onclick = () => {
      if (answered < l.quiz.length && !confirm('Vous n\'avez pas répondu à toutes les questions. Marquer la leçon comme lue quand même ?')) return;
      S.update('done', {}, (x) => { x[key] = App.dateKey(); return x; });
      if (next) App.go('claude/lesson/' + next.ch.id + '/' + next.l.id); else { App.toast('Parcours terminé, bravo !'); App.go('claude'); }
    };
  }

  /* ---------------- Quiz (répétition espacée des questions) ---------------- */
  function gradeQuestion(id, g) {
    S.update('qcards', {}, (all) => { all[id] = FSRS.review(all[id] || FSRS.newCard(id), g, Date.now(), 0.9); return all; });
  }
  function questionPool(onlyDone) {
    const d = done(); const out = [];
    allLessons().forEach(({ ch, l, key }) => { if (onlyDone && !d[key]) return; l.quiz.forEach((q, qi) => out.push({ id: key + '#' + qi, q, ch, l })); });
    return out;
  }
  function dueQuestions() { const qc = qcards(), now = Date.now(); return questionPool(true).filter((x) => qc[x.id] && qc[x.id].due <= now); }

  function quizView(body) {
    const due = dueQuestions(); const pool = questionPool(true); const qc = qcards();
    const seen = pool.filter((x) => qc[x.id]); const known = seen.filter((x) => { const r = FSRS.currentR(qc[x.id]); return r != null && r > 0.85; }).length;
    const hist = S.get('quizLog', []);
    body.innerHTML = `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr))">
      <div class="card"><div class="card-title">Révision espacée</div>
        <p class="muted" style="margin-top:0">Les questions des leçons lues reviennent juste avant que vous ne les oubliiez.</p>
        <div class="stats" style="margin:14px 0"><div class="stat"><b>${due.length}</b><span>à revoir maintenant</span></div><div class="stat"><b>${known}/${pool.length}</b><span>bien mémorisées</span></div></div>
        <button class="btn primary" id="qz-due" ${due.length ? '' : 'disabled'}>Réviser les questions dues</button></div>
      <div class="card"><div class="card-title">Quiz libre</div>
        <p class="muted" style="margin-top:0">10 questions tirées au hasard ${pool.length < 10 ? 'dans tout le cours (lisez des leçons pour un quiz ciblé)' : 'parmi les leçons lues'}.</p>
        <div class="row wrap" style="margin:14px 0"><select id="qz-ch" style="width:auto"><option value="">Tous les chapitres</option>${C().chapters.map((c) => `<option value="${c.id}">${esc(c.title)}</option>`).join('')}</select></div>
        <button class="btn" id="qz-free">Lancer 10 questions</button></div></div>
      ${hist.length ? `<div class="card" style="margin-top:18px"><div class="card-title">Derniers quiz</div><table class="list">${hist.slice(-8).reverse().map((h) => `<tr><td>${App.frDate(new Date(h.t), { day: 'numeric', month: 'short' })}</td><td>${esc(h.label)}</td><td style="text-align:right"><b>${h.score}/${h.n}</b></td></tr>`).join('')}</table></div>` : ''}`;
    body.querySelector('#qz-due').onclick = () => runQuiz(body, App.shuffle(due).slice(0, 20), 'Révision');
    body.querySelector('#qz-free').onclick = () => {
      const ch = body.querySelector('#qz-ch').value;
      let src = (pool.length >= 10 ? pool : questionPool(false)); if (ch) src = questionPool(false).filter((x) => x.ch.id === ch);
      runQuiz(body, App.shuffle(src).slice(0, 10), ch ? C().chapters.find((c) => c.id === ch).title : 'Quiz libre');
    };
  }
  function runQuiz(body, qs, label) {
    if (!qs.length) return App.toast('Aucune question disponible');
    let i = 0, score = 0;
    const show = () => {
      if (i >= qs.length) {
        S.update('quizLog', [], (h) => { h.push({ t: Date.now(), label, score, n: qs.length }); return h.slice(-50); });
        body.innerHTML = `<div class="card cl-result"><div class="big-mark">${App.icon('check', 24)}</div><h2>${score}/${qs.length}</h2>
          <p class="muted">${score === qs.length ? 'Sans faute.' : 'Les questions ratées reviendront plus tôt.'}</p><button class="btn primary" id="qz-back">Terminé</button></div>`;
        body.querySelector('#qz-back').onclick = () => App.route(); return;
      }
      const { q, ch, l, id } = qs[i]; const order = App.shuffle(q.o.map((o, oi) => oi));
      body.innerHTML = `<div class="cl-quizrun"><div class="row" style="margin-bottom:14px"><span class="small muted">${esc(ch.title)} · ${esc(l.title)}</span><span class="spacer"></span><span class="small muted">${i + 1}/${qs.length}</span></div>
        <div class="progress" style="margin-bottom:22px"><i style="width:${i / qs.length * 100}%"></i></div>
        <p class="cl-qtext big">${esc(q.q)}</p>${order.map((oi) => `<button class="quiz-opt" data-oi="${oi}">${esc(q.o[oi])}</button>`).join('')}
        <div class="cl-why hidden"></div><div class="row hidden" id="qz-next" style="margin-top:16px"><a class="btn sm ghost" href="#/claude/lesson/${ch.id}/${l.id}">Relire la leçon</a><span class="spacer"></span><button class="btn primary">Suivante</button></div></div>`;
      body.querySelectorAll('[data-oi]').forEach((b) => b.onclick = () => {
        if (body.querySelector('.quiz-opt.right')) return;
        const ok = +b.dataset.oi === q.a; if (ok) score++;
        body.querySelectorAll('[data-oi]').forEach((x) => { if (+x.dataset.oi === q.a) x.classList.add('right'); });
        if (!ok) b.classList.add('wrong');
        const w = body.querySelector('.cl-why'); w.classList.remove('hidden'); w.innerHTML = `<b class="${ok ? 'ok' : 'ko'}">${ok ? 'Exact.' : 'Pas tout à fait.'}</b> ${esc(q.why)}<div>${App.reportBtn('Cours Claude', 'claude', q.q + ' → ' + q.o[q.a] + ' · ' + q.why)}</div>`;
        gradeQuestion(id, ok ? 3 : 1);
        const nx = body.querySelector('#qz-next'); nx.classList.remove('hidden'); nx.querySelector('button').onclick = () => { i++; show(); };
      });
      keyHandler = (e) => {
        const nx = body.querySelector('#qz-next');
        if (nx && !nx.classList.contains('hidden') && (e.key === 'Enter' || e.code === 'Space')) { e.preventDefault(); nx.querySelector('button').click(); }
        else if (['1', '2', '3', '4'].includes(e.key)) { const b = body.querySelectorAll('[data-oi]')[+e.key - 1]; if (b) b.click(); }
      };
    };
    show();
  }

  /* ---------------- Défis pratiques ---------------- */
  function challengeView(body) {
    const list = C().challenges || []; const st = S.get('challenges', {});
    const n = list.filter((c) => st[c.id]).length;
    let lvl = null, html = '';
    list.forEach((c) => {
      if (c.level !== lvl) { if (lvl) html += '</div>'; lvl = c.level; html += `<div class="card cl-dfz"><div class="card-title">${esc(lvl)}</div>`; }
      html += `<details class="cl-df ${st[c.id] ? 'done' : ''}"><summary><input type="checkbox" data-d="${c.id}" aria-label="Fait : ${esc(c.title)}" ${st[c.id] ? 'checked' : ''}><b>${esc(c.title)}</b><span class="small faint">${c.min} min</span></summary>
        <div class="cl-df-body"><p>${esc(c.goal)}</p><ol>${c.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><p class="small muted"><b>Réussi si :</b> ${esc(c.check)}</p></div></details>`;
    });
    body.innerHTML = `<p class="muted" style="margin-top:0;max-width:680px">Les leçons ne suffisent pas : ces missions se font <b>dans Claude Code, sur votre ordinateur</b>. Chacune prend quelques minutes et construit un réflexe. Cochez-les au fur et à mesure.</p>
      <div class="progress" style="margin:0 0 16px"><i style="width:${list.length ? n / list.length * 100 : 0}%"></i></div><div class="small muted" style="margin:-10px 0 14px">${n}/${list.length} défis réussis</div>${html}${lvl ? '</div>' : ''}`;
    body.querySelectorAll('[data-d]').forEach((c) => {
      c.onclick = (e) => e.stopPropagation();
      c.onchange = () => { S.update('challenges', {}, (o) => Object.assign({}, o, { [c.dataset.d]: c.checked ? App.dateKey() : 0 })); challengeView(body); };
    });
  }

  /* ---------------- Mémo ---------------- */
  function memoView(body) {
    body.innerHTML = `<input type="search" id="mm-q" placeholder="Chercher une commande, un raccourci, un fichier…" style="max-width:460px;margin-bottom:20px"><div id="mm-list" class="cl-memo"></div>`;
    const draw = (q) => {
      q = App.normalize(q || '');
      body.querySelector('#mm-list').innerHTML = C().cheats.map((c) => {
        const items = c.items.filter(([k, v]) => !q || App.normalize(k + ' ' + v).includes(q));
        return items.length ? `<section class="card"><div class="card-title">${esc(c.cat)}</div><table class="cl-cheat">${items.map(([k, v]) => `<tr><td><code>${esc(k)}</code></td><td>${esc(v)}</td></tr>`).join('')}</table></section>` : '';
      }).join('') || '<div class="empty">Rien trouvé</div>';
    };
    body.querySelector('#mm-q').oninput = (e) => draw(e.target.value); draw();
  }

  /* ---------------- Atelier ---------------- */
  function workshopView(body) {
    const W = C().workshop; const tries = S.get('workshop', {});
    body.innerHTML = `<p class="muted" style="margin-top:0;max-width:680px">Chaque exercice part d'un prompt faible. Réécrivez-le, puis comparez avec une version forte et cochez ce que votre version contient déjà. C'est en réécrivant qu'on apprend à prompter.</p>
      <div class="cl-ws-list">${W.map((w, i) => `<button class="cl-ws-item" data-w="${i}"><span class="cl-num">${String(i + 1).padStart(2, '0')}</span><span style="flex:1;text-align:left"><b>${esc(w.title)}</b><span class="small muted" style="display:block">« ${esc(w.bad)} »</span></span>${tries[w.id] ? `<span class="chip">${tries[w.id].score}/${w.check.length}</span>` : ''}</button>`).join('')}</div>`;
    body.querySelectorAll('[data-w]').forEach((b) => b.onclick = () => exercise(body, W[+b.dataset.w]));
  }
  function exercise(body, w) {
    const prev = S.get('workshop', {})[w.id];
    body.innerHTML = `<div class="cl-ex"><button class="btn ghost sm" id="ws-back">${App.icon('left', 14)}Exercices</button>
      <h2 style="margin:12px 0 4px">${esc(w.title)}</h2>
      <div class="cl-bad"><span class="card-title" style="margin:0 0 4px">Prompt faible</span>« ${esc(w.bad)} »</div>
      <p><b>Situation :</b> ${esc(w.goal)}</p>
      <label class="field"><span>Votre version</span><textarea id="ws-txt" rows="8" placeholder="Réécrivez le prompt ici…">${esc(prev ? prev.text : '')}</textarea></label>
      <div class="row" style="margin-top:12px"><span class="small muted" id="ws-len"></span><span class="spacer"></span><button class="btn primary" id="ws-cmp">Comparer</button></div>
      <div id="ws-res"></div></div>`;
    const txt = body.querySelector('#ws-txt');
    const len = () => { body.querySelector('#ws-len').textContent = txt.value.trim().split(/\s+/).filter(Boolean).length + ' mots'; };
    txt.oninput = len; len();
    body.querySelector('#ws-back').onclick = () => workshopView(body);
    body.querySelector('#ws-cmp').onclick = () => {
      if (txt.value.trim().length < 15) return App.toast('Écrivez d\'abord votre version');
      const r = body.querySelector('#ws-res');
      r.innerHTML = `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr));margin-top:18px">
        <div class="card"><div class="card-title">Une version forte</div><pre class="cl-good">${esc(w.good)}</pre></div>
        <div class="card"><div class="card-title">Votre version contient…</div>${w.check.map((c, i) => `<label class="row cl-chk"><input type="checkbox" data-c="${i}" ${prev && prev.checks && prev.checks[i] ? 'checked' : ''}>${esc(c)}</label>`).join('')}
          <div class="row" style="margin-top:14px"><span class="small muted" id="ws-score"></span><span class="spacer"></span><button class="btn sm primary" id="ws-save">Enregistrer</button></div></div></div>`;
      const score = () => [...r.querySelectorAll('[data-c]')].filter((c) => c.checked).length;
      const upd = () => { r.querySelector('#ws-score').textContent = score() + '/' + w.check.length + ' critères'; };
      r.querySelectorAll('[data-c]').forEach((c) => c.onchange = upd); upd();
      r.querySelector('#ws-save').onclick = () => {
        S.update('workshop', {}, (all) => { all[w.id] = { text: txt.value, checks: [...r.querySelectorAll('[data-c]')].map((c) => c.checked), score: score(), t: Date.now() }; return all; });
        App.toast('Enregistré'); workshopView(body);
      };
      r.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  }

  let keyHandler = null;
  const onKey = (e) => { if (keyHandler && !/INPUT|TEXTAREA/.test(e.target.tagName) && !document.querySelector('.modal-wrap')) keyHandler(e); };

  App.registerModule({
    id: 'claude',
    title: 'Claude',
    short: 'Claude',
    icon: 'text',
    color: '#b4532a',
    order: 38,
    widgetSize: 'sm',
    render,
    init() { document.addEventListener('keydown', onKey); },
    destroy() { keyHandler = null; },
    widget(el) {
      const all = allLessons(), d = done(); const n = all.filter((x) => d[x.key]).length; const nx = nextLesson(); const due = dueQuestions().length;
      el.innerHTML = `<div class="row" style="margin-bottom:10px"><span class="stat"><b>${n}/${all.length}</b><span>leçons lues</span></span><span class="spacer"></span>${due ? `<a class="btn sm" href="#/claude/quiz">${due} question(s)</a>` : ''}</div>
        <div class="progress" style="margin-bottom:12px"><i style="width:${n / Math.max(1, all.length) * 100}%"></i></div>
        ${nx ? `<a class="row" href="#/claude/lesson/${nx.ch.id}/${nx.l.id}" style="text-decoration:none"><span class="small muted">Suite :</span><b style="flex:1;font-size:14px">${esc(nx.l.title)}</b>${App.icon('right', 16)}</a>` : '<span class="small muted">Parcours terminé.</span>'}`;
    },
    widgetData() { const all = allLessons(), d = done(), qc = qcards(); return { done: all.filter((x) => d[x.key]).length, total: all.length, due: dueQuestions().length, dues: questionPool(true).map((x) => qc[x.id]).filter(Boolean).map((c) => c.due) }; },
  });
})();
