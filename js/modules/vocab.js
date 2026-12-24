/* =====================================================================
   VOCABULAIRE ANGLAIS — passer d'environ 22 000 à 35 000-40 000 mots
   Séance quotidienne (SM-2), test de niveau stratifié, progrès, exploration.
   Calculs : js/lib/vocab.js. Mots : data/vocab-*.js, chargés à la demande.
   Stockage (eco:vocab:…) :
     cards {mot: 'fac,int,suite,oublis,échéance,vue'}   known {mot: jour}   wish {mot: jour}
     log {date: {n: nouveaux, r: révisions, ok: réussies, k: déjà connus}}
     tests [{id, date, est, margin, n, missed, parts}]  run (test en cours, en texte)  prefs
   Les mots sont repérés par leur texte, jamais par leur rang : la liste peut changer.
   ===================================================================== */
(function () {
  const S = App.store('vocab'), V = VOCAB, esc = App.esc;
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k); // « constructor » est aussi un mot anglais
  const num = (x, d, min, max) => Number.isFinite(x) ? Math.min(max, Math.max(min, Math.round(x))) : d;
  const fr = (n) => Math.round(n).toLocaleString('fr-FR');
  const START = 15000, SIZE0 = 22000, BATCH = 40;
  const POS = { n: 'nom', v: 'verbe', a: 'adjectif', r: 'adverbe' };
  const THEMES = [
    ['people', 'Personnes et société', '18 14 41'], ['body', 'Corps et santé', '08 26 29'], ['mind', 'Pensée et savoir', '09 31'], ['feel', 'Émotions et motivations', '12 16 37'],
    ['talk', 'Langage et communication', '10 32'], ['act', 'Actions et activités', '04 11 33 35 36 38'], ['things', 'Objets et techniques', '06 27'], ['nature', 'Animaux, plantes, nature', '05 20 17 19 43'],
    ['food', 'Nourriture', '13 34'], ['place', 'Lieux et temps', '15 28'], ['money', 'Argent et possession', '21 40'], ['qual', 'Qualités et formes', '00 01 07 25 39'], ['other', 'Autres', '02 03 22 23 24 30 42'],
  ].map(([id, name, l]) => ({ id, name, lex: new Set(l.split(' ')) }));
  const themeOf = (lex) => THEMES.find((t) => t.lex.has(lex)) || THEMES[THEMES.length - 1];

  /* ---------- Mots ---------- */
  let LINES = null, RANK = null, FR = null;
  function ready() {
    if (LINES) return true;
    const p = window.ECO_VOCAB || []; if (p.length < 5 || [0, 1, 2, 3, 4].some((i) => typeof p[i] !== 'string')) return false;
    LINES = p.join('\n').split('\n'); RANK = new Map(); LINES.forEach((l, i) => RANK.set(l.slice(0, l.indexOf('|')), i)); return true;
  }
  const wordAt = (r) => { const l = LINES[r]; return l.slice(0, l.indexOf('|')); };
  function entry(r) { const x = LINES[r].split('|'); return { r, w: x[0], pos: x[1], lex: x[2], def: x[3], ex: x[4], syn: x[5] ? x[5].split(', ') : [], fr: x[6] || (french(x[0]) || {}).fr || '' }; }
  const find = (w) => RANK.has(w) ? entry(RANK.get(w)) : null;
  /** Fiche du « Mot du jour », quand le mot y figure : un exemple de plus, ou la traduction si la liste gardée hors ligne est ancienne. */
  function french(w) { if (!FR || FR.n !== (window.ECO_WORDS || []).length) { FR = new Map((window.ECO_WORDS || []).map((x) => [x.w.toLowerCase(), x])); FR.n = (window.ECO_WORDS || []).length; } return FR.get(w); }
  /** Traduction sans les variantes trop proches du mot anglais (« taconite »), pour l'exercice d'écriture. */
  const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae');
  const frHint = (e) => e.fr.split(/ ; |, /).filter((x) => { const t = plain(x); return mask(t, e.w) === t; }).join(', ');
  /** Cache dans un texte les formes du mot (« amusingly : in an amusing manner » donnerait la réponse). */
  function mask(text, w) {
    const stem = w.replace(/[^a-z].*$/, ''), n = stem.length <= 4 ? stem.length : Math.max(4, stem.length - 3);
    return text.replace(new RegExp('\\b' + stem.slice(0, n) + (stem.length <= 4 ? '(s|es|ed|ing)?\\b' : '[a-z]*'), 'gi'), '____');
  }

  /* ---------- État (la journée change à 4 h, comme les flashcards) ---------- */
  const now = () => new Date(Date.now() - 4 * 3600000);
  const day = () => App.dayNumber(now()), date = () => App.dateKey(now());
  const prefs = () => { const p = S.get('prefs', {}); return { goal: num(p.goal, 30, 0, 200), start: p.start == null ? null : num(p.start, null, 0, 49000), themes: Array.isArray(p.themes) ? p.themes.filter((t) => THEMES.some((x) => x.id === t)) : [] }; };
  const setPrefs = (o) => S.update('prefs', {}, (p) => Object.assign(p, o));
  const tests = () => S.get('tests', []).filter((t) => t && Number.isFinite(t.est) && Number.isFinite(t.margin) && /^\d{4}-\d\d-\d\d$/.test(t.date)).sort((a, b) => (a.at || 0) - (b.at || 0));
  const lastTest = () => tests().pop();
  const logOf = (d) => { const x = S.peek('log', {})[d] || {}; return { n: num(x.n, 0, 0, 1e6), r: num(x.r, 0, 0, 1e6), ok: num(x.ok, 0, 0, 1e6), k: num(x.k, 0, 0, 1e6) }; };
  const addLog = (o) => S.update('log', {}, (l) => { const d = date(), c = logOf(d); Object.keys(o).forEach((k) => { c[k] += o[k]; }); l[d] = c; return l; });
  const startRank = () => { const p = prefs(), t = lastTest(); return p.start != null ? p.start : t && Number.isFinite(t.front) ? t.front : START; };
  function counts() {
    const cs = S.peek('cards', {}), d = day(); let learning = 0, mature = 0, due = 0, late = 0;
    for (const w in cs) { const c = V.unpack(cs[w]); if (!c) continue; if (c.int >= V.MATURE) mature++; else learning++; if (c.due <= d) due++; if (c.due < d) late++; }
    return { learning, mature, due, late, known: Object.keys(S.peek('known', {})).length };
  }
  const statusOf = (w) => { const cs = S.peek('cards', {}), c = has(cs, w) && V.unpack(cs[w]); return c ? (c.int >= V.MATURE ? 'mature' : 'learning') : has(S.peek('known', {}), w) ? 'known' : has(S.peek('wish', {}), w) ? 'wish' : ''; };
  const STATUS = { mature: 'Acquis', learning: 'En apprentissage', known: 'Déjà connu', wish: 'À apprendre', '': '' };

  /* ---------- Séance ---------- */
  /** Nouveaux mots : d'abord ceux qu'on a choisis, puis les plus fréquents au-delà du niveau actuel, avec exemple de préférence. */
  function pickNew(n) {
    if (n <= 0) return []; const cs = S.peek('cards', {}), kn = S.peek('known', {}), free = (w) => !has(cs, w) && !has(kn, w);
    const out = Object.keys(S.peek('wish', {})).filter((w) => RANK.has(w) && free(w)).slice(0, n); if (out.length >= n) return out;
    const themes = prefs().themes, seen = new Set(out), pool = [], want = (n - out.length) * 3, s = startRank();
    const scan = (a, b) => { for (let r = a; r < b && pool.length < want; r++) { const w = wordAt(r); if (seen.has(w) || !free(w)) continue; const e = entry(r); if (!themes.length || themes.includes(themeOf(e.lex).id)) pool.push(e); } };
    scan(s, LINES.length); if (pool.length < want) scan(0, s);
    const good = pool.filter((e) => e.ex), rest = pool.filter((e) => !e.ex);
    return out.concat(App.shuffle(good.concat(rest).slice(0, n - out.length)).map((e) => e.w));
  }
  function buildQueue() {
    const d = day(), cs = S.peek('cards', {}), c = counts();
    const due = Object.keys(cs).filter((w) => RANK.has(w)).map((w) => [w, V.unpack(cs[w])]).filter((x) => x[1] && x[1].due <= d).sort((a, b) => a[1].due - b[1].due || a[1].int - b[1].int);
    const slots = V.quota(prefs().goal, logOf(date()).n, c.late), nNew = Math.min(slots, due.length ? Math.max(5, Math.round(BATCH / 4)) : 15);
    const news = pickNew(nNew);
    return { total: due.length, slots, queue: V.interleave(due.slice(0, BATCH - news.length).map((x) => ({ w: x[0], kind: 'rev' })), news.map((w) => ({ w, kind: 'new' }))) };
  }

  let tab = 'today', keys = null, view = null;
  const TABS = [['today', 'Séance'], ['test', 'Test de niveau'], ['progress', 'Progrès'], ['explore', 'Explorer']];
  document.addEventListener('keydown', (e) => {
    if (!keys || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal-wrap') || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
    if (!view || !view.isConnected) { keys = null; return; }
    if ((e.key === 'Enter' || e.key === ' ') && (e.target || {}).tagName === 'BUTTON') return; // le bouton sélectionné réagit déjà
    const k = e.key === ' ' ? 'Enter' : e.key; if (keys[k]) { e.preventDefault(); keys[k](); }
  });
  const kbd = (k) => `<span class="kbd" aria-hidden="true">${k}</span>`;
  const sayBtn = (w) => `<button type="button" class="icon-btn" data-say="${esc(w)}" aria-label="Écouter ${esc(w)}">${App.icon('volume', 18)}</button>`;
  const hl = (e) => { const stem = e.w.slice(0, e.w.length <= 4 ? e.w.length : Math.max(4, e.w.length - 2)).replace(/[^a-z' -]/gi, '.'); return esc(e.ex).replace(new RegExp('\\b' + stem + '[a-z]*', 'gi'), '<b>$&</b>'); };
  /** Fiche d'un mot : nature, thème, définition, traduction, exemple, synonymes. */
  function details(e) {
    const f = french(e.w);
    return `<div class="vc-def"><div class="row wrap"><span class="chip">${POS[e.pos] || ''}</span><span class="chip">${themeOf(e.lex).name}</span><span class="small faint">rang ${fr(e.r + 1)}</span></div>
      ${e.fr ? `<p class="vc-fr">${esc(e.fr)}</p>` : ''}<p lang="en">${esc(e.def)}</p>
      ${e.ex ? `<p class="vc-ex" lang="en">${hl(e)}</p>` : f && f.ex ? `<p class="vc-ex" lang="en">${esc(f.ex)}</p>` : ''}
      ${e.syn.length ? `<p class="small muted">Synonymes : <span lang="en">${esc(e.syn.join(', '))}</span></p>` : ''}</div>`;
  }
  const report = (e) => App.reportBtn('Vocabulaire', 'vocab:' + e.w, e.w + ' = ' + e.fr + ' · ' + e.def + (e.ex ? ' · ' + e.ex : ''));

  function renderToday(body) {
    const c = counts(), l = logOf(date()), p = prefs(), q = V.quota(p.goal, l.n, c.late), t = lastTest();
    const brake = q < Math.max(0, p.goal - l.n);
    body.innerHTML = `<div class="card"><div class="stats">
        <div class="stat"><b>${fr(c.due)}</b><span>à réviser</span></div><div class="stat"><b>${l.n} / ${p.goal}</b><span>nouveaux mots aujourd'hui</span></div>
        <div class="stat"><b>${fr(l.r)}</b><span>révisions faites</span></div></div>
        ${brake ? `<p class="small muted">Beaucoup de révisions en retard (${fr(c.late)}) : ${q ? 'moins de' : 'pas de'} nouveaux mots tant qu'elles s'accumulent.</p>` : ''}
        <div class="row wrap" style="margin-top:16px">${c.due || q ? `<button class="btn primary" id="v-go">${App.icon('play', 16)}${l.r || l.n ? 'Continuer' : 'Commencer la séance'}</button>` : '<span class="muted">Séance terminée pour aujourd\'hui.</span>'}
        ${!c.due && !q && p.goal ? '<button class="btn" id="v-more">Dix mots de plus</button>' : ''}</div></div>
      ${t ? '' : `<div class="card flat" style="margin-top:16px"><p style="margin-top:0">Sans test de niveau, les nouveaux mots commencent au rang ${fr(startRank())}. Un test de dix minutes les place à votre vrai niveau.</p><button class="btn" id="v-test">Passer le test</button></div>`}
      <div class="card" style="margin-top:16px"><h2>Réglages de la séance</h2><div class="fields" style="margin-top:12px">
        <label class="field"><span>Nouveaux mots par jour</span><input type="number" id="v-goal" min="0" max="200" value="${p.goal}"></label>
        <label class="field"><span>Commencer au rang</span><input type="number" id="v-start" min="0" max="49000" step="500" value="${p.start == null ? '' : p.start}" placeholder="Automatique : ${startRank()}"></label></div>
        <div class="small muted" style="margin:14px 0 8px">Thèmes des nouveaux mots (aucun choisi : tous)</div>
        <div class="row wrap" id="v-themes">${THEMES.map((x) => `<button type="button" class="btn sm${p.themes.includes(x.id) ? ' primary' : ''}" data-th="${x.id}" aria-pressed="${p.themes.includes(x.id)}">${x.name}</button>`).join('')}</div>
        <p class="small muted" style="margin-bottom:0">Trente mots par jour demandent, après quelques semaines, environ 200 révisions quotidiennes. Baissez l'objectif si c'est trop.</p></div>`;
    const go = body.querySelector('#v-go'); if (go) go.onclick = () => session(body);
    const more = body.querySelector('#v-more'); if (more) more.onclick = () => session(body, pickNew(10).map((w) => ({ w, kind: 'new' })));
    const te = body.querySelector('#v-test'); if (te) te.onclick = () => show('test');
    body.querySelector('#v-goal').onchange = (e) => { const v = parseInt(e.target.value, 10); setPrefs({ goal: num(v, prefs().goal, 0, 200) }); renderToday(body); };
    body.querySelector('#v-start').onchange = (e) => { const v = parseInt(e.target.value, 10); setPrefs({ start: Number.isFinite(v) ? num(v, null, 0, 49000) : null }); renderToday(body); };
    body.querySelector('#v-themes').onclick = (e) => { const b = e.target.closest('[data-th]'); if (!b) return; const l2 = prefs().themes, id = b.dataset.th; setPrefs({ themes: l2.includes(id) ? l2.filter((x) => x !== id) : l2.concat(id) }); renderToday(body); };
  }

  function session(body, given) {
    const queue = given || buildQueue().queue; let done = 0, right = 0, asked = 0;
    const saveCard = (w, c) => S.update('cards', {}, (cs) => { cs[w] = V.pack(c); return cs; });
    const unwish = (w) => { if (has(S.peek('wish', {}), w)) S.update('wish', {}, (o) => { delete o[w]; return o; }); };
    const later = (it, gap) => queue.splice(Math.min(queue.length, gap), 0, it);
    const frame = (html) => {
      keys = null;
      body.innerHTML = `<div class="card lesson-box"><div class="lesson-top"><button type="button" class="icon-btn" id="v-quit" aria-label="Arrêter la séance">${App.icon('x', 18)}</button><div class="progress"><i style="width:${done / Math.max(1, done + queue.length + 1) * 100}%"></i></div><span class="small muted">reste ${queue.length + 1}</span></div>${html}</div>`;
      body.querySelector('#v-quit').onclick = () => renderToday(body);
    };
    const next = () => {
      const it = queue.shift(); if (!it) return end();
      const e = find(it.w); if (!e) return next();
      if (it.kind === 'new') return ask(it, e);
      const cs = S.peek('cards', {}), c = has(cs, it.w) && V.unpack(cs[it.w]); if (!c) return next();
      if (it.typed || (!it.again && c.int >= 6)) typed(it, e, c); else recall(it, e, c);
    };
    const step = () => { done++; next(); };

    /* Nouveau mot : on dit d'abord si on le connaît, puis on vérifie */
    const ask = (it, e) => {
      frame(`<div class="ex-prompt">Nouveau mot : le connaissez-vous ?</div><div class="ex-term row" lang="en">${esc(e.w)}${sayBtn(e.w)}</div>
        <div class="row wrap"><button class="btn primary" id="v-no">${kbd(1)}Je ne le connais pas</button><button class="btn" id="v-yes">${kbd(2)}Je le connais</button></div>`);
      const reveal = (claim) => {
        frame(`<div class="ex-prompt">${claim ? 'Aviez-vous ce sens en tête ?' : 'Lisez, écoutez, imaginez une phrase à vous'}</div><div class="ex-term row" lang="en">${esc(e.w)}${sayBtn(e.w)}</div>${details(e)}
          <div class="row wrap" style="margin-top:16px">${claim ? `<button class="btn" id="v-learn">${kbd(1)}Non, à apprendre</button><button class="btn primary" id="v-known">${kbd(2)}Oui, je le connaissais</button>` : `<button class="btn primary" id="v-learn">Apprendre ce mot</button>`}<span class="spacer"></span>${report(e)}</div>`);
        const learn = () => { saveCard(e.w, V.fresh(day())); unwish(e.w); addLog({ n: 1 }); later({ w: e.w, kind: 'rev' }, 6); step(); };
        const known = () => { S.update('known', {}, (o) => { o[e.w] = day(); return o; }); unwish(e.w); addLog({ k: 1 });
          const slots = V.quota(prefs().goal, logOf(date()).n + queue.filter((x) => x.kind === 'new').length, counts().late); // un mot déjà connu ne compte pas : on en propose un autre
          if (slots > 0) { const w = pickNew(30).find((x) => !queue.some((y) => y.w === x)); if (w) queue.push({ w, kind: 'new' }); }
          step(); };
        body.querySelector('#v-learn').onclick = learn; if (claim) body.querySelector('#v-known').onclick = known;
        keys = claim ? { 1: learn, 2: known } : { Enter: learn, 1: learn };
      };
      body.querySelector('#v-no').onclick = () => reveal(false); body.querySelector('#v-yes').onclick = () => reveal(true);
      keys = { 1: () => reveal(false), 2: () => reveal(true) };
    };
    /* Seule la première réponse du jour change la planification ; un mot raté revient dans la séance jusqu'à être su */
    const grade = (it, e, c, q) => {
      if (!it.again) { saveCard(e.w, V.review(c, q, day())); addLog({ r: 1, ok: q >= 3 ? 1 : 0 }); asked++; if (q >= 3) right++; }
      if (q < 4) later({ w: e.w, kind: 'rev', again: true, typed: it.typed }, q < 3 ? 4 : 10); else done++;
      next();
    };
    const recall = (it, e, c) => {
      frame(`<div class="ex-prompt">${it.again ? 'Encore une fois : que' : 'Que'} signifie ce mot ?</div><div class="ex-term row" lang="en">${esc(e.w)}${sayBtn(e.w)}</div><button class="btn primary" id="v-show">Voir la réponse</button>`);
      const open = () => {
        frame(`<div class="ex-term row" lang="en">${esc(e.w)}${sayBtn(e.w)}</div>${details(e)}<div class="grade-bar">${[[1, 'Oublié', 1], [3, 'Difficile', 2], [4, 'Bien', 3], [5, 'Facile', 4]].map(([q, n, k]) => `<button class="g${k}" data-q="${q}">${n}<small>${it.again ? '' : span(V.review(c, q, day()).int)}</small></button>`).join('')}</div><div class="row"><span class="spacer"></span>${report(e)}</div>`);
        body.querySelector('.grade-bar').onclick = (ev) => { const b = ev.target.closest('[data-q]'); if (b) grade(it, e, c, +b.dataset.q); };
        keys = { 1: () => grade(it, e, c, 1), 2: () => grade(it, e, c, 3), 3: () => grade(it, e, c, 4), 4: () => grade(it, e, c, 5) };
      };
      body.querySelector('#v-show').onclick = open; keys = { Enter: open };
    };
    /* À partir de six jours d'intervalle : du sens vers le mot, à écrire (vocabulaire actif) */
    const typed = (it, e, c) => {
      it.typed = true; const t0 = Date.now(), f = frHint(e);
      frame(`<div class="ex-prompt">Écrivez le mot anglais</div><div class="ex-term ex-term-sm" lang="en">${esc(gloss(e) || mask(e.def, e.w))}</div>${f ? `<p>${esc(f)}</p>` : ''}
        ${e.ex && mask(e.ex, e.w) !== e.ex ? `<p class="vc-ex" lang="en">${esc(mask(e.ex, e.w))}</p>` : ''}<p class="small muted">${POS[e.pos] || ''} · commence par « ${esc(e.w[0])} » · ${e.w.length} lettres</p>
        <input type="text" id="v-in" lang="en" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Votre réponse" placeholder="Votre réponse">
        <p class="small" id="v-hint" role="status"></p><div class="row"><button class="btn ghost" id="v-dunno">Je ne sais pas</button><span class="spacer"></span><button class="btn primary" id="v-ok">Vérifier</button></div>`);
      const inp = body.querySelector('#v-in'); let over = false; setTimeout(() => { if (inp.isConnected) inp.focus(); }, 30);
      const finish = (res) => {
        if (over) return; over = true; const q = res === 'ok' ? (Date.now() - t0 < 8000 ? 5 : 4) : res === 'near' ? 3 : 1;
        frame(`<div class="feedback ${q >= 3 ? 'ok' : 'ko'}" role="status">${res === 'ok' ? 'Correct' : res === 'near' ? 'Presque : vérifiez l\'orthographe' : 'À revoir'}</div><div class="ex-term row" lang="en">${esc(e.w)}${sayBtn(e.w)}</div>${details(e)}<div class="row" style="margin-top:14px">${report(e)}<span class="spacer"></span><button class="btn primary" id="v-next">Continuer</button></div>`);
        let once = false; const nx = () => { if (once) return; once = true; grade(it, e, c, q); };
        const b = body.querySelector('#v-next'); b.onclick = nx; b.focus(); keys = { Enter: nx };
      };
      const check = () => {
        const v = inp.value.trim(); if (!v) return; const r = V.check(v, e.w);
        if (r === 'ko' && e.syn.some((s) => V.check(v, s) === 'ok')) { body.querySelector('#v-hint').textContent = 'C\'est bien un synonyme, mais un autre mot est attendu.'; inp.select(); return; }
        finish(r);
      };
      inp.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); check(); } };
      body.querySelector('#v-ok').onclick = check; body.querySelector('#v-dunno').onclick = () => finish('ko');
    };
    const end = () => {
      keys = null; const b = given ? { queue: [] } : buildQueue();
      body.innerHTML = `<div class="card" style="text-align:center;padding:32px"><h2>${b.queue.length ? 'Série terminée' : 'Séance terminée'}</h2><p class="muted">${asked ? `${right} bonne${right > 1 ? 's' : ''} réponse${right > 1 ? 's' : ''} sur ${asked}.` : 'Aucune révision dans cette série.'}</p>
        <div class="row wrap" style="justify-content:center">${b.queue.length ? '<button class="btn primary" id="v-again">Série suivante</button>' : ''}<button class="btn" id="v-back">Retour</button></div></div>`;
      const a = body.querySelector('#v-again'); if (a) a.onclick = () => session(body); body.querySelector('#v-back').onclick = () => renderToday(body);
    };
    next();
  }
  const span = (d) => d < 31 ? d + ' j' : d < 365 ? Math.round(d / 30) + ' mois' : (d / 365).toFixed(1).replace('.', ',') + ' an' + (d >= 730 ? 's' : '');

  /* ---------- Test de niveau ---------- */
  const EMPTY = new Set('a an the of or to in and with by for on as is be being relating manner way state quality quantity act used someone something that which who from it at not having without'.split(' '));
  const rich = (t) => (t.toLowerCase().match(/[a-z]+/g) || []).filter((x) => !EMPTY.has(x)).length >= 2;
  /** Définition montrée dans le test. « in an explicit manner » ne dit plus rien une fois le mot caché : on prend alors
      la définition du mot de base, puis les synonymes. Rend '' si rien n'est assez clair. */
  function gloss(e) {
    const t = mask(e.def, e.w); if (rich(t)) return t;
    for (const x of e.def.toLowerCase().match(/[a-z]{4,}/g) || []) { if (EMPTY.has(x) || x === e.w || mask(x, e.w) === x) continue; const b = find(x), d = b && mask(b.def, e.w); if (d && rich(d)) return t.replace(/\s*____/, ' … ').replace(/\s+/g, ' ') + ' (' + d + ')'; }
    const s = e.syn.filter((x) => mask(x, e.w) === x); return s.length ? s.join(', ') : '';
  }
  /** Quatre définitions, toujours les mêmes pour un mot donné : recharger la page ne donne pas d'indice. */
  function options(r) {
    const e = entry(r); let seed = (r * 2654435761) >>> 0; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const out = [{ ok: true, t: gloss(e) || mask(e.def, e.w) }], syn = new Set(e.syn.concat(e.w));
    for (let i = 0; i < 4000 && out.length < 4; i++) {
      const x = Math.min(LINES.length - 1, Math.max(0, r + Math.round((rnd() - 0.5) * 4000))), o = entry(x);
      if (x === r || (o.pos !== e.pos && i < 3000) || syn.has(o.w) || o.syn.some((s) => syn.has(s))) continue;
      const t = gloss(o); if (t && out.every((y) => y.t !== t)) { out.push({ ok: false, t }); o.syn.concat(o.w).forEach((s) => syn.add(s)); }
    }
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }
  // Gardé comme un seul texte : la synchro ne mélange jamais deux tests commencés sur deux appareils
  const setRun = (r) => S.set('run', JSON.stringify(r));
  /** Test en cours, ou null s'il est absent, abîmé ou fait avec une autre liste de mots. */
  function getRun() {
    let r = null; const n = LINES.length; try { r = JSON.parse(S.get('run', '') || 'null'); } catch (e) { /* abîmé */ }
    return r && r.size === n && Array.isArray(r.items) && r.items.length && r.items.every((x) => Array.isArray(x) && Number.isInteger(x[0]) && x[0] >= 0 && x[0] < n && Number.isInteger(x[1])) && Array.isArray(r.ans) && r.ans.length <= r.items.length && r.ans.every((x) => [-1, 0, 1].includes(x)) ? r : null;
  }
  function renderTest(body) {
    const run = getRun(), l = tests(), t = l[l.length - 1];
    body.innerHTML = `${run ? `<div class="card"><h2>Test en cours</h2><p class="muted">${run.ans.length} mots sur ${run.items.length}.</p><div class="row wrap"><button class="btn primary" id="t-go">Reprendre</button><button class="btn" id="t-drop">Abandonner</button></div></div>` : ''}
      ${t ? result(t) : ''}
      <div class="card" ${run || t ? 'style="margin-top:16px"' : ''}><h2>${t ? 'Refaire un test' : 'Combien de mots connaissez-vous ?'}</h2>
      <p>Des mots sont tirés au hasard dans onze tranches de fréquence. Pour chacun, dites si vous le connaissez ; si oui, choisissez sa définition. Une erreur retire un tiers de point : deviner ne rapporte rien. Comptez environ cinq secondes par mot ; vous pouvez faire une pause.</p>
      <div class="row wrap">${[[60, 'Rapide', '± 6 000'], [120, 'Normal', '± 4 000'], [200, 'Précis', '± 3 100'], [400, 'Long', '± 2 200']].map(([n, a, b]) => `<button class="btn${n === 120 ? ' primary' : ''}" data-n="${n}">${a} : ${n} mots, ${b}</button>`).join('')}</div>
      <p class="small muted" style="margin-bottom:0">Le résultat porte sur les ${fr(LINES.length)} mots de la liste, dérivés compris (« kind », « kindness », « kindly » comptent pour trois), et sur les mots reconnus, plus nombreux que ceux que l'on emploie. Comparez vos tests entre eux plutôt qu'à d'autres tests.</p></div>`;
    const go = body.querySelector('#t-go'); if (go) { go.onclick = () => question(body); body.querySelector('#t-drop').onclick = () => { S.remove('run'); renderTest(body); }; }
    body.querySelectorAll('[data-n]').forEach((b) => b.onclick = () => {
      setRun({ size: LINES.length, items: V.sample(V.allocate(+b.dataset.n, LINES.length, t ? t.est : SIZE0)), ans: [] }); question(body);
    });
    const miss = body.querySelector('#t-miss'); if (miss) miss.onclick = () => {
      const cs = S.peek('cards', {}), w = t.missed.filter((x) => !has(cs, x)); S.update('wish', {}, (o) => { w.forEach((x) => { o[x] = day(); }); return o; });
      App.toast(w.length ? w.length + ' mots passeront en premier dans vos séances' : 'Ces mots sont déjà dans vos cartes'); miss.disabled = true;
    };
  }
  const result = (t) => `<div class="card" style="margin-top:16px"><div class="row wrap"><div class="stat"><b>${fr(t.est)} mots</b><span>± ${fr(t.margin)} (95 %), test du ${App.frDate(App.parseKey(t.date), { day: 'numeric', month: 'long', year: 'numeric' })}, ${num(t.n, 0, 0, 1e4)} mots</span></div></div>
    <p class="small muted">Votre niveau réel est très probablement entre ${fr(Math.max(0, t.est - t.margin))} et ${fr(Math.min(LINES.length, t.est + t.margin))} mots de cette liste.</p>
    ${Array.isArray(t.parts) ? `<table class="list vc-parts"><thead><tr><th>Rang de fréquence</th><th>Connus</th><th></th></tr></thead><tbody>${t.parts.filter((p) => Array.isArray(p) && Number.isFinite(p[2])).map((p) => `<tr><td>${fr(p[0] + 1)} à ${fr(p[1])}</td><td>${Math.round(p[2] * 100)} %</td><td><div class="progress"><i style="width:${num(p[2] * 100, 0, 0, 100)}%"></i></div></td></tr>`).join('')}</tbody></table>` : ''}
    ${Array.isArray(t.missed) && t.missed.length ? `<button class="btn" id="t-miss" style="margin-top:14px">Apprendre les ${t.missed.length} mots manqués</button>` : ''}</div>`;

  function question(body) {
    const run = getRun(); if (!run) return renderTest(body); const i = run.ans.length; if (i >= run.items.length) return finishTest(body, run);
    const r = run.items[i][0], e = entry(r); let over = false;
    const top = `<div class="lesson-top"><button type="button" class="icon-btn" id="t-quit" aria-label="Mettre le test en pause">${App.icon('x', 18)}</button><div class="progress"><i style="width:${i / run.items.length * 100}%"></i></div><span class="small muted">${i + 1}/${run.items.length}</span></div>`;
    const frame = (html) => { body.innerHTML = `<div class="card lesson-box">${top}${html}</div>`; body.querySelector('#t-quit').onclick = () => { keys = null; renderTest(body); }; };
    const answer = (v) => { if (over) return; over = true; run.ans.push(v); setRun(run); question(body); };
    frame(`<div class="ex-prompt">Connaissez-vous un sens de ce mot ?</div><div class="ex-term" lang="en">${esc(e.w)}</div><div class="row wrap"><button class="btn" id="t-no">${kbd(1)}Non</button><button class="btn primary" id="t-yes">${kbd(2)}Oui</button></div>`);
    const verify = () => {
      const o = options(r);
      frame(`<div class="ex-prompt">Que signifie ce mot ?</div><div class="ex-term row" lang="en">${esc(e.w)} <span class="small muted">${POS[e.pos] || ''}</span></div>${o.map((x, k) => `<button class="quiz-opt" lang="en" data-k="${k}">${kbd(k + 1)}${esc(x.t)}</button>`).join('')}<div class="row" style="margin-top:12px"><button class="btn ghost" id="t-idk">${kbd(5)}Aucun ne me dit rien</button></div>`);
      const pick = (k) => { if (o[k]) answer(o[k].ok ? 1 : -1); };
      body.querySelectorAll('.quiz-opt').forEach((b) => { b.onclick = () => pick(+b.dataset.k); }); body.querySelector('#t-idk').onclick = () => answer(0);
      keys = { 1: () => pick(0), 2: () => pick(1), 3: () => pick(2), 4: () => pick(3), 5: () => answer(0) };
    };
    body.querySelector('#t-no').onclick = () => answer(0); body.querySelector('#t-yes').onclick = verify; keys = { 1: () => answer(0), 2: verify };
  }
  function finishTest(body, run) {
    keys = null; const r = V.estimate(run.items.map((x, i) => [x[1], run.ans[i]]), LINES.length, 4);
    const t = { id: App.uid(), at: Date.now(), date: date(), est: r.est, margin: r.margin, n: run.ans.length, front: V.frontier(r.parts), parts: r.parts.filter((p) => p.p !== null).map((p) => [p.from, p.to, +p.p.toFixed(3)]), missed: run.items.filter((x, i) => run.ans[i] !== 1).map((x) => wordAt(x[0])).slice(0, 200) };
    S.update('tests', [], (l) => l.concat(t)); S.remove('run'); renderTest(body);
  }

  /* ---------- Progrès ---------- */
  function renderProgress(body) {
    const c = counts(), l = tests(), t = l[l.length - 1], log = S.peek('log', {}), days = [];
    for (let i = 29; i >= 0; i--) { const d = now(); d.setDate(d.getDate() - i); const k = App.dateKey(d); days.push(Object.assign({ k, d }, logOf(k))); }
    const r30 = days.reduce((s, x) => s + x.r, 0), ok30 = days.reduce((s, x) => s + x.ok, 0), total = Object.keys(log).reduce((s, k) => s + logOf(k).n, 0);
    const active = days.filter((x) => x.n).length, pace = days.reduce((s, x) => s + x.n, 0) / 30, left = t ? Math.max(0, 35000 - t.est) : 0;
    body.innerHTML = `<div class="card"><div class="stats"><div class="stat"><b>${fr(c.mature)}</b><span>acquis (intervalle de 21 jours ou plus)</span></div><div class="stat"><b>${fr(c.learning)}</b><span>en apprentissage</span></div>
        <div class="stat"><b>${fr(c.known)}</b><span>déclarés déjà connus</span></div><div class="stat"><b>${r30 ? Math.round(ok30 / r30 * 100) + ' %' : '…'}</b><span>réussite sur 30 jours</span></div></div></div>
      <div class="card" style="margin-top:16px"><h2>Taille du vocabulaire mesurée</h2>${t ? chart(l) : '<p class="muted">Passez un premier test de niveau pour voir la courbe.</p>'}
        ${t ? `<p class="small muted">Objectif : 35 000 à 40 000 mots. ${left ? (pace >= 1 ? `Il en manque environ ${fr(left)} pour 35 000. À votre rythme des 30 derniers jours (${pace.toFixed(1).replace('.', ',')} nouveaux mots par jour), comptez ${fr(left / pace / 30.4)} mois, si vous les retenez tous.` : `Il en manque environ ${fr(left)} pour 35 000.`) : 'Le seuil de 35 000 est atteint.'} Un test précis ou long tous les trois mois suffit : l'écart entre deux tests rapprochés est surtout du hasard.</p>
        <details><summary class="small">Tableau des tests</summary><table class="list"><thead><tr><th>Date</th><th>Estimation</th><th>Marge</th><th>Mots</th></tr></thead><tbody>${l.slice().reverse().map((x) => `<tr><td>${App.frDate(App.parseKey(x.date), { day: 'numeric', month: 'short', year: 'numeric' })}</td><td>${fr(x.est)}</td><td>± ${fr(x.margin)}</td><td>${num(x.n, 0, 0, 1e4)}</td></tr>`).join('')}</tbody></table></details>` : ''}</div>
      <div class="card" style="margin-top:16px"><h2>Nouveaux mots, 30 derniers jours</h2>${bars(days)}<p class="small muted" style="margin-bottom:0">${fr(total)} mots commencés en tout, ${active} jour${active > 1 ? 's' : ''} actif${active > 1 ? 's' : ''} sur 30.</p></div>`;
  }
  /** Largeur du dessin = largeur réelle : le texte garde sa taille sur téléphone. */
  const wide = () => Math.max(280, Math.min(900, (view ? view.querySelector('#v-body').clientWidth : 640) - 42));
  function chart(l) {
    const W = wide(), H = 260, L = 52, R = 14, T = 14, B = 30, hi = 50000, y = (v) => T + (H - T - B) * (1 - Math.min(hi, Math.max(0, v)) / hi);
    const t0 = +App.parseKey(l[0].date), t1 = +App.parseKey(l[l.length - 1].date), x = (t, i) => t1 === t0 ? (l.length === 1 ? (L + W - R) / 2 : L + 30 + (W - L - R - 60) * i / (l.length - 1)) : L + 30 + (W - L - R - 60) * (+App.parseKey(t.date) - t0) / (t1 - t0);
    const d = (t) => App.frDate(App.parseKey(t.date), { day: 'numeric', month: 'short' }), last = l[l.length - 1];
    return `<div class="vc-chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Estimations successives du vocabulaire, la dernière à ${fr(last.est)} mots, plus ou moins ${fr(last.margin)}">
      <rect x="${L}" y="${y(40000)}" width="${W - L - R}" height="${y(35000) - y(40000)}" fill="var(--card2)"/><text x="${W - R - 6}" y="${y(37500) + 4}" text-anchor="end" font-size="12" fill="var(--muted)">objectif</text>
      ${[0, 10000, 20000, 30000, 40000, 50000].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="var(--muted)">${fr(v)}</text>`).join('')}
      ${l.length > 1 ? `<polyline points="${l.map((t, i) => x(t, i) + ',' + y(t.est)).join(' ')}" fill="none" stroke="var(--mc)" stroke-width="2"/>` : ''}
      ${l.map((t, i) => `<g><title>${d(t)} : ${fr(t.est)} ± ${fr(t.margin)}</title><line x1="${x(t, i)}" x2="${x(t, i)}" y1="${y(t.est - t.margin)}" y2="${y(t.est + t.margin)}" stroke="var(--mc)" stroke-width="2"/>${[t.est - t.margin, t.est + t.margin].map((v) => `<line x1="${x(t, i) - 6}" x2="${x(t, i) + 6}" y1="${y(v)}" y2="${y(v)}" stroke="var(--mc)" stroke-width="2"/>`).join('')}<circle cx="${x(t, i)}" cy="${y(t.est)}" r="4" fill="var(--mc)" stroke="var(--card)" stroke-width="2"/><rect x="${x(t, i) - 12}" y="${T}" width="24" height="${H - T - B}" fill="transparent"/></g>`).join('')}
      <text x="${x(l[0], 0)}" y="${H - 8}" text-anchor="middle" font-size="12" fill="var(--muted)">${d(l[0])}</text>${t1 !== t0 ? `<text x="${x(last, l.length - 1)}" y="${H - 8}" text-anchor="middle" font-size="12" fill="var(--muted)">${d(last)}</text>` : ''}</svg></div>`;
  }
  function bars(days) {
    const W = wide(), H = 130, B = 22, max = Math.max(10, ...days.map((x) => x.n)), w = W / 30;
    return `<div class="vc-chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Nouveaux mots par jour, maximum ${Math.max(...days.map((x) => x.n))}"><line x1="0" x2="${W}" y1="${H - B}" y2="${H - B}" stroke="var(--line)"/>
      ${days.map((x, i) => { const h = x.n / max * (H - B - 18); return `<g><title>${App.frDate(x.d, { day: 'numeric', month: 'long' })} : ${x.n} nouveaux, ${x.r} révisions</title><rect x="${i * w}" y="0" width="${w}" height="${H - B}" fill="transparent"/>${h ? `<path d="M${i * w + 3} ${H - B}v${-Math.max(0, h - 3)}q0 -3 3 -3h${w - 12}q3 0 3 3v${Math.max(0, h - 3)}z" fill="var(--mc)"/>` : ''}</g>`; }).join('')}
      <text x="0" y="${H - 6}" font-size="12" fill="var(--muted)">${App.frDate(days[0].d, { day: 'numeric', month: 'short' })}</text><text x="${W}" y="${H - 6}" text-anchor="end" font-size="12" fill="var(--muted)">aujourd'hui</text></svg></div>`;
  }

  /* ---------- Explorer ---------- */
  const F = { q: '', theme: '', band: '', st: '' };
  const squash = (s) => plain(s).replace(/[^a-z0-9]+/g, ' ').trimStart();
  let FRS = null; // traductions sans accents, préparées à la première recherche
  const frText = (r) => { if (!FRS) FRS = LINES.map((l) => ' ' + squash(l.slice(l.lastIndexOf('|') + 1))); return FRS[r]; };
  function renderExplore(body) {
    const BANDS = V.strata(LINES.length); let shown = 50;
    body.innerHTML = `<div class="card"><input type="search" id="x-q" placeholder="Mot anglais ou français" aria-label="Chercher un mot anglais ou français" value="${esc(F.q)}"><div class="fields vc-filters" style="margin-top:12px">
      <label class="field"><span>Thème</span><select id="x-theme"><option value="">Tous</option>${THEMES.map((t) => `<option value="${t.id}">${t.name}</option>`).join('')}</select></label>
      <label class="field"><span>Fréquence (rang)</span><select id="x-band"><option value="">Toutes</option>${BANDS.map((b) => `<option value="${b.h}">${fr(b.from + 1)} à ${fr(b.to)}</option>`).join('')}</select></label>
      <label class="field"><span>État</span><select id="x-st"><option value="">Tous</option>${Object.keys(STATUS).filter(Boolean).map((k) => `<option value="${k}">${STATUS[k]}</option>`).join('')}</select></label></div><div id="x-list" style="margin-top:14px"></div></div>`;
    const list = body.querySelector('#x-list');
    const draw = () => {
      const out = [], viaFr = [], q = F.q.trim().toLowerCase(), qf = q.length > 2 ? ' ' + squash(q) : '', b = F.band === '' ? null : BANDS[+F.band]; let total = 0;
      const keep = (r) => { const w = wordAt(r); const en = !q || w.startsWith(q); if (!en && !(qf && frText(r).includes(qf))) return; if (F.st && statusOf(w) !== F.st) return; if (F.theme && themeOf(LINES[r].split('|', 3)[2]).id !== F.theme) return; total++; if (en) { if (out.length < shown) out.push(r); } else if (viaFr.length < shown) viaFr.push(r); };
      if (F.st) { const src = F.st === 'known' ? 'known' : F.st === 'wish' ? 'wish' : 'cards'; Object.keys(S.peek(src, {})).map((w) => RANK.get(w)).filter((r) => r !== undefined && (!b || (r >= b.from && r < b.to))).sort((x, y) => x - y).forEach(keep); }
      else for (let r = b ? b.from : 0, e = b ? b.to : LINES.length; r < e; r++) keep(r);
      if (viaFr.length) out.push(...viaFr.slice(0, shown - out.length)); // les mots anglais d'abord, puis ceux trouvés par leur traduction
      list.innerHTML = out.length ? `<p class="small muted">${fr(total)} mot${total > 1 ? 's' : ''}</p>${out.map((r) => { const e = entry(r), s = statusOf(e.w); return `<button type="button" class="vc-row" data-r="${r}"><b lang="en">${esc(e.w)}</b><span class="vc-tr">${esc(e.fr)}</span><span class="small muted" lang="en">${esc(e.def)}</span>${s ? `<span class="chip">${STATUS[s]}</span>` : ''}</button>`; }).join('')}${total > shown ? '<button class="btn" id="x-more" style="margin-top:12px">Afficher plus</button>' : ''}` : '<div class="empty">Aucun mot ne correspond.</div>';
      const m = list.querySelector('#x-more'); if (m) m.onclick = () => { shown += 100; draw(); };
    };
    [['#x-theme', 'theme'], ['#x-band', 'band'], ['#x-st', 'st']].forEach(([id, k]) => { const s = body.querySelector(id); s.value = F[k]; s.onchange = () => { F[k] = s.value; shown = 50; draw(); }; });
    let timer = 0; body.querySelector('#x-q').oninput = (e) => { F.q = e.target.value; shown = 50; clearTimeout(timer); timer = setTimeout(() => { if (list.isConnected) draw(); }, 120); };
    list.onclick = (ev) => {
      const b = ev.target.closest('[data-r]'); if (!b) return; const e = entry(+b.dataset.r), s = statusOf(e.w), cs = S.peek('cards', {}), c = has(cs, e.w) && V.unpack(cs[e.w]);
      const m = App.modal(e.w, `${details(e)}${c ? `<p class="small muted">Prochaine révision ${c.due <= day() ? 'aujourd\'hui' : 'dans ' + span(c.due - day())}, ${c.lapses} oubli${c.lapses > 1 ? 's' : ''}.</p>` : ''}<div class="row wrap" style="margin-top:14px">${sayBtn(e.w)}${report(e)}<span class="spacer"></span>${s === '' || s === 'known' ? '<button class="btn primary" id="x-wish">Apprendre ce mot</button>' : ''}${s === '' || s === 'wish' ? '<button class="btn" id="x-known">Je le connais</button>' : ''}</div>`);
      const put = (from, to) => { if (has(S.peek(from, {}), e.w)) S.update(from, {}, (o) => { delete o[e.w]; return o; }); S.update(to, {}, (o) => { o[e.w] = day(); return o; }); m.close(); draw(); };
      const w = m.el.querySelector('#x-wish'), k = m.el.querySelector('#x-known');
      if (w) w.onclick = () => { put('known', 'wish'); App.toast('Ajouté en tête de vos prochaines séances'); }; if (k) k.onclick = () => put('wish', 'known');
    };
    draw();
  }

  /* ---------- Page ---------- */
  const VIEWS = { today: renderToday, test: renderTest, progress: renderProgress, explore: renderExplore };
  function show(id) { tab = id; if (view && view.isConnected) render(view); }
  function render(el, params) {
    if (params && params[0] && has(VIEWS, params[0])) tab = params[0];
    view = el; keys = null;
    el.innerHTML = `<div class="page-head"><div><h1>Vocabulaire anglais</h1><div class="sub">Du mot reconnu au mot employé</div></div></div>
      <div class="tabs">${TABS.map(([a, b]) => `<button data-t="${a}" class="${a === tab ? 'on' : ''}"${a === tab ? ' aria-current="true"' : ''}>${b}</button>`).join('')}</div><div id="v-body" class="vc"></div>`;
    el.querySelector('.tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) show(b.dataset.t); };
    const body = el.querySelector('#v-body');
    body.addEventListener('click', (e) => { const b = e.target.closest('[data-say]'); if (b) App.speak(b.dataset.say, 'en-GB'); });
    if (ready()) return VIEWS[tab](body);
    body.innerHTML = '<div class="card empty" role="status">Chargement des mots…</div>';
    App.need('vocab').then((ok) => {
      if (!body.isConnected) return;
      if (ok && ready()) return VIEWS[tab](body);
      body.innerHTML = '<div class="card empty"><p>La liste de mots n\'a pas pu être chargée. Vérifiez la connexion : elle reste ensuite disponible hors ligne.</p><button class="btn" id="v-retry">Réessayer</button></div>';
      body.querySelector('#v-retry').onclick = () => render(el);
    });
  }

  App.registerModule({
    id: 'vocab', title: 'Vocabulaire anglais', short: 'Vocabulaire', icon: 'text', color: '#2f5d8a', order: 21, widgetSize: 'sm',
    render,
    destroy() { keys = null; },
    widget(el) {
      const c = counts(), l = logOf(date()), t = lastTest();
      el.innerHTML = `<div class="stats"><div class="stat"><b>${fr(c.due)}</b><span>à réviser</span></div><div class="stat"><b>${l.n} / ${prefs().goal}</b><span>nouveaux</span></div></div>
        ${t ? `<p class="small muted" style="margin:10px 0 0">Vocabulaire estimé : ${fr(t.est)} ± ${fr(t.margin)}</p>` : ''}<div class="row" style="margin-top:14px"><a class="btn sm" href="#/vocab/${t ? 'today' : 'test'}">${t ? 'Séance' : 'Test de niveau'}</a></div>`;
    },
    widgetData() { const c = counts(), t = lastTest(); return { due: c.due, learnedToday: logOf(date()).n, estimate: t ? t.est : null }; },
  });
  App.vocab = { ready, entry, find, options, mask, frHint, gloss, pickNew, buildQueue, counts, getRun, startRank, size: () => LINES ? LINES.length : 0 }; // utilisé par tests/
})();
