/* Module : Mot anglais du jour
   - Un mot rare par jour, déterminé par la date (même mot partout, widget compris)
   - Historique de l'apprentissage
   - Quiz (QCM anglais→français, français→anglais, phrase à trous),
     planifié par FSRS : les mots que vous risquez d'oublier reviennent en priorité. */
(function () {
  const S = App.store('word');
  const WORDS = window.ECO_WORDS || [];
  /* Le mot du jour n°0 est celui du jour 1036 (cf. App.dayNumber). Les mots sont parcourus
     dans l'ordre du fichier : ajouter des mots À LA FIN ne change jamais les mots passés.
     ⚠ Les widgets Scriptable utilisent la même constante. */
  const WORD_OFFSET = 1036;
  const indexFor = (dayNum) => (((dayNum - WORD_OFFSET) % WORDS.length) + WORDS.length) % WORDS.length;
  const seenLog = () => S.get('seen', {});
  /* Index mot → fiche (première occurrence), refait quand la suite de la liste arrive */
  let byWord = new Map(), indexed = 0;
  const findWord = (w) => {
    for (; indexed < WORDS.length; indexed++) if (!byWord.has(WORDS[indexed].w)) byWord.set(WORDS[indexed].w, WORDS[indexed]);
    return byWord.get(w);
  };
  /** Mot d'un jour : si déjà affiché ce jour-là, on garde celui enregistré (historique figé). */
  const wordFor = (dayNum, seen) => {
    const w = (seen || seenLog())[dayNum];
    return (w && findWord(w)) || WORDS[indexFor(dayNum)];
  };
  const today = () => App.dayNumber();
  function recordToday() {
    const t = today();
    if (!App.dataReady && t - WORD_OFFSET >= WORDS.length) return; // la suite de la liste n'est pas encore chargée
    if (!seenLog()[t]) S.update('seen', {}, (s) => { s[t] = WORDS[indexFor(t)].w; return s; });
  }

  function ensureStart() {
    let start = S.get('startDay', null);
    if (start === null) start = S.set('startDay', today());
    return start;
  }
  /** Mots déjà « débloqués » (du premier jour d'utilisation à aujourd'hui), plus récent d'abord. */
  function history() {
    const start = ensureStart(), t = today();
    const seen = new Set(); const out = []; const logged = seenLog();
    for (let d = t; d >= start && out.length < WORDS.length; d--) {
      const w = wordFor(d, logged); if (seen.has(w.w)) continue; seen.add(w.w);
      out.push({ day: d, word: w });
    }
    return out;
  }
  const cards = () => S.get('cards', {});
  const dayToDate = (d) => { const x = new Date(2024, 0, 1); x.setDate(x.getDate() + d); return x; };

  /** Prononciation, synonymes, étymologie : dans le mot lui-même ou dans data/words-info.js */
  const extra = (w) => {
    const i = (window.ECO_WORDS_INFO || {})[w.w] || [];
    return { ipa: w.ipa || i[0] || '', syn: w.syn || i[1] || '', ety: w.ety || i[2] || '' };
  };
  const dictUrl = (w) => 'https://en.wiktionary.org/wiki/' + encodeURIComponent(w.w.replace(/ /g, '_'));
  function wordHtml(w, big, full) {
    const x = extra(w); const mine = (S.get('sentences', {})[w.w] || []);
    return `<div class="${big ? 'word-big' : ''}" style="${big ? '' : 'font-family:var(--font-display);font-size:32px;font-weight:600'}"><b>${App.esc(w.w)}</b></div>
      <div class="word-meta"><i>${App.esc(w.t)}</i>${x.ipa ? ` <span class="word-ipa">${App.esc(x.ipa)}</span>` : ''}</div>
      <div class="word-fr">${App.esc(w.fr)}</div>
      <div class="word-ex">${App.esc(w.ex)}<span class="fr">${App.esc(w.exfr)}</span></div>
      ${full !== false && (x.syn || x.ety) ? `<div class="word-more">
        ${x.syn ? `<div><span class="word-lbl">Synonymes</span>${App.esc(x.syn)}</div>` : ''}
        ${x.ety ? `<div><span class="word-lbl">Origine</span>${App.esc(x.ety)}</div>` : ''}</div>` : ''}
      ${full !== false && mine.length ? `<div class="word-more"><span class="word-lbl">Vos phrases</span>${mine.map((s) => `<div class="word-mine">${App.esc(s)}</div>`).join('')}</div>` : ''}`;
  }
  /** Effet de génération : écrire sa propre phrase avec le mot ancre bien mieux le sens. */
  function sentenceBox(w, onSave) {
    return `<div class="word-gen"><label class="field" style="margin:0"><span>Écrivez votre propre phrase avec <b>${App.esc(w.w)}</b> — l'effort de production ancre le mot.</span>
      <textarea id="w-sent" rows="2" lang="en" placeholder="My ${App.esc(w.w)}…"></textarea></label>
      <div class="row" style="margin-top:8px"><span class="small muted" id="w-sent-fb"></span><span class="spacer"></span><button class="btn sm primary" id="w-sent-save">Enregistrer</button></div></div>`;
  }
  function bindSentence(root, w, after) {
    const b = root.querySelector('#w-sent-save'); if (!b) return;
    b.onclick = () => {
      const v = root.querySelector('#w-sent').value.trim(); const fb = root.querySelector('#w-sent-fb');
      if (!v) return;
      const stem = w.w.toLowerCase().slice(0, Math.max(4, w.w.length - 3));
      if (!v.toLowerCase().includes(stem)) { fb.textContent = 'La phrase doit contenir le mot.'; return; }
      S.update('sentences', {}, (x) => { x[w.w] = (x[w.w] || []).concat(v).slice(-5); return x; });
      // Produire le mot compte comme une révision réussie
      S.update('cards', {}, (cs) => { const c = cs[w.w]; if (!c || c.due <= Date.now()) cs[w.w] = FSRS.review(c || FSRS.newCard(w.w), 3); return cs; });
      App.toast('Phrase enregistrée'); if (after) after();
    };
  }

  let tab = 'today', offset = 0;

  function render(el, params) {
    if (params[0]) tab = params[0];
    const hist = history();
    const cs = cards(), now = Date.now();
    const due = hist.filter((h) => { const c = cs[h.word.w]; return !c || c.due <= now; }).length;
    el.innerHTML = `
      <div class="page-head"><div><h1>Mot du jour</h1><div class="sub">Un mot anglais rare chaque jour · ${hist.length} mot(s) appris · ${WORDS.length} mots au total (≈ ${Math.floor(WORDS.length / 365)} ans sans répétition)</div></div></div>
      <div class="tabs">${[['today', 'Aujourd\'hui'], ['history', 'Historique'], ['quiz', 'Quiz' + (due ? ' (' + due + ')' : '')]].map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div id="w-body"></div>`;
    el.querySelector('.tabs').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.t; offset = 0; render(el, []); };
    const body = el.querySelector('#w-body');
    if (tab === 'today') renderToday(body, el);
    else if (tab === 'history') renderHistory(body, hist);
    else renderQuiz(body, hist, el);
  }

  function renderToday(body, el) {
    const start = ensureStart();
    const d = today() + offset;
    const w = wordFor(d);
    const date = dayToDate(d);
    body.innerHTML = `
      <div class="card word-hero">
        <div class="row small muted" style="margin-bottom:14px"><span style="text-transform:capitalize">${date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</span><span class="spacer"></span>
          <button class="icon-btn" id="w-prev" ${d <= start ? 'disabled' : ''} aria-label="Mot précédent">${App.icon('left')}</button>
          <button class="icon-btn" id="w-next" ${offset >= 0 ? 'disabled' : ''} aria-label="Mot suivant">${App.icon('right')}</button></div>
        ${wordHtml(w, true)}
        <div class="row wrap" style="margin-top:22px">
          <button class="btn" id="w-say">${App.icon('volume', 16)}Écouter</button>
          <button class="btn" id="w-say-ex">${App.icon('volume', 16)}Écouter l'exemple</button>
          <a class="btn ghost" href="${dictUrl(w)}" target="_blank" rel="noopener">${App.icon('search', 16)}Dictionnaire</a>
          ${App.reportBtn('Mot du jour', 'word:' + w.w, w.w + ' = ' + w.fr + ' · ' + w.ex + ' / ' + w.exfr)}
          <span class="spacer"></span>
          <button class="btn primary" id="w-quiz">Faire le quiz</button>
        </div>
        ${sentenceBox(w)}
      </div>`;
    bindSentence(body, w, () => renderToday(body, el));
    body.querySelector('#w-say').onclick = () => App.speak(w.w, 'en-GB');
    body.querySelector('#w-say-ex').onclick = () => App.speak(w.ex, 'en-GB');
    body.querySelector('#w-prev').onclick = () => { offset--; renderToday(body, el); };
    body.querySelector('#w-next').onclick = () => { offset++; renderToday(body, el); };
    body.querySelector('#w-quiz').onclick = () => { tab = 'quiz'; render(el, []); };
  }

  function renderHistory(body, hist) {
    const cs = cards();
    body.innerHTML = `<div class="card">
      <div class="row" style="margin-bottom:10px"><input type="search" id="w-search" placeholder="Rechercher un mot ou une traduction…"></div>
      <table class="list"><thead><tr><th>Date</th><th>Mot</th><th>Traduction</th><th>Mémoire</th></tr></thead><tbody id="w-rows"></tbody></table></div>`;
    const PAGE = 100; let shown = PAGE, query = '';
    const hay = hist.map((h) => App.normalize(h.word.w + ' ' + h.word.fr)); // calculé une seule fois
    const draw = () => {
      const q = App.normalize(query);
      const list = q ? hist.filter((h, i) => hay[i].includes(q)) : hist;
      body.querySelector('#w-rows').innerHTML = list.slice(0, shown).map((h) => {
        const c = cs[h.word.w]; const r = FSRS.currentR(c);
        const mem = r == null ? '<span class="faint small">pas encore testé</span>' : `<div class="progress" style="width:90px" title="${Math.round(r * 100)} % de chances de vous en souvenir"><i style="width:${Math.round(r * 100)}%;background:${r > .85 ? 'var(--ok)' : r > .6 ? 'var(--warn)' : 'var(--bad)'}"></i></div>`;
        return `<tr data-w="${App.esc(h.word.w)}" style="cursor:pointer"><td class="small muted">${dayToDate(h.day).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</td><td><b>${App.esc(h.word.w)}</b></td><td>${App.esc(h.word.fr)}</td><td>${mem}</td></tr>`;
      }).join('') + (list.length > shown ? `<tr><td colspan="4"><button class="btn sm" id="w-more">Afficher plus (${list.length - shown} autres)</button></td></tr>` : '') || '<tr><td colspan="4" class="empty">Aucun résultat</td></tr>';
      const more = body.querySelector('#w-more'); if (more) more.onclick = () => { shown += PAGE; draw(); };
      body.querySelectorAll('tr[data-w]').forEach((tr) => tr.onclick = () => {
        const w = findWord(tr.dataset.w);
        App.modal(w.w, wordHtml(w) + `<div class="row" style="margin-top:16px"><button class="btn" id="m-say">${App.icon('volume', 16)}Écouter</button><span class="spacer"></span>${App.reportBtn('Mot du jour', 'word:' + w.w, w.w + ' = ' + w.fr + ' · ' + w.ex + ' / ' + w.exfr)}</div>`).el.querySelector('#m-say').onclick = () => App.speak(w.w, 'en-GB');
      });
    };
    draw();
    body.querySelector('#w-search').oninput = (e) => { query = e.target.value; shown = PAGE; draw(); };
  }

  /* ---------- Quiz ---------- */
  function buildQuestions(hist, n) {
    const cs = cards(); const now = Date.now();
    // Priorité : jamais testés / dus, triés par probabilité de rappel la plus faible
    const scored = hist.map((h) => { const c = cs[h.word.w]; const r = FSRS.currentR(c, now); return { w: h.word, r: r == null ? -1 : r, due: !c || c.due <= now }; });
    let pool = scored.filter((x) => x.due).sort((a, b) => a.r - b.r);
    if (pool.length < n) pool = pool.concat(App.shuffle(scored.filter((x) => !x.due)));
    pool = pool.slice(0, n);
    return pool.map(({ w }) => {
      // Les mots déjà bien connus passent au rappel ÉCRIT (plus exigeant, donc plus efficace)
      const c = cs[w.w]; const strong = c && c.S >= 4;
      const types = strong ? ['type', 'type', 'blank', 'fr-en', 'syn'] : ['en-fr', 'fr-en', 'blank', 'type', 'syn'];
      let type = App.shuffle(types)[0];
      if (type === 'syn' && !extra(w).syn) type = 'fr-en';
      // 3 distracteurs tirés au hasard, sans mot ni traduction en double (sinon deux bonnes réponses)
      const others = [];
      for (let n = 0; n < 200 && others.length < 3; n++) {
        const x = WORDS[App.rand(0, WORDS.length - 1)];
        if ([w].concat(others).every((y) => y.w !== x.w && y.fr !== x.fr)) others.push(x);
      }
      if (type === 'type') return { w, type, prompt: 'Écrivez le mot anglais', term: App.esc(w.fr) + `<div class="small muted" style="margin-top:6px">${w.w[0]}${'·'.repeat(Math.max(0, w.w.length - 1))} (${w.w.length} lettres)</div>`, answer: w.w };
      if (type === 'syn') return { w, type, prompt: 'Quel mot a pour synonymes…', term: '<span style="font-size:22px">' + App.esc(extra(w).syn) + '</span>', answer: w.w, options: App.shuffle([w.w].concat(others.map((o) => o.w))) };
      if (type === 'en-fr') return { w, type, prompt: 'Que signifie ce mot ?', term: '<b>' + App.esc(w.w) + '</b>', answer: w.fr, options: App.shuffle([w.fr].concat(others.map((o) => o.fr))) };
      if (type === 'fr-en') return { w, type, prompt: 'Quel mot anglais signifie…', term: App.esc(w.fr), answer: w.w, options: App.shuffle([w.w].concat(others.map((o) => o.w))) };
      const stem = w.w.slice(0, Math.max(4, w.w.length - 3)).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp('(^|[^\\p{L}])' + stem + '\\p{L}*', 'iu'); // \b ne reconnaît pas les lettres accentuées
      const sentence = re.test(w.ex) ? w.ex.replace(re, '$1_____') : w.ex + ' (_____ )';
      return { w, type, prompt: 'Complétez la phrase', term: '<span style="font-size:20px;font-weight:500">' + App.esc(sentence) + '</span>', answer: w.w, options: App.shuffle([w.w].concat(others.map((o) => o.w))) };
    });
  }

  function renderQuiz(body, hist, el) {
    const qs = buildQuestions(hist, Math.min(10, hist.length));
    let i = 0, score = 0, t0 = 0;
    const log = S.get('quizLog', []);
    const next = () => {
      if (i >= qs.length) {
        S.set('quizLog', log.concat({ date: App.dateKey(), score, total: qs.length }).slice(-200));
        body.innerHTML = `<div class="card" style="text-align:center;padding:36px">
          <div style="font-size:54px;font-weight:800">${score}/${qs.length}</div>
          <p class="muted">${score === qs.length ? 'Parfait !' : score >= qs.length * .7 ? 'Très bien !' : 'Les mots ratés reviendront plus tôt — c\'est le principe de la répétition espacée.'}</p>
          <div class="row" style="justify-content:center"><button class="btn primary" id="q-again">Rejouer</button><button class="btn" id="q-hist">Voir l'historique</button></div></div>` + quizStats(log.concat({ score, total: qs.length }), hist.length);
        body.querySelector('#q-again').onclick = () => renderQuiz(body, hist, el);
        body.querySelector('#q-hist').onclick = () => { tab = 'history'; render(el, []); };
        return;
      }
      const q = qs[i]; t0 = Date.now();
      body.innerHTML = `<div class="card lesson-box">
        <div class="lesson-top" style="margin-bottom:16px"><div class="progress"><i style="width:${i / qs.length * 100}%"></i></div><span class="small muted">${i + 1}/${qs.length}</span></div>
        <div class="ex-prompt">${q.prompt}</div><div class="ex-term" style="font-size:30px">${q.term}</div>
        ${q.type === 'type' ? `<input type="text" id="q-in" lang="en" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Votre réponse"><div class="row" style="margin-top:10px"><button class="btn ghost" id="q-dunno">Je ne sais pas</button><span class="spacer"></span><button class="btn primary" id="q-check">Vérifier</button></div>`
          : `<div>${q.options.map((o, k) => `<button class="quiz-opt" data-k="${k}">${App.esc(o)}</button>`).join('')}</div>`}
        <div id="q-fb"></div></div>`;
      const answer = (ok, near) => {
        const secs = (Date.now() - t0) / 1000;
        if (ok) score++;
        // Note FSRS : erreur = 1, lent ou presque juste = 2, normal = 3, très rapide = 4
        const grade = !ok ? 1 : near || secs > 12 ? 2 : secs < 4 && q.type !== 'type' ? 4 : 3;
        S.update('cards', {}, (cs) => { cs[q.w.w] = FSRS.review(cs[q.w.w] || FSRS.newCard(q.w.w), grade); return cs; });
        const x = extra(q.w);
        body.querySelector('#q-fb').innerHTML = `<div class="feedback ${ok ? 'ok' : 'ko'}">${ok ? (near ? 'Presque — vérifiez l\'orthographe : ' + App.esc(q.answer) : 'Correct !') : 'Réponse : ' + App.esc(q.answer)}
          <div style="color:var(--text);font-weight:400;margin-top:6px"><b>${App.esc(q.w.w)}</b> ${x.ipa ? '<span class="word-ipa">' + App.esc(x.ipa) + '</span>' : ''} — ${App.esc(q.w.fr)}<br><span class="muted">${App.esc(q.w.ex)}</span></div></div>
          <div class="row" style="margin-top:12px"><button class="btn" id="q-say">${App.icon('volume', 16)}</button>${App.reportBtn('Mot du jour', 'word:' + q.w.w, q.w.w + ' = ' + q.w.fr + ' · ' + q.w.ex + ' / ' + q.w.exfr)}<span class="spacer"></span><button class="btn primary" id="q-next">Continuer</button></div>`;
        body.querySelector('#q-say').onclick = () => App.speak(q.w.w, 'en-GB');
        const nb = body.querySelector('#q-next'); nb.focus(); nb.onclick = () => { i++; next(); };
      };
      if (q.type === 'type') {
        const inp = body.querySelector('#q-in'); setTimeout(() => inp.focus(), 30);
        const check = () => {
          if (body.querySelector('.feedback')) return;
          const v = inp.value.trim().toLowerCase(); if (!v) return; inp.disabled = true;
          const a = q.answer.toLowerCase();
          const d = App.normalize(v) === App.normalize(a) ? 0 : lev(v, a); // accents oubliés : accepté
          answer(d === 0 || (d === 1 && a.length >= 6), d === 1);
        };
        body.querySelector('#q-check').onclick = check;
        inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); check(); } };
        body.querySelector('#q-dunno').onclick = () => { if (!body.querySelector('.feedback')) { inp.disabled = true; answer(false); } };
        return;
      }
      body.querySelectorAll('.quiz-opt').forEach((b) => b.onclick = () => {
        if (body.querySelector('.quiz-opt.right')) return;
        const ok = q.options[+b.dataset.k] === q.answer;
        body.querySelectorAll('.quiz-opt').forEach((x) => { if (q.options[+x.dataset.k] === q.answer) x.classList.add('right'); });
        if (!ok) b.classList.add('wrong');
        answer(ok);
      });
    };
    const lev = (a, b) => {
      const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
      for (let j = 1; j <= b.length; j++) d[0][j] = j;
      for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      return d[a.length][b.length];
    };
    if (!qs.length) { body.innerHTML = '<div class="card empty">Revenez demain pour débloquer plus de mots.</div>'; return; }
    next();
    if (hist.length < 5) {
      const note = document.createElement('div');
      note.className = 'card flat row wrap'; note.style.marginTop = '16px';
      note.innerHTML = '<span class="small muted">Votre historique ne contient que ' + hist.length + ' mot(s). Vous pouvez débloquer ceux des jours précédents pour enrichir le quiz.</span><span class="spacer"></span><button class="btn sm" id="q-unlock">Débloquer 7 mots</button>';
      body.appendChild(note);
      note.querySelector('#q-unlock').onclick = () => { S.set('startDay', ensureStart() - 7); render(el, ['quiz']); };
    }
  }

  function quizStats(log, unlocked) {
    if (!log.length) return '';
    const last = log.slice(-20);
    const avg = Math.round(last.reduce((s, x) => s + x.score / x.total, 0) / last.length * 100);
    return `<div class="card" style="margin-top:16px"><div class="stats">
      <div class="stat"><b>${log.length}</b><span>quiz réalisés</span></div>
      <div class="stat"><b>${avg} %</b><span>réussite (20 derniers)</span></div>
      <div class="stat"><b>${unlocked}</b><span>mots débloqués</span></div></div></div>`;
  }

  App.registerModule({
    id: 'word',
    title: 'Mot du jour',
    short: 'Mot',
    icon: 'book',
    color: '#9a3f5a',
    order: 20,
    widgetSize: 'md',
    init() { ensureStart(); recordToday(); App.onData(recordToday, 'word'); App.on('newday', recordToday); },
    render,
    destroy() { offset = 0; }, // en revenant sur la page, on montre le mot d'aujourd'hui
    widget(el) {
      const w = wordFor(today());
      el.innerHTML = wordHtml(w, false, false) + `<div class="row" style="margin-top:14px"><button class="btn sm" id="ww-say">${App.icon('volume', 14)}Écouter</button><a class="btn sm" href="#/word/quiz">Quiz</a></div>`;
      el.querySelector('#ww-say').onclick = () => App.speak(w.w, 'en-GB');
    },
    widgetData() {
      const now = Date.now(); const cs = cards(); const hist = history();
      return { today: wordFor(today()), dues: hist.map((h) => (cs[h.word.w] ? cs[h.word.w].due : 0)), toReview: hist.filter((h) => !cs[h.word.w] || cs[h.word.w].due <= now).length };
    },
  });
})();
