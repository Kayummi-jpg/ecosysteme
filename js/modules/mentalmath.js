/* Module : Calcul mental
   - Partie chronométrée inspirée de zetamac : 4 opérations, plages réglables,
     validation automatique dès que la bonne réponse est tapée.
   - Techniques de calcul rapide, chacune avec explication + entraînement ciblé.
   - Statistiques : scores, temps moyen par opération, progression. */
(function () {
  const S = App.store('math');
  const ZETAMAC = {
    duration: 120,
    add: { on: true, a1: 2, a2: 100, b1: 2, b2: 100 },
    sub: { on: true },  // addition inversée
    mul: { on: true, a1: 2, a2: 12, b1: 2, b2: 100 },
    div: { on: true },  // multiplication inversée
  };
  const PRESETS = {
    'Zetamac (défaut)': ZETAMAC,
    'Débutant': { duration: 60, add: { on: true, a1: 2, a2: 20, b1: 2, b2: 20 }, sub: { on: true }, mul: { on: true, a1: 2, a2: 10, b1: 2, b2: 10 }, div: { on: false } },
    'Tables seulement': { duration: 60, add: { on: false, a1: 2, a2: 100, b1: 2, b2: 100 }, sub: { on: false }, mul: { on: true, a1: 2, a2: 12, b1: 2, b2: 12 }, div: { on: true } },
    'Difficile': { duration: 120, add: { on: true, a1: 10, a2: 999, b1: 10, b2: 999 }, sub: { on: true }, mul: { on: true, a1: 2, a2: 20, b1: 10, b2: 200 }, div: { on: true } },
  };
  const cfg = () => { const c = S.get('config', {}); const out = JSON.parse(JSON.stringify(ZETAMAC));
    Object.keys(c).forEach((k) => { if (c[k] != null) out[k] = c[k] && typeof c[k] === 'object' ? Object.assign({}, out[k], c[k]) : c[k]; }); return out; };
  const allGames = () => S.get('games', []).filter((g) => g && g.duration > 0 && Number.isFinite(g.score)); // sans les parties abîmées
  const SYM = { add: '+', sub: '−', mul: '×', div: '÷' };
  const NAME = { add: 'Addition', sub: 'Soustraction', mul: 'Multiplication', div: 'Division' };
  const R = App.rand;

  function generator(c) {
    const ops = ['add', 'sub', 'mul', 'div'].filter((o) => c[o].on);
    if (!ops.length) ops.push('add');
    return () => {
      const op = ops[R(0, ops.length - 1)];
      if (op === 'add' || op === 'sub') {
        const a = R(c.add.a1, c.add.a2), b = R(c.add.b1, c.add.b2);
        return op === 'add' ? { op, q: a + ' + ' + b, a: a + b } : { op, q: (a + b) + ' − ' + a, a: b };
      }
      const min = op === 'div' ? 1 : 0; // jamais « 0 ÷ 0 »
      const a = R(Math.max(min, c.mul.a1), Math.max(min, c.mul.a2)), b = R(c.mul.b1, c.mul.b2);
      return op === 'mul' ? { op, q: a + ' × ' + b, a: a * b } : { op, q: (a * b) + ' ÷ ' + a, a: b };
    };
  }

  /* ---------- Techniques ---------- */
  const T = [
    { id: 'ltr', lvl: 1, title: 'Additionner de gauche à droite', tip: 'Dizaines d\'abord, puis unités.',
      explain: 'À l\'école on additionne de droite à gauche avec des retenues. Mentalement, il est plus rapide de partir des <b>dizaines</b> : on obtient tout de suite l\'ordre de grandeur, puis on ajuste avec les unités.',
      steps: ['47 + 38', '40 + 30 = 70', '7 + 8 = 15', '70 + 15 = <b>85</b>'], gen: () => { const a = R(21, 99), b = R(21, 99); return { q: a + ' + ' + b, a: a + b }; } },
    { id: 'comp', lvl: 1, title: 'Soustraire par compensation', tip: 'Arrondir ce qu\'on retire, puis corriger.',
      explain: 'Pour retirer un nombre proche d\'une dizaine ronde, retirez la dizaine ronde puis <b>rendez</b> la différence. Retirer 48, c\'est retirer 50 et rajouter 2.',
      steps: ['83 − 48', '83 − 50 = 33', '33 + 2 = <b>35</b>'], gen: () => { const b = R(2, 9) * 10 - R(1, 3), a = b + R(5, 60); return { q: a + ' − ' + b, a: a - b }; } },
    { id: 'c100', lvl: 1, title: 'Compléments à 100 et 1000', tip: 'Chaque chiffre fait 9, le dernier fait 10.',
      explain: 'Pour 100 − x ou 1000 − x : chaque chiffre doit compléter à <b>9</b>, sauf le dernier non nul, qui complète à <b>10</b> (les zéros finaux restent). Indispensable pour rendre la monnaie et pour les soustractions.',
      steps: ['1000 − 368', '3→6, 6→3, 8→2', '= <b>632</b>'], gen: () => { const big = Math.random() < .5 ? 100 : 1000; const x = R(11, big - 11); return x % 10 === 0 ? { q: big + ' − ' + (x + 1), a: big - x - 1 } : { q: big + ' − ' + x, a: big - x }; } },
    { id: 'x5', lvl: 1, title: 'Multiplier par 5', tip: '× 10 puis ÷ 2.',
      explain: '5 = 10 ÷ 2. Multipliez par 10 (ajoutez un zéro) puis prenez la moitié. Si le nombre est pair, divisez-le par deux d\'abord puis ajoutez un zéro.',
      steps: ['68 × 5', '68 ÷ 2 = 34', '→ <b>340</b>'], gen: () => { const a = R(12, 398); return { q: a + ' × 5', a: a * 5 }; } },
    { id: 'x25', lvl: 2, title: 'Multiplier par 25', tip: '× 100 puis ÷ 4.',
      explain: '25 = 100 ÷ 4. Divisez le nombre par 4 (moitié de la moitié) puis ajoutez deux zéros.',
      steps: ['36 × 25', '36 ÷ 4 = 9', '→ <b>900</b>', '(si non divisible : 38 × 25 = 9,5 × 100 = 950)'], gen: () => { const a = R(4, 99); return { q: a + ' × 25', a: a * 25 }; } },
    { id: 'x11', lvl: 2, title: 'Multiplier par 11', tip: 'Écartez les chiffres, mettez leur somme au milieu.',
      explain: 'Pour un nombre à deux chiffres <i>ab</i> × 11 : écrivez <i>a</i>, puis <i>a+b</i>, puis <i>b</i>. Si <i>a+b</i> ≥ 10, reportez la retenue sur le premier chiffre.',
      steps: ['72 × 11', '7 _ 2 → 7+2 = 9', '<b>792</b>', '87 × 11 → 8 | 15 | 7 → <b>957</b>'], gen: () => { const a = R(12, 99); return { q: a + ' × 11', a: a * 11 }; } },
    { id: 'x9', lvl: 2, title: 'Multiplier par 9, 99, 999', tip: '× 10 (ou 100) moins le nombre.',
      explain: '9 = 10 − 1 et 99 = 100 − 1. Multipliez par 10 ou 100, puis retirez une fois le nombre.',
      steps: ['47 × 99', '4700 − 47', '= <b>4653</b>'], gen: () => { const m = Math.random() < .5 ? 9 : 99; const a = R(12, 99); return { q: a + ' × ' + m, a: a * m }; } },
    { id: 'sq5', lvl: 2, title: 'Carré d\'un nombre finissant par 5', tip: 'n × (n+1), puis collez 25.',
      explain: 'Pour (n5)² : multipliez <i>n</i> par son suivant <i>n+1</i>, puis écrivez <b>25</b> à la fin. Cela vient de (10n+5)² = 100·n(n+1) + 25.',
      steps: ['65²', '6 × 7 = 42', '→ <b>4225</b>'], gen: () => { const n = R(1, 11); return { q: (n * 10 + 5) + '²', a: (n * 10 + 5) ** 2 }; } },
    { id: 'sq50', lvl: 3, title: 'Carrés autour de 50', tip: '25 + écart, puis écart².',
      explain: 'Pour (50 + k)² : les deux premiers chiffres valent <b>25 + k</b>, les deux derniers valent <b>k²</b> (sur deux chiffres). Marche aussi pour 50 − k avec 25 − k.',
      steps: ['53²', '25 + 3 = 28', '3² = 09', '→ <b>2809</b>', '47² → 25 − 3 = 22 | 09 → <b>2209</b>'], gen: () => { const n = R(41, 59); return { q: n + '²', a: n * n }; } },
    { id: 'n100', lvl: 3, title: 'Multiplier deux nombres proches de 100', tip: 'Méthode dite « védique » (« Nikhilam »).',
      explain: 'Calculez l\'écart de chaque nombre à 100. Partie gauche : un nombre <b>moins l\'écart de l\'autre</b>. Partie droite : <b>produit des écarts</b> (sur deux chiffres ; au-delà de 99, reportez la retenue à gauche).',
      steps: ['97 × 94', 'écarts : 3 et 6', '97 − 6 = 91', '3 × 6 = 18', '→ <b>9118</b>'], gen: () => { const a = R(88, 99), b = R(88, 99); return { q: a + ' × ' + b, a: a * b }; } },
    { id: 'dsq', lvl: 3, title: 'Différence de deux carrés', tip: '(m − k)(m + k) = m² − k².',
      explain: 'Quand deux nombres sont symétriques autour d\'un nombre rond <i>m</i>, leur produit vaut <b>m² − k²</b>.',
      steps: ['47 × 53', 'autour de 50, écart 3', '2500 − 9 = <b>2491</b>'], gen: () => { const m = R(2, 9) * 10, k = R(1, 6); return { q: (m - k) + ' × ' + (m + k), a: (m - k) * (m + k) }; } },
    { id: 'half', lvl: 2, title: 'Doubler / diviser par deux', tip: 'Transformez le calcul en plus simple.',
      explain: 'Un produit ne change pas si on <b>double</b> un facteur et <b>divise par deux</b> l\'autre. Très utile avec 5, 15, 25, 35…',
      steps: ['16 × 35', '8 × 70', '= <b>560</b>'], gen: () => { const a = R(3, 12) * 2, b = [15, 25, 35, 45, 5][R(0, 4)]; return { q: a + ' × ' + b, a: a * b }; } },
    { id: 'dist', lvl: 1, title: 'Décomposer (distributivité)', tip: 'Dizaines × chiffre, unités × chiffre, on additionne.',
      explain: 'Pour un nombre à deux chiffres × un chiffre, multipliez séparément les dizaines et les unités, puis additionnez (de gauche à droite !).',
      steps: ['67 × 8', '60 × 8 = 480', '7 × 8 = 56', '480 + 56 = <b>536</b>'], gen: () => { const a = R(13, 99), b = R(3, 9); return { q: a + ' × ' + b, a: a * b }; } },
    { id: 'd5', lvl: 1, title: 'Diviser par 5', tip: '× 2 puis ÷ 10.',
      explain: 'Diviser par 5 revient à multiplier par 2 puis diviser par 10.',
      steps: ['435 ÷ 5', '435 × 2 = 870', '÷ 10 = <b>87</b>'], gen: () => { const k = R(11, 199); return { q: (k * 5) + ' ÷ 5', a: k }; } },
    { id: 'sq', lvl: 2, title: 'Mémoriser les carrés jusqu\'à 25', tip: 'Base de presque toutes les astuces.',
      explain: 'Connaître par cœur les carrés de 11 à 25 accélère énormément la multiplication (différence de carrés, vérifications…). Astuce : (n+1)² = n² + n + (n+1).',
      steps: ['16² = 256', '17² = 256 + 16 + 17 = <b>289</b>'], gen: () => { const n = R(11, 25); return { q: n + '²', a: n * n }; } },
    { id: 'x15', lvl: 2, title: 'Multiplier par 15', tip: 'Le nombre + sa moitié, × 10.',
      explain: '15 = 10 × 1,5. Ajoutez au nombre sa moitié, puis multipliez par 10.',
      steps: ['42 × 15', '42 + 21 = 63', '→ <b>630</b>'], gen: () => { const a = R(6, 60) * 2; return { q: a + ' × 15', a: a * 15 }; } },
  ];

  /* ---------- Moteur d'entraînement (partagé jeu / techniques) ---------- */
  let timer = null;
  function runDrill(box, opts) {
    // opts : { gen, duration?, count?, title, onEnd(result) }
    clearInterval(timer);
    let score = 0, cur = null, t0 = 0;
    const log = [];
    const started = Date.now();
    box.innerHTML = `<div class="card mm-stage">
      <div class="row" style="justify-content:space-between;max-width:520px;margin:0 auto 10px">
        <span class="mm-timer" id="mm-t">${opts.duration ? opts.duration + ' s' : '0/' + opts.count}</span>
        <span class="small muted">${App.esc(opts.title || '')}</span>
        <span class="mm-score">Score : <span id="mm-s">0</span></span></div>
      ${opts.duration ? '<div class="progress" style="max-width:520px;margin:0 auto 18px"><i id="mm-bar" style="width:100%"></i></div>' : ''}
      <div class="mm-problem" id="mm-q"></div>
      <input class="mm-input" id="mm-in" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Réponse">
      <div class="row" style="justify-content:center;margin-top:18px"><button class="btn ghost sm" id="mm-stop">Arrêter</button>${opts.count ? '<button class="btn ghost sm" id="mm-skip">Passer</button>' : ''}</div>
    </div>`;
    const $q = box.querySelector('#mm-q'), $in = box.querySelector('#mm-in'), $s = box.querySelector('#mm-s'), $t = box.querySelector('#mm-t');
    const nextQ = () => { cur = opts.gen(); t0 = performance.now(); $q.textContent = cur.q; $in.value = ''; };
    const finish = () => {
      clearInterval(timer); timer = null; $in.disabled = true;
      opts.onEnd({ score, log, seconds: (Date.now() - started) / 1000 });
    };
    $in.addEventListener('input', () => {
      if (!timer && opts.duration) return;
      const v = $in.value.replace(/[^0-9-]/g, '');
      if (v !== $in.value) $in.value = v;
      if (v !== '' && Number(v) === cur.a) {
        log.push({ op: cur.op, q: cur.q, ms: performance.now() - t0, ok: true });
        score++; $s.textContent = score;
        $in.classList.add('flash');
        if (opts.count && score >= opts.count) return finish();
        if (opts.count) $t.textContent = score + '/' + opts.count;
        nextQ();
      }
    });
    box.querySelector('#mm-stop').onclick = finish;
    const skip = box.querySelector('#mm-skip');
    if (skip) skip.onclick = () => { log.push({ op: cur.op, q: cur.q + ' = ' + cur.a, ms: performance.now() - t0, ok: false }); nextQ(); $in.focus(); };
    nextQ(); $in.focus();
    if (opts.duration) {
      const end = Date.now() + opts.duration * 1000;
      const bar = box.querySelector('#mm-bar');
      timer = setInterval(() => {
        const left = Math.max(0, end - Date.now());
        $t.textContent = Math.ceil(left / 1000) + ' s';
        bar.style.width = (left / (opts.duration * 1000) * 100) + '%';
        if (left <= 0) finish();
      }, 100);
    } else {
      timer = setInterval(() => { if (!document.body.contains($t)) clearInterval(timer); }, 1000);
    }
  }

  /* ---------- Graphique SVG simple ---------- */
  function lineChart(values, opts) {
    opts = opts || {};
    const W = 600, H = 160, P = 24;
    if (values.length < 2) return '<div class="small muted">Jouez au moins 2 parties pour voir la courbe.</div>';
    const max = Math.max(...values) * 1.1, min = Math.min(0, ...values);
    const x = (i) => P + i * (W - 2 * P) / (values.length - 1);
    const y = (v) => H - P - (v - min) / (max - min || 1) * (H - 2 * P);
    const pts = values.map((v, i) => x(i) + ',' + y(v)).join(' ');
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${App.esc(opts.label || 'Progression')}">
      <defs><linearGradient id="lg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".35"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
      <line x1="${P}" x2="${W - P}" y1="${H - P}" y2="${H - P}" stroke="var(--line)"/>
      <polygon points="${x(0)},${H - P} ${pts} ${x(values.length - 1)},${H - P}" fill="url(#lg)"/>
      <polyline points="${pts}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
      ${values.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" fill="var(--card)" stroke="var(--accent)" stroke-width="2"><title>${v}</title></circle>`).join('')}
      <text x="${W - P}" y="${y(values[values.length - 1]) - 8}" text-anchor="end" fill="var(--text)" font-size="12" font-weight="700">${values[values.length - 1]}</text>
    </svg>`;
  }

  /* ---------- Vues ---------- */
  let tab = 'play';
  function render(el, params) {
    if (params[0]) tab = params[0];
    el.innerHTML = `
      <div class="page-head"><div><h1>Calcul mental</h1><div class="sub">Rapidité et techniques · inspiré de zetamac</div></div></div>
      <div class="tabs">${[['play', 'Jouer'], ['tech', 'Techniques'], ['stats', 'Statistiques']].map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div id="mm-body"></div>`;
    el.querySelector('.tabs').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.t; clearInterval(timer); render(el, []); };
    const body = el.querySelector('#mm-body');
    if (tab === 'play') renderSetup(body);
    else if (tab === 'tech') renderTechniques(body);
    else renderStats(body);
  }

  function renderSetup(body) {
    const c = cfg();
    const games = allGames();
    const best = games.filter((g) => g.duration === c.duration).reduce((m, g) => Math.max(m, g.score), 0);
    const rangeInputs = (op) => `<div class="ranges">(<input type="number" data-r="${op}.a1" value="${c[op].a1}"> à <input type="number" data-r="${op}.a2" value="${c[op].a2}">) ${SYM[op]} (<input type="number" data-r="${op}.b1" value="${c[op].b1}"> à <input type="number" data-r="${op}.b2" value="${c[op].b2}">)</div>`;
    body.innerHTML = `
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr))">
        <section class="card">
          <h2 style="margin-bottom:6px">Opérations</h2>
          <div class="op-row"><input type="checkbox" data-on="add" ${c.add.on ? 'checked' : ''}><div><b>Addition</b>${rangeInputs('add')}</div></div>
          <div class="op-row"><input type="checkbox" data-on="sub" ${c.sub.on ? 'checked' : ''}><div><b>Soustraction</b><div class="ranges">Additions inversées</div></div></div>
          <div class="op-row"><input type="checkbox" data-on="mul" ${c.mul.on ? 'checked' : ''}><div><b>Multiplication</b>${rangeInputs('mul')}</div></div>
          <div class="op-row"><input type="checkbox" data-on="div" ${c.div.on ? 'checked' : ''}><div><b>Division</b><div class="ranges">Multiplications inversées</div></div></div>
        </section>
        <section class="card stack">
          <h2>Partie</h2>
          <label class="field"><span>Durée</span><select id="mm-dur">${[30, 60, 120, 300, 600].map((d) => `<option value="${d}" ${d === c.duration ? 'selected' : ''}>${d < 120 ? d + ' secondes' : d / 60 + ' minutes'}</option>`).join('')}</select></label>
          <label class="field"><span>Préréglage</span><select id="mm-preset"><option value="">— Choisir —</option>${Object.keys(PRESETS).map((k) => `<option>${k}</option>`).join('')}</select></label>
          <div class="stats"><div class="stat"><b>${best || '—'}</b><span>record (${c.duration} s)</span></div><div class="stat"><b>${games.length}</b><span>parties jouées</span></div></div>
          <button class="btn primary lg" id="mm-go">${App.icon('zap', 18)}Commencer</button>
          <p class="small muted">La réponse est validée automatiquement dès qu'elle est juste — inutile d'appuyer sur Entrée. Repères zetamac (2 min, réglages par défaut) : 40 = bon début, 55+ = très bon, 70+ = excellent.</p>
        </section>
      </div>`;
    const save = () => S.set('config', c);
    body.querySelectorAll('[data-on]').forEach((cb) => cb.onchange = () => { c[cb.dataset.on].on = cb.checked; save(); });
    body.querySelectorAll('[data-r]').forEach((inp) => inp.onchange = () => {
      const [op, k] = inp.dataset.r.split('.'); c[op][k] = Math.max(0, parseInt(inp.value, 10) || 0);
      if (c[op].a1 > c[op].a2) [c[op].a1, c[op].a2] = [c[op].a2, c[op].a1];
      if (c[op].b1 > c[op].b2) [c[op].b1, c[op].b2] = [c[op].b2, c[op].b1];
      save();
    });
    body.querySelector('#mm-dur').onchange = (e) => { c.duration = +e.target.value; save(); renderSetup(body); };
    body.querySelector('#mm-preset').onchange = (e) => { if (!e.target.value) return; S.set('config', PRESETS[e.target.value]); renderSetup(body); };
    body.querySelector('#mm-go').onclick = () => play(body, c);
  }

  function play(body, c) {
    runDrill(body, {
      gen: generator(c), duration: c.duration, title: 'Partie ' + c.duration + ' s',
      onEnd: ({ score, log }) => {
        const perOp = {};
        log.forEach((l) => { const p = perOp[l.op] = perOp[l.op] || { n: 0, ms: 0 }; p.n++; p.ms += l.ms; });
        const games = allGames();
        const prevBest = games.filter((g) => g.duration === c.duration).reduce((m, g) => Math.max(m, g.score), 0);
        games.push({ date: new Date().toISOString(), score, duration: c.duration, perOp, preset: JSON.stringify(c) === JSON.stringify(ZETAMAC) ? 'zetamac' : 'custom' });
        S.set('games', games.slice(-500));
        const slow = log.slice().sort((a, b) => b.ms - a.ms).slice(0, 5);
        body.innerHTML = `<div class="card" style="text-align:center;padding:30px">
          <div class="muted">Score</div><div style="font-size:72px;font-weight:800;line-height:1">${score}</div>
          ${score > prevBest && prevBest ? '<div class="chip" style="margin-top:10px;color:var(--warn)">🏆 Nouveau record !</div>' : ''}
          <div class="stats" style="margin:22px auto 0;max-width:560px">${Object.keys(perOp).map((op) => `<div class="stat"><b>${(perOp[op].ms / perOp[op].n / 1000).toFixed(1).replace('.', ',')} s</b><span>${NAME[op]} (${perOp[op].n})</span></div>`).join('')}</div>
          ${slow.length ? `<div style="margin-top:22px" class="small muted">Calculs les plus lents (à travailler) :</div><div class="row wrap" style="justify-content:center;margin-top:8px">${slow.map((s) => `<span class="chip mono">${App.esc(s.q)} · ${(s.ms / 1000).toFixed(1)} s</span>`).join('')}</div>` : ''}
          <div class="row" style="justify-content:center;margin-top:24px"><button class="btn primary" id="mm-again">Rejouer</button><button class="btn" id="mm-back">Réglages</button></div></div>`;
        body.querySelector('#mm-again').onclick = () => play(body, c);
        body.querySelector('#mm-back').onclick = () => renderSetup(body);
      },
    });
  }

  function renderTechniques(body) {
    const prog = S.get('tech', {});
    const lv = { 1: ['Essentiel', 'var(--ok)'], 2: ['Intermédiaire', 'var(--warn)'], 3: ['Avancé', 'var(--bad)'] };
    body.innerHTML = `<p class="muted" style="margin-top:0">Chaque technique : explication, exemple pas à pas, puis 15 calculs ciblés chronométrés. Votre meilleur temps est enregistré.</p>
      <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr))">${T.map((t) => `
      <div class="card tech-card" data-id="${t.id}">
        <div class="tech-lvl" style="color:${lv[t.lvl][1]}">${lv[t.lvl][0]}</div>
        <h3 style="margin:4px 0">${App.esc(t.title)}</h3><div class="small muted">${App.esc(t.tip)}</div>
        ${prog[t.id] ? `<div class="small" style="margin-top:10px">⏱ Record : <b>${(prog[t.id].best / 15).toFixed(1).replace('.', ',')} s</b> / calcul</div>` : ''}
      </div>`).join('')}</div>`;
    body.querySelectorAll('.tech-card').forEach((c) => c.onclick = () => openTech(body, T.find((t) => t.id === c.dataset.id)));
  }

  function openTech(body, t) {
    const prog = S.get('tech', {});
    const sample = t.gen();
    body.innerHTML = `<button class="btn ghost sm" id="t-back">${App.icon('left', 16)}Toutes les techniques</button>
      <div class="card stack" style="margin-top:12px;max-width:760px">
        <h2>${App.esc(t.title)}</h2>
        <div class="explain">${t.explain}</div>
        <div><b>Exemple</b><ol class="steps">${t.steps.map((s) => '<li class="mono-ex" style="background:none">' + s + '</li>').join('')}</ol></div>
        <div class="explain">Essayez : <b class="mono">${App.esc(sample.q)}</b> <button class="btn sm" id="t-reveal">Voir</button> <span id="t-ans" class="hidden mono">= ${sample.a}</span></div>
        <div class="row"><button class="btn primary" id="t-go">${App.icon('zap', 16)}S'entraîner (15 calculs)</button>
        ${prog[t.id] ? `<span class="small muted">Record : ${prog[t.id].best.toFixed(1).replace('.', ',')} s au total · ${prog[t.id].runs} essai(s)</span>` : ''}</div>
      </div>`;
    body.querySelector('#t-back').onclick = () => renderTechniques(body);
    body.querySelector('#t-reveal').onclick = () => body.querySelector('#t-ans').classList.remove('hidden');
    body.querySelector('#t-go').onclick = () => runDrill(body, {
      gen: () => Object.assign({ op: t.id }, t.gen()), count: 15, title: t.title,
      onEnd: ({ score, seconds }) => {
        if (score >= 15) S.update('tech', {}, (p) => { const cur = p[t.id] || { best: Infinity, runs: 0 }; p[t.id] = { best: Math.min(cur.best, seconds), runs: cur.runs + 1, last: seconds }; return p; });
        body.innerHTML = `<div class="card" style="text-align:center;padding:30px;max-width:600px">
          <h2>${App.esc(t.title)}</h2>
          <div style="font-size:56px;font-weight:800;margin-top:10px">${score >= 15 ? seconds.toFixed(1).replace('.', ',') + ' s' : score + '/15'}</div>
          <div class="muted">${score >= 15 ? 'soit ' + (seconds / 15).toFixed(1).replace('.', ',') + ' s par calcul' : 'Session interrompue'}</div>
          <div class="row" style="justify-content:center;margin-top:20px"><button class="btn primary" id="t-again">Recommencer</button><button class="btn" id="t-list">Techniques</button></div></div>`;
        body.querySelector('#t-again').onclick = () => openTech(body, t);
        body.querySelector('#t-list').onclick = () => renderTechniques(body);
      },
    });
  }

  function renderStats(body) {
    const games = allGames();
    if (!games.length) { body.innerHTML = '<div class="card empty">Aucune partie pour l\'instant. Lancez-vous !</div>'; return; }
    const durations = [...new Set(games.map((g) => g.duration))].sort((a, b) => a - b);
    let d = S.get('statsDuration', durations.includes(120) ? 120 : durations[0]);
    if (!durations.includes(d)) d = durations[0];
    const list = games.filter((g) => g.duration === d);
    const best = Math.max(...list.map((g) => g.score));
    const last10 = list.slice(-10); const avg = Math.round(last10.reduce((s, g) => s + g.score, 0) / last10.length);
    const ops = {};
    list.forEach((g) => Object.keys(g.perOp || {}).forEach((op) => { const o = ops[op] = ops[op] || { n: 0, ms: 0 }; o.n += g.perOp[op].n; o.ms += g.perOp[op].ms; }));
    const days = new Set(games.map((g) => App.dateKey(new Date(g.date))));
    let streak = 0; for (let i = 0; i < 3650; i++) { const k = new Date(); k.setDate(k.getDate() - i); if (days.has(App.dateKey(k))) streak++; else if (i > 0) break; }
    body.innerHTML = `
      <div class="seg" id="st-d" style="margin-bottom:14px">${durations.map((x) => `<button data-d="${x}" class="${x === d ? 'on' : ''}">${x} s</button>`).join('')}</div>
      <div class="card"><div class="stats">
        <div class="stat"><b>${best}</b><span>record</span></div>
        <div class="stat"><b>${avg}</b><span>moyenne (10 dernières)</span></div>
        <div class="stat"><b>${list.length}</b><span>parties</span></div>
        <div class="stat"><b>${streak}</b><span>jours d'affilée</span></div></div>
        <div class="curve-wrap" style="margin-top:16px">${lineChart(list.slice(-30).map((g) => g.score), { label: 'Scores des 30 dernières parties' })}</div></div>
      <div class="card" style="margin-top:16px"><h3>Temps moyen par opération</h3><div class="stats" style="margin-top:10px">
        ${Object.keys(ops).map((op) => `<div class="stat"><b>${(ops[op].ms / ops[op].n / 1000).toFixed(2).replace('.', ',')} s</b><span>${NAME[op]}</span></div>`).join('')}</div>
        <p class="small muted">L'opération la plus lente est celle à travailler en priorité dans l'onglet Techniques.</p></div>`;
    body.querySelector('#st-d').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; S.set('statsDuration', +b.dataset.d); renderStats(body); };
  }

  App.registerModule({
    id: 'math',
    title: 'Calcul mental',
    short: 'Calcul',
    icon: 'zap',
    color: '#b07a1c',
    order: 40,
    widgetSize: 'sm',
    render,
    destroy() { clearInterval(timer); },
    widget(el) {
      const games = allGames().filter((g) => g.duration === 120);
      const best = games.reduce((m, g) => Math.max(m, g.score), 0);
      el.innerHTML = `<div class="stats"><div class="stat"><b>${best || '—'}</b><span>record 2 min</span></div><div class="stat"><b>${games.length ? games[games.length - 1].score : '—'}</b><span>dernière partie</span></div></div>
        <div class="curve-wrap" style="margin:10px 0">${games.length > 1 ? lineChart(games.slice(-12).map((g) => g.score)) : '<div class="small muted">Votre courbe apparaîtra ici.</div>'}</div>
        <a class="btn primary sm" href="#/math/play">${App.icon('zap', 14)}Jouer</a> <a class="btn sm" href="#/math/tech">Techniques</a>`;
    },
    widgetData() {
      const games = allGames().filter((g) => g.duration === 120);
      return { best: games.reduce((m, g) => Math.max(m, g.score), 0), last: games.length ? games[games.length - 1].score : null };
    },
  });
})();
