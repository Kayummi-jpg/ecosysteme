/* Module : Géographie — drapeaux, formes, capitales, localisation, pour les 197 pays.
   - 6 types de questions : drapeau → pays, pays → drapeau, pays → capitale, capitale → pays, forme → pays, carte → pays
   - Révision intelligente (FSRS) : chaque couple (pays, type) est une carte avec sa courbe d'oubli ;
     les distracteurs viennent du même continent (plus exigeant, donc plus formateur)
   - Contre-la-montre (60 s), Atlas consultable, progression par continent
   Données : data/countries.js · Drapeaux : flagcdn.com · Formes : world-atlas (Natural Earth, domaine public)
   Les fichiers distants sont gardés hors-ligne par le service worker après le premier chargement. */
(function () {
  const S = App.store('geo');
  const ATLAS_URL = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json';
  const flagUrl = (iso) => 'https://flagcdn.com/' + iso + '.svg';
  const C = () => window.ECO_COUNTRIES || [];
  const byIso = (iso) => C().find((c) => c[0] === iso);
  const CONTS = ['Europe', 'Afrique', 'Asie', 'Amérique du Nord', 'Amérique du Sud', 'Océanie'];
  const MODES = {
    flag: { n: 'Drapeau → pays', short: 'Drapeaux', icon: 'image' },
    flagpick: { n: 'Pays → drapeau', short: 'Choisir le drapeau', icon: 'cards' },
    capital: { n: 'Pays → capitale', short: 'Capitales', icon: 'target' },
    capname: { n: 'Capitale → pays', short: 'Capitale inverse', icon: 'repeat' },
    shape: { n: 'Forme → pays', short: 'Formes', icon: 'layers' },
    map: { n: 'Carte → pays', short: 'Localiser', icon: 'globe' },
    money: { n: 'Pays → monnaie', short: 'Monnaies', icon: 'cards' },
    lang: { n: 'Pays → langue officielle', short: 'Langues', icon: 'text' },
    border: { n: 'Pays voisins', short: 'Voisins', icon: 'layers' },
    pop: { n: 'Pays le plus peuplé', short: 'Population', icon: 'chart' },
  };
  /* Lieux (data/geo-data.js) : fleuves, montagnes, villes… Une carte par lieu : geo:pl:<type>:<nom> */
  const PT = {
    riv: ['Fleuves et rivières', 'Quel pays ce cours d\'eau traverse-t-il ?', (v) => nf(v) + ' km de long'],
    mon: ['Montagnes et volcans', 'Dans quel pays se trouve ce sommet ?', (v) => nf(v) + ' m d\'altitude'],
    lac: ['Lacs', 'Quel pays borde ce lac ?', (v) => nf(v) + ' km²'],
    isl: ['Îles', 'À quel pays appartient cette île ?', (v) => nf(v) + ' km²'],
    vil: ['Grandes villes', 'Dans quel pays se trouve cette ville ?', (v) => nf(v) + ' habitants'],
    une: ['Patrimoine mondial', 'Dans quel pays se trouve ce site ?', () => 'inscrit au patrimoine mondial de l\'UNESCO'],
  };
  const nf = (n) => Number(n).toLocaleString('fr-FR');
  const G = () => window.ECO_GEO || { info: {}, places: [] };
  const inf = (iso) => G().info[iso];
  const placeId = (p) => 'geo:pl:' + p[0] + ':' + p[1];
  const VIEW = { // fenêtres de carte par continent [lonMin, lonMax, latMax, latMin]
    'Europe': [-25, 45, 71, 34], 'Afrique': [-20, 55, 38, -36], 'Asie': [25, 150, 56, -12],
    'Amérique du Nord': [-170, -52, 74, 6], 'Amérique du Sud': [-85, -32, 14, -57], 'Océanie': [110, 210, 4, -50],
  };
  const cards = () => S.get('cards', {});
  const prefs = () => Object.assign({ modes: ['flag', 'capital', 'shape', 'map'], conts: CONTS.slice(), newPer: 10 }, S.get('prefs', {}));
  const capMain = (c) => c[3].split('|')[0];

  /* ================= Données cartographiques ================= */
  let atlas = null, atlasP = null;
  function loadAtlas() {
    if (atlas) return Promise.resolve(atlas);
    if (atlasP) return atlasP;
    atlasP = fetch(ATLAS_URL).then((r) => r.json()).then((j) => {
      const [sx, sy] = j.transform.scale, [tx, ty] = j.transform.translate;
      const arcs = j.arcs.map((a) => { let x = 0, y = 0; return a.map((p) => { x += p[0]; y += p[1]; return [x * sx + tx, y * sy + ty]; }); });
      const arc = (i) => i >= 0 ? arcs[i] : arcs[~i].slice().reverse();
      const ring = (ids) => { const pts = []; ids.forEach((i, k) => { const a = arc(i); for (let m = k ? 1 : 0; m < a.length; m++) pts.push(a[m]); }); return pts; };
      const num2iso = {}; C().forEach((c) => { if (c[1]) num2iso[c[1]] = c[0]; });
      const polys = {}; const all = [];
      j.objects.countries.geometries.forEach((g) => {
        if (!g.arcs) return;
        const ps = g.type === 'Polygon' ? [g.arcs.map(ring)] : g.arcs.map((p) => p.map(ring));
        all.push(ps);
        let iso = g.id ? num2iso[g.id] : null;
        if (g.id === '036' && g.properties.name !== 'Australia') iso = null;
        if (!g.id && g.properties.name === 'Kosovo') iso = 'xk';
        if (iso) polys[iso] = ps;
      });
      atlas = { polys, all, world: null };
      return atlas;
    }).catch((e) => { atlasP = null; throw e; });
    return atlasP;
  }
  const ringArea = (r) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return Math.abs(a / 2); };
  const bbox = (pts) => { let a = 180, b = -180, c = 90, d = -90; pts.forEach(([x, y]) => { if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y; }); return [a, b, c, d]; };
  function unwrap(ps) { // pays à cheval sur l'antiméridien (Russie, Fidji, États-Unis…)
    let lo = false, hi = false; ps.forEach((p) => p[0].forEach(([x]) => { if (x < -150) lo = true; if (x > 150) hi = true; }));
    return lo && hi ? ps.map((p) => p.map((r) => r.map(([x, y]) => [x < 0 ? x + 360 : x, y]))) : ps;
  }
  /** Garde le territoire principal (sans les îles lointaines : Alaska, Guyane…) */
  function mainParts(ps) {
    ps = unwrap(ps);
    const info = ps.map((p) => { const b = bbox(p[0]); return { p, area: ringArea(p[0]), cx: (b[0] + b[1]) / 2, cy: (b[2] + b[3]) / 2 }; });
    const L = info.reduce((m, x) => x.area > m.area ? x : m, info[0]);
    const k = Math.cos(L.cy * Math.PI / 180);
    return info.filter((x) => { const d = Math.hypot((x.cx - L.cx) * k, x.cy - L.cy); return d < 12 || (x.area >= 0.15 * L.area && d < 35); }).map((x) => x.p);
  }
  function pathOf(ps, proj, tol) {
    let s = '';
    ps.forEach((p) => p.forEach((r) => {
      let lx = null, ly = null, first = true;
      let px = null; r.forEach((pt) => { const jump = px != null && Math.abs(pt[0] - px) > 180; px = pt[0]; const [x, y] = proj(pt); if (!first && !jump && Math.abs(x - lx) + Math.abs(y - ly) < tol) return; s += (first || jump ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1); lx = x; ly = y; first = false; });
      s += 'Z';
    }));
    return s;
  }
  function shapeSvg(iso, color) {
    const ps0 = atlas && atlas.polys[iso]; if (!ps0) return '<div class="geo-noshape small muted">Forme indisponible pour ce pays (trop petit pour la carte).</div>';
    const ps = mainParts(ps0);
    const pts = []; ps.forEach((p) => p[0].forEach((x) => pts.push(x)));
    const [a, b, c, d] = bbox(pts); const k = Math.cos(((c + d) / 2) * Math.PI / 180);
    const W = 300, H = 220, pad = 12; const w = (b - a) * k || 1, h = (d - c) || 1; const s = Math.min((W - 2 * pad) / w, (H - 2 * pad) / h);
    const ox = (W - w * s) / 2, oy = (H - h * s) / 2;
    const path = pathOf(ps, ([x, y]) => [ox + (x - a) * k * s, oy + (d - y) * s], 0.6);
    return `<svg class="geo-shape" viewBox="0 0 ${W} ${H}"><path d="${path}" fill="${color || 'var(--text)'}" fill-rule="evenodd"/></svg>`;
  }
  function worldPath() {
    if (atlas.world) return atlas.world;
    atlas.world = atlas.all.map((ps) => pathOf(ps, ([x, y]) => [x, -y], 0.25)).join('');
    return atlas.world;
  }
  function mapSvg(iso, cont) {
    if (!atlas) return '';
    const v = VIEW[cont] || [-180, 180, 84, -58];
    const target = atlas.polys[iso];
    const wp = worldPath();
    let tp = '', marker = '';
    if (target) {
      const vc = (v[0] + v[1]) / 2; const tw = unwrap(target); const tb = []; tw.forEach((p) => p[0].forEach((x) => tb.push(x))); const tcx = (bbox(tb)[0] + bbox(tb)[1]) / 2; const shift = Math.round((vc - tcx) / 360) * 360;
      tp = pathOf(tw, ([x, y]) => [x + shift, -y], 0.05);
      const m = mainParts(target); const pts = []; m.forEach((p) => p[0].forEach((x) => pts.push(x)));
      const [a, b, c, d] = bbox(pts); const size = Math.max(b - a, d - c);
      let cx = (a + b) / 2; cx += Math.round((vc - cx) / 360) * 360;
      if (size < 3) marker = `<circle cx="${cx.toFixed(2)}" cy="${(-(c + d) / 2).toFixed(2)}" r="${Math.max(1.6, (v[1] - v[0]) / 45)}" class="geo-marker"/>`;
    }
    const twice = v[1] > 180; // Océanie : on répète la carte décalée de 360°
    const g = (t) => `<g transform="translate(${t} 0)"><path d="${wp}" class="geo-land"/>${tp ? `<path d="${tp}" class="geo-target"/>` : ''}</g>`;
    return `<svg class="geo-map" viewBox="${v[0]} ${-v[2]} ${v[1] - v[0]} ${v[2] - v[3]}" preserveAspectRatio="xMidYMid meet">${g(0)}${twice ? g(360) : ''}${marker}</svg>`;
  }

  /* ================= Questions ================= */
  const pool = (conts) => C().filter((c) => conts.includes(c[4]));
  function distractors(c, n, mode) {
    const I = G().info;
    if (mode === 'money' || mode === 'lang') { // réponses toutes différentes, et aucune partie commune avec la bonne
      const k = mode === 'money' ? 2 : 3; const seen = [I[c[0]][k]]; const share = (a, b) => a.split(', ').some((x) => b.split(', ').includes(x));
      return App.shuffle(C()).sort((a, b) => (a[4] === c[4] ? 0 : 1) - (b[4] === c[4] ? 0 : 1)).filter((x) => { const v = I[x[0]] && I[x[0]][k]; if (!v || seen.some((s) => share(s, v))) return false; seen.push(v); return true; }).slice(0, n);
    }
    if (mode === 'border') return App.shuffle(C().filter((x) => x !== c && !I[c[0]][4].includes(x[0]))).sort((a, b) => (a[4] === c[4] ? 0 : 1) - (b[4] === c[4] ? 0 : 1)).slice(0, n);
    if (mode === 'pop') return App.shuffle(C().filter((x) => x !== c && I[x[0]] && I[x[0]][0] < I[c[0]][0] * 0.75)).sort((a, b) => (a[4] === c[4] ? 0 : 1) - (b[4] === c[4] ? 0 : 1)).slice(0, n);
    const same = C().filter((x) => x !== c && x[4] === c[4] && (mode !== 'shape' && mode !== 'map' || !atlas || atlas.polys[x[0]]));
    const other = C().filter((x) => x !== c && x[4] !== c[4]);
    const pick = App.shuffle(same).slice(0, n);
    return pick.length < n ? pick.concat(App.shuffle(other).slice(0, n - pick.length)) : pick;
  }
  const lev = (a, b) => { const m = a.length, n = b.length; const d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; };
  function checkCapital(c, input) {
    const v = App.normalize(input); if (!v) return 'empty';
    const alts = c[3].split('|').map(App.normalize);
    if (alts.includes(v)) return 'exact';
    if (alts.some((a) => a.length >= 5 && lev(a, v) <= 1)) return 'close';
    return 'wrong';
  }

  /* ================= Session ================= */
  function buildQueue(opts) {
    const now = Date.now(); const cs = cards(); const p = prefs();
    if (opts.places) {
      const all = G().places.filter((q) => opts.places.includes(q[0]) && q[2].some((i) => { const c = byIso(i); return c && opts.conts.includes(c[4]); })).map((q) => ({ c: byIso(q[2].find((i) => { const c = byIso(i); return c && opts.conts.includes(c[4]); })), m: 'place', pl: q, id: placeId(q) }));
      const due = all.filter((q) => cs[q.id] && cs[q.id].due <= now).sort((a, b) => FSRS.currentR(cs[a.id], now) - FSRS.currentR(cs[b.id], now));
      // les plus importants d'abord (les listes sont triées par taille), un peu mélangés entre types
      const by = {}; all.filter((q) => !cs[q.id]).forEach((q) => (by[q.pl[0]] = by[q.pl[0]] || []).push(q));
      const fresh = []; while (fresh.length < p.newPer && Object.values(by).some((l) => l.length)) App.shuffle(Object.values(by)).forEach((l) => { if (l.length && fresh.length < p.newPer) fresh.push(l.splice(Math.floor(Math.random() * Math.min(12, l.length)), 1)[0]); });
      return App.shuffle(due.slice(0, 40).concat(fresh));
    }
    const modes = opts.modes, list = pool(opts.conts);
    const all = []; list.forEach((c) => modes.forEach((m) => { if ((m === 'shape' || m === 'map') && !c[1] && c[0] !== 'xk') return; if ((m === 'shape' || m === 'map') && atlas && !atlas.polys[c[0]]) return; const x = inf(c[0]); if (/^(money|lang|border|pop)$/.test(m) && (!x || (m === 'money' && !x[2]) || (m === 'lang' && !x[3]) || (m === 'border' && !x[4].length) || (m === 'pop' && x[0] < 3e6))) return; all.push({ c, m, id: 'geo:' + m + ':' + c[0] }); }));
    if (opts.kind === 'free' || opts.kind === 'timed') return App.shuffle(all).slice(0, opts.kind === 'timed' ? 80 : opts.n || 20);
    const due = all.filter((q) => cs[q.id] && cs[q.id].due <= now).sort((a, b) => FSRS.currentR(cs[a.id], now) - FSRS.currentR(cs[b.id], now));
    const fresh = App.shuffle(all.filter((q) => !cs[q.id])).slice(0, opts.newN != null ? opts.newN : p.newPer);
    return App.shuffle(due.slice(0, 40).concat(fresh));
  }

  const infoLine = (c, m) => { const x = inf(c[0]); if (!x) return ''; return `<div class="small">${m === 'border' ? 'Voisins : ' + (x[4].map(byIso).filter(Boolean).map((y) => App.esc(y[2])).join(', ') || 'aucun') : m === 'lang' ? 'Langues : ' + App.esc(x[3]) : m === 'money' ? 'Monnaie : ' + App.esc(x[2]) : nf(x[0]) + ' habitants'}</div>`; };
  function runSession(el, opts, onEnd) {
    if (!atlas && opts.modes.some((m) => m === 'shape' || m === 'map')) {
      el.innerHTML = '<div class="card empty">Chargement de la carte du monde…</div>';
      loadAtlas().then(() => { if (el.isConnected) runSession(el, opts, onEnd); }).catch(() => {
        if (!el.isConnected) return;
        const rest = opts.modes.filter((m) => m !== 'shape' && m !== 'map');
        el.innerHTML = `<div class="card empty">Impossible de charger la carte (hors-ligne ?). Elle sera gardée après une première connexion.<div class="row" style="justify-content:center;gap:8px;margin-top:12px"><button class="btn" id="gq-back">Retour</button>${rest.length ? '<button class="btn primary" id="gq-nomap">Continuer sans formes ni cartes</button>' : ''}</div></div>`;
        el.querySelector('#gq-back').onclick = onEnd;
        const nm = el.querySelector('#gq-nomap'); if (nm) nm.onclick = () => runSession(el, Object.assign({}, opts, { modes: rest }), onEnd);
      });
      return;
    }
    let queue = buildQueue(opts);
    if (!queue.length) { el.innerHTML = `<div class="card empty"><div class="big-mark">${App.icon('check', 24)}</div>Rien à réviser pour ces réglages. Revenez plus tard, ou lancez une partie libre.<div style="margin-top:14px"><button class="btn" id="gq-back">Retour</button></div></div>`; el.querySelector('#gq-back').onclick = onEnd; return; }
    const timed = opts.kind === 'timed'; const endAt = timed ? Date.now() + 60000 : 0;
    let i = 0, ok = 0, done = 0, t0 = Date.now(), streak = 0, best = 0, timer = null, next = null, answered = false;
    const total = queue.length;
    const finish = () => {
      clearInterval(timer); clearTimeout(next); keyOff();
      if (timed) { const rec = S.get('best', 0); if (ok > rec) S.set('best', ok); }
      S.update('stats', {}, (s) => { const k = App.dateKey(); const d = s[k] || [0, 0]; return Object.assign({}, s, { [k]: [d[0] + done, d[1] + ok] }); });
      el.innerHTML = `<div class="card" style="text-align:center;padding:30px 20px"><div class="big-mark">${App.icon(timed ? 'timer' : 'check', 24)}</div>
        <h2 style="margin-bottom:6px">${timed ? ok + ' bonne(s) réponse(s) en 60 s' : 'Séance terminée'}</h2>
        <p class="muted">${ok} / ${done} juste(s) · meilleure série : ${best}${timed ? ' · record : ' + Math.max(ok, S.get('best', 0)) : ''}</p>
        <div class="row" style="justify-content:center;gap:10px;margin-top:16px"><button class="btn" id="gq-end">Retour</button><button class="btn primary" id="gq-again">Rejouer</button></div></div>`;
      el.querySelector('#gq-end').onclick = onEnd;
      el.querySelector('#gq-again').onclick = () => runSession(el, opts, onEnd);
    };
    let keyFn = null; const keyOff = () => { if (keyFn) document.removeEventListener('keydown', keyFn); keyFn = null; };
    const grade = (q, g) => {
      if (opts.kind !== 'srs') return;
      const now = Date.now(); const c = cards()[q.id];
      const upd = FSRS.review(c || FSRS.newCard(q.id), g, now, 0.9);
      S.update('cards', {}, (cs) => Object.assign({}, cs, { [q.id]: upd }));
      if (g === 1) queue.splice(Math.min(queue.length, i + 4), 0, q); // l'erreur revient un peu plus loin
    };
    const show = () => {
      if (timed && Date.now() >= endAt) return finish();
      if (i >= queue.length) { if (timed) { queue = queue.concat(buildQueue(opts)); } else return finish(); }
      const q = queue[i]; const c = q.c; answered = false; t0 = Date.now();
      const typed = q.m === 'capital' && (opts.kind === 'srs' && cards()[q.id] && cards()[q.id].S >= 5);
      let prompt = '', answers = [], correctIdx = 0;
      const opt4 = () => { const ds = distractors(c, 3, q.m); const arr = App.shuffle([c].concat(ds)); correctIdx = arr.indexOf(c); return arr; };
      if (q.m === 'flag') { prompt = `<img class="geo-flag big" src="${flagUrl(c[0])}" alt="Drapeau">`; answers = opt4().map((x) => x[2]); }
      else if (q.m === 'flagpick') { prompt = `<div class="geo-ask">${App.esc(c[2])}</div><div class="small muted">Quel est son drapeau ?</div>`; answers = opt4().map((x) => `<img class="geo-flag" src="${flagUrl(x[0])}" alt="">`); }
      else if (q.m === 'capital') { prompt = `<div class="small muted">Quelle est la capitale de</div><div class="geo-ask">${App.esc(c[2])} ?</div>`; if (!typed) answers = opt4().map((x) => App.esc(capMain(x))); }
      else if (q.m === 'capname') { prompt = `<div class="small muted">De quel pays est-ce la capitale ?</div><div class="geo-ask">${App.esc(capMain(c))}</div>`; answers = opt4().map((x) => App.esc(x[2])); }
      else if (q.m === 'shape') { prompt = `<div class="geo-shape-box">${shapeSvg(c[0])}</div>`; answers = opt4().map((x) => App.esc(x[2])); }
      else if (q.m === 'money') { prompt = `<div class="small muted">Quelle est la monnaie de</div><div class="geo-ask">${App.esc(c[2])} ?</div>`; answers = opt4().map((x) => App.esc(inf(x[0])[2])); }
      else if (q.m === 'lang') { prompt = `<div class="small muted">Langue(s) officielle(s) de</div><div class="geo-ask">${App.esc(c[2])} ?</div>`; answers = opt4().map((x) => App.esc(inf(x[0])[3])); }
      else if (q.m === 'border') { const good = byIso(App.shuffle(inf(c[0])[4].filter(byIso))[0]); const arr = App.shuffle([good].concat(distractors(c, 3, 'border'))); correctIdx = arr.indexOf(good); prompt = `<div class="small muted">Quel pays a une frontière terrestre avec</div><div class="geo-ask">${App.esc(c[2])} ?</div>`; answers = arr.map((x) => App.esc(x[2])); }
      else if (q.m === 'pop') { prompt = '<div class="geo-ask">Lequel est le plus peuplé ?</div>'; answers = opt4().map((x) => App.esc(x[2])); }
      else if (q.m === 'place') { const near = new Set(q.pl[2]); q.pl[2].forEach((i) => (inf(i) ? inf(i)[4] : []).forEach((x) => near.add(x))); const ds = App.shuffle(C().filter((x) => !near.has(x[0]))).sort((a, b) => (a[4] === c[4] ? 0 : 1) - (b[4] === c[4] ? 0 : 1)).slice(0, 3); const arr = App.shuffle([c].concat(ds)); correctIdx = arr.indexOf(c); prompt = `<div class="small muted">${PT[q.pl[0]][1]}</div><div class="geo-ask">${App.esc(q.pl[1].charAt(0).toUpperCase() + q.pl[1].slice(1))}</div>`; answers = arr.map((x) => App.esc(x[2])); }
      else { prompt = `<div class="geo-map-box">${mapSvg(c[0], c[4])}</div>`; answers = opt4().map((x) => App.esc(x[2])); }
      const prog = timed ? `<span class="geo-timer" id="gq-t">60</span>` : `<span class="small faint">${Math.min(i + 1, queue.length)} / ${queue.length}</span>`;
      el.innerHTML = `<div class="geo-top"><button class="icon-btn" id="gq-x" aria-label="Quitter">${App.icon('x')}</button><div class="progress" style="flex:1"><i style="width:${timed ? 100 : (i / Math.max(queue.length, 1)) * 100}%" id="gq-bar"></i></div>${prog}<span class="small" style="min-width:40px;text-align:right">${streak ? App.icon('flame', 13) + streak : ''}</span></div>
        <div class="card geo-q"><div class="small faint geo-mode">${q.m === 'place' ? PT[q.pl[0]][0] : MODES[q.m].n} · ${c[4]}</div><div class="geo-prompt">${prompt}</div>
        ${typed ? `<div class="geo-type"><input type="text" id="gq-in" placeholder="Tapez la capitale…" autocomplete="off" autocapitalize="off"><button class="btn primary" id="gq-ok">Valider</button></div><button class="btn sm ghost" id="gq-idk" style="margin-top:8px">Je ne sais pas</button>`
          : `<div class="geo-opts ${q.m === 'flagpick' ? 'flags' : ''}">${answers.map((a, k) => `<button class="quiz-opt" data-k="${k}"><span class="kbd">${k + 1}</span>${a}</button>`).join('')}</div>`}
        <div id="gq-fb"></div></div>`;
      el.querySelector('#gq-x').onclick = () => { clearInterval(timer); clearTimeout(next); keyOff(); done ? finish() : onEnd(); };
      const feedback = (good, note) => {
        answered = true; done++; if (good) { ok++; streak++; best = Math.max(best, streak); } else streak = 0;
        const ms = Date.now() - t0;
        grade(q, good ? (ms < 4000 && note !== 'close' ? 3 : 2) : 1);
        const extra = `<div class="geo-fb-row"><img class="geo-flag sm" src="${flagUrl(c[0])}" alt=""><div><b>${App.esc(c[2])}</b> · capitale : ${App.esc(capMain(c))}${q.pl ? `<div class="small">${App.esc(q.pl[1])} : ${PT[q.pl[0]][2](q.pl[3])}${q.pl[2].length > 1 ? ' · ' + q.pl[2].map(byIso).filter(Boolean).map((x) => App.esc(x[2])).join(', ') : ''}</div>` : infoLine(c, q.m)}${c[5] && !q.pl ? `<div class="small muted">${App.esc(c[5])}</div>` : ''}</div></div>${App.reportBtn('Géographie', q.id, q.pl ? q.pl[1] + ' : ' + q.pl[2].join(', ') : c[2] + ' (' + MODES[q.m].n + ')' + (inf(c[0]) ? ' · ' + inf(c[0]).slice(0, 5).join(' | ') : ''))}`;
        const fb = el.querySelector('#gq-fb');
        fb.innerHTML = `<div class="geo-fb ${good ? 'ok' : 'ko'}">${good ? (note === 'close' ? 'Presque : attention à l\'orthographe.' : 'Exact !') : 'Raté.'}${extra}${timed ? '' : `<button class="btn primary sm" id="gq-next" style="margin-top:10px">Continuer <span class="kbd">Entrée</span></button>`}</div>`;
        if (timed) next = setTimeout(() => { i++; show(); }, good ? 450 : 1300);
        else { el.querySelector('#gq-next').onclick = () => { i++; show(); }; el.querySelector('#gq-next').focus(); }
      };
      if (typed) {
        const inp = el.querySelector('#gq-in'); setTimeout(() => inp.focus(), 30);
        const submit = () => { if (answered) return; const r = checkCapital(c, inp.value); if (r === 'empty') return; inp.disabled = true; feedback(r !== 'wrong', r); };
        el.querySelector('#gq-ok').onclick = submit;
        inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); submit(); } };
        el.querySelector('#gq-idk').onclick = () => { if (!answered) { inp.disabled = true; feedback(false); } };
      } else {
        el.querySelectorAll('.quiz-opt').forEach((b) => b.onclick = () => {
          if (answered) return; const k = +b.dataset.k; const good = k === correctIdx;
          b.classList.add(good ? 'right' : 'wrong'); if (!good) el.querySelector(`.quiz-opt[data-k="${correctIdx}"]`).classList.add('right');
          el.querySelectorAll('.quiz-opt').forEach((x) => x.disabled = true);
          feedback(good);
        });
      }
    };
    keyFn = (e) => {
      if (!el.isConnected) return keyOff();
      if (/INPUT|TEXTAREA/.test(e.target.tagName) || document.querySelector('.modal-wrap')) return;
      if (!answered && /^[1-4]$/.test(e.key)) { const b = el.querySelector(`.quiz-opt[data-k="${+e.key - 1}"]`); if (b) b.click(); }
      else if (answered && e.key === 'Enter') { const n = el.querySelector('#gq-next'); if (n) n.click(); }
    };
    document.addEventListener('keydown', keyFn);
    const start = () => {
      show();
      if (timed) timer = setInterval(() => { if (!el.isConnected) { if (done) finish(); else { clearInterval(timer); keyOff(); } return; } const t = el.querySelector('#gq-t'); const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000)); if (t) t.textContent = left; const bar = el.querySelector('#gq-bar'); if (bar) bar.style.width = (left / 60 * 100) + '%'; if (left <= 0 && !answered) finish(); }, 250);
    };
    start();
  }

  /* ================= Pages ================= */
  let tab = 'play', atlasCont = 'Europe', atlasQ = '';
  function mastery(cs, m, conts) {
    const now = Date.now(); const list = pool(conts || CONTS);
    let seen = 0, solid = 0; list.forEach((c) => { const k = cs['geo:' + m + ':' + c[0]]; if (k) { seen++; if (k.S >= 7 && FSRS.currentR(k, now) > 0.85) solid++; } });
    return { seen, solid, total: list.length };
  }
  function render(el) {
    const p = prefs(); const cs = cards(); const now = Date.now();
    const due = Object.values(cs).filter((c) => c.due <= now).length;
    el.innerHTML = `
      <div class="page-head"><div><h1>Géographie</h1><div class="sub">${C().length} pays · drapeaux, capitales, cartes, monnaies, langues${G().places.length ? ' et ' + nf(G().places.length) + ' lieux' : ''}${due ? ' · <b>' + due + ' à réviser</b>' : ''}</div></div></div>
      <div class="tabs" id="geo-tabs">${[['play', 'Pays'], ['places', 'Lieux'], ['atlas', 'Atlas'], ['progress', 'Progression']].map(([a, b]) => `<button data-t="${a}" class="${a === tab ? 'on' : ''}">${b}</button>`).join('')}</div>
      <div id="geo-main"></div>`;
    const rerender = () => render(el);
    el.querySelector('#geo-tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; rerender(); } };
    const main = el.querySelector('#geo-main');
    if (tab === 'play') {
      main.innerHTML = `
        <div class="card plan-card"><div class="row wrap" style="gap:14px"><div style="flex:1;min-width:220px"><h3 style="margin-bottom:4px">Révision intelligente</h3>
          <div class="small muted">${due} carte(s) à revoir + ${p.newPer} nouvelle(s). Ce que vous oubliez revient plus souvent ; ce que vous savez s'espace.</div></div>
          <button class="btn primary" id="geo-srs">${App.icon('play', 16)}Commencer</button></div></div>
        <div class="card" style="margin-top:14px"><div class="card-title">Types de questions</div><div class="row wrap" id="geo-modes" style="gap:6px">${Object.entries(MODES).map(([k, v]) => `<button class="chip geo-chip ${p.modes.includes(k) ? 'on' : ''}" data-m="${k}">${App.icon(v.icon, 13)}${v.n}</button>`).join('')}</div>
          <div class="card-title" style="margin-top:14px">Continents</div><div class="row wrap" id="geo-conts" style="gap:6px">${CONTS.map((k) => `<button class="chip geo-chip ${p.conts.includes(k) ? 'on' : ''}" data-c="${k}">${k}</button>`).join('')}</div>
          <div class="row wrap" style="margin-top:14px;gap:10px;align-items:center"><span class="small muted">Nouveaux pays par séance</span><div class="seg" id="geo-new">${[5, 10, 20, 40].map((n) => `<button data-n="${n}" class="${n === p.newPer ? 'on' : ''}">${n}</button>`).join('')}</div></div></div>
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr));margin-top:14px">
          <div class="card"><h3 style="margin-bottom:4px">Contre la montre</h3><p class="small muted" style="margin:0 0 12px">60 secondes, un maximum de bonnes réponses. Record : <b>${S.get('best', 0)}</b></p><button class="btn" id="geo-timed">${App.icon('timer', 16)}Lancer</button></div>
          <div class="card"><h3 style="margin-bottom:4px">Partie libre</h3><p class="small muted" style="margin:0 0 12px">20 questions au hasard, sans effet sur vos révisions.</p><button class="btn" id="geo-free">${App.icon('repeat', 16)}Jouer</button></div>
        </div>`;
      const save = (o) => S.set('prefs', Object.assign(prefs(), o));
      main.querySelector('#geo-modes').onclick = (e) => { const b = e.target.closest('[data-m]'); if (!b) return; const s = new Set(prefs().modes); s.has(b.dataset.m) ? s.delete(b.dataset.m) : s.add(b.dataset.m); if (!s.size) return; save({ modes: [...s] }); rerender(); };
      main.querySelector('#geo-conts').onclick = (e) => { const b = e.target.closest('[data-c]'); if (!b) return; const s = new Set(prefs().conts); s.has(b.dataset.c) ? s.delete(b.dataset.c) : s.add(b.dataset.c); if (!s.size) return; save({ conts: [...s] }); rerender(); };
      main.querySelector('#geo-new').onclick = (e) => { const b = e.target.closest('[data-n]'); if (b) { save({ newPer: +b.dataset.n }); rerender(); } };
      const go = (kind) => { const pp = prefs(); main.innerHTML = '<div id="geo-sess"></div>'; runSession(main.querySelector('#geo-sess'), { kind, modes: pp.modes, conts: pp.conts, n: 20 }, rerender); };
      main.querySelector('#geo-srs').onclick = () => go('srs');
      main.querySelector('#geo-timed').onclick = () => go('timed');
      main.querySelector('#geo-free').onclick = () => go('free');
    } else if (tab === 'places') {
      const sel = (S.get('ptypes', null) || Object.keys(PT)); const pc = G().places;
      const dueP = pc.filter((q) => cs[placeId(q)] && cs[placeId(q)].due <= now).length;
      main.innerHTML = `<div class="card plan-card"><div class="row wrap" style="gap:14px"><div style="flex:1;min-width:220px"><h3 style="margin-bottom:4px">Où est-ce ?</h3><div class="small muted">${dueP} lieu(x) à revoir + ${p.newPer} nouveau(x), des plus grands aux moins connus. Continents : ceux choisis dans « Pays ».</div></div><button class="btn primary" id="gp-go">${App.icon('play', 16)}Commencer</button></div></div>
        <div class="card" style="margin-top:14px"><div class="card-title">Types de lieux</div><div class="row wrap" id="gp-t" style="gap:6px">${Object.entries(PT).map(([k, v]) => { const l = pc.filter((q) => q[0] === k); return `<button class="chip geo-chip ${sel.includes(k) ? 'on' : ''}" data-p="${k}">${v[0]} <span class="faint">${l.filter((q) => cs[placeId(q)]).length}/${l.length}</span></button>`; }).join('')}</div></div>
        <div class="card" style="margin-top:14px"><input type="search" id="gp-q" placeholder="Chercher un lieu…"><div id="gp-l" style="margin-top:10px"></div></div>`;
      main.querySelector('#gp-t').onclick = (e) => { const b = e.target.closest('[data-p]'); if (!b) return; const s = new Set(sel); s.has(b.dataset.p) ? s.delete(b.dataset.p) : s.add(b.dataset.p); if (s.size) { S.set('ptypes', [...s]); rerender(); } };
      main.querySelector('#gp-go').onclick = () => { main.innerHTML = '<div id="geo-sess"></div>'; runSession(main.querySelector('#geo-sess'), { kind: 'srs', modes: [], places: sel, conts: p.conts }, rerender); };
      const draw = () => { const qn = App.normalize(main.querySelector('#gp-q').value); const l = pc.filter((q) => sel.includes(q[0]) && (!qn || App.normalize(q[1] + ' ' + q[2].map((i) => (byIso(i) || [])[2]).join(' ')).includes(qn))); main.querySelector('#gp-l').innerHTML = l.slice(0, 60).map((q) => `<div class="geo-place"><b>${App.esc(q[1])}</b><span class="small muted">${q[2].map(byIso).filter(Boolean).map((x) => App.esc(x[2])).join(', ')}${q[0] === 'une' ? '' : ' · ' + PT[q[0]][2](q[3])}</span></div>`).join('') + (l.length > 60 ? `<p class="small faint">… et ${l.length - 60} autres : précisez la recherche.</p>` : l.length ? '' : '<div class="empty">Aucun lieu.</div>'); };
      main.querySelector('#gp-q').oninput = draw; draw();
    } else if (tab === 'atlas') {
      main.innerHTML = `<div class="row wrap" style="gap:8px;margin-bottom:12px"><div class="seg" id="ga-c" style="flex-wrap:wrap">${CONTS.map((k) => `<button data-c="${k}" class="${k === atlasCont ? 'on' : ''}">${k}</button>`).join('')}</div>
        <input type="search" id="ga-q" placeholder="Chercher un pays ou une capitale…" value="${App.esc(atlasQ)}" style="flex:1;min-width:180px"></div><div id="ga-list" class="geo-atlas"></div>`;
      const draw = () => {
        const qn = App.normalize(atlasQ);
        const rank = (c) => qn && App.normalize(c[2]).startsWith(qn) ? 0 : 1;
        const list = C().filter((c) => qn ? App.normalize(c[2] + ' ' + c[3]).includes(qn) : c[4] === atlasCont).sort((a, b) => rank(a) - rank(b) || a[2].localeCompare(b[2], 'fr'));
        main.querySelector('#ga-list').innerHTML = list.map((c) => `<button class="geo-row" data-iso="${c[0]}"><img class="geo-flag sm" src="${flagUrl(c[0])}" alt="" loading="lazy"><span><b>${App.esc(c[2])}</b><span class="small muted">${App.esc(capMain(c))}</span></span></button>`).join('') || '<div class="empty">Aucun pays.</div>';
        main.querySelectorAll('.geo-row').forEach((b) => b.onclick = () => detail(byIso(b.dataset.iso)));
      };
      main.querySelector('#ga-c').onclick = (e) => { const b = e.target.closest('[data-c]'); if (b) { atlasCont = b.dataset.c; atlasQ = ''; rerender(); } };
      main.querySelector('#ga-q').oninput = (e) => { atlasQ = e.target.value; draw(); };
      draw();
    } else {
      main.innerHTML = `<div class="card geo-prog"><table><thead><tr><th></th>${Object.values(MODES).map((m) => `<th>${m.short}</th>`).join('')}</tr></thead><tbody>
        ${CONTS.map((k) => `<tr><td><b>${k}</b></td>${Object.keys(MODES).map((m) => { const s = mastery(cs, m, [k]); const pct = Math.round(s.solid / s.total * 100); return `<td><div class="geo-cell" style="--p:${pct}%"><span>${s.solid}/${s.total}</span></div></td>`; }).join('')}</tr>`).join('')}
        <tr class="tot"><td><b>Monde</b></td>${Object.keys(MODES).map((m) => { const s = mastery(cs, m); return `<td><b>${Math.round(s.solid / s.total * 100)}%</b><div class="small faint">${s.seen} vus</div></td>`; }).join('')}</tr></tbody></table>
        <p class="small muted" style="margin:10px 0 0">« Maîtrisé » = carte stable depuis au moins 7 jours et probabilité de rappel actuelle &gt; 85 %.</p></div>`;
    }
  }
  function ficheHtml(c) {
    const x = inf(c[0]); if (!x) return '';
    const pl = (t) => G().places.filter((q) => q[0] === t && q[2].includes(c[0])).slice(0, 6).map((q) => App.esc(q[1])).join(', ');
    const rows = [['Population', nf(x[0]) + ' habitants'], ['Superficie', nf(x[1]) + ' km²'], ['Densité', nf(Math.round(x[0] / x[1])) + ' hab./km²'], ['Langue(s) officielle(s)', App.esc(x[3])], ['Monnaie', App.esc(x[2])], ['Voisins', x[4].map(byIso).filter(Boolean).map((y) => App.esc(y[2])).join(', ') || 'aucune frontière terrestre'], ['Indicatif', App.esc(x[5])], ['Internet', App.esc(x[6])], ['Grandes villes', pl('vil')], ['Cours d\'eau', pl('riv')], ['Sommets', pl('mon')], ['Patrimoine mondial', pl('une')]].filter((r) => r[1]);
    return `<table class="geo-fiche">${rows.map((r) => `<tr><th>${r[0]}</th><td>${r[1]}</td></tr>`).join('')}</table><div class="row small faint">Wikidata, mledoze/countries<span class="spacer"></span>${App.reportBtn('Géographie', 'geo:' + c[0], c[2] + ' · ' + x.slice(0, 5).join(' | '))}</div>`;
  }
  function detail(c) {
    const m = App.modal(c[2], `<div class="geo-detail"><img class="geo-flag big" src="${flagUrl(c[0])}" alt="Drapeau"><div><div class="small muted">Capitale</div><div style="font-size:20px;font-family:var(--font-display)">${App.esc(c[3].split('|').join(' / '))}</div><div class="small muted" style="margin-top:6px">${c[4]}</div>${c[5] ? `<p class="small" style="margin:8px 0 0">${App.esc(c[5])}</p>` : ''}</div></div>
      ${ficheHtml(c)}
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px;margin-top:14px"><div class="geo-shape-box sm" id="gd-shape"><div class="small muted">Chargement…</div></div><div class="geo-map-box sm" id="gd-map"></div></div>`);
    loadAtlas().then(() => { if (!m.el.isConnected) return; m.el.querySelector('#gd-shape').innerHTML = shapeSvg(c[0]); m.el.querySelector('#gd-map').innerHTML = mapSvg(c[0], c[4]); })
      .catch(() => { m.el.querySelector('#gd-shape').innerHTML = '<div class="small muted">Carte indisponible hors-ligne.</div>'; });
  }

  App.registerModule({
    id: 'geo',
    title: 'Géographie',
    short: 'Géo',
    icon: 'globe',
    color: '#1f6f78',
    order: 32,
    widgetSize: 'sm',
    render,
    widget(el) {
      const list = C(); if (!list.length) return;
      const c = list[(((App.dayNumber() * 37) % list.length) + list.length) % list.length];
      const due = Object.values(cards()).filter((k) => k.due <= Date.now()).length;
      el.innerHTML = `<div class="small muted" style="margin-bottom:6px">Pays du jour</div><div class="row" style="gap:12px"><img class="geo-flag" src="${flagUrl(c[0])}" alt="" style="width:64px"><div><b>${App.esc(c[2])}</b><div class="small muted">${App.esc(capMain(c))}</div></div></div>
        <div class="small ${due ? '' : 'faint'}" style="margin-top:10px">${due ? due + ' carte(s) à réviser' : 'Révisions à jour'}</div>`;
    },
    widgetData() { const due = Object.values(cards()).filter((k) => k.due <= Date.now()).length; return { due, dues: Object.values(cards()).map((k) => k.due), best: S.get('best', 0) }; },
  });
})();
