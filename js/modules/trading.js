/* Module : Projet bot de trading (pédagogique, aucun conseil en investissement, aucun ordre réel)
   Onglets : Parcours · Simulateur (backtest sur prix synthétiques) · Outils · Glossaire · Réviser (FSRS) · Feuille de route
   Données : data/trading-course.js */
(function () {
  const S = App.store('trading');
  const T = () => window.ECO_TRADING || { chapters: [], glossary: [], roadmap: [] };
  const chap = (id) => T().chapters.find((c) => c.id === id);
  const read = () => S.get('read', {});
  const cards = () => S.get('cards', {});
  const fmtP = (x, d = 1) => (x >= 0 ? '+' : '') + (x * 100).toFixed(d).replace('.', ',') + ' %';
  const fmtN = (x, d = 2) => (isFinite(x) ? x : 0).toFixed(d).replace('.', ',');

  /* ================= Simulateur ================= */
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function gauss(r) { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }
  /** Prix journaliers par mouvement brownien géométrique (+ option range : retour à une moyenne) */
  function genPrices(p) {
    const r = rng(p.seed); const out = [100]; const dt = 1 / 365; const mu = p.drift, sg = p.vol;
    let x = Math.log(100);
    for (let i = 1; i < p.days; i++) {
      let step = (mu - sg * sg / 2) * dt + sg * Math.sqrt(dt) * gauss(r);
      if (p.regime === 'range') step += -0.03 * (x - Math.log(100)); // rappel vers 100
      x += step; out.push(Math.exp(x));
    }
    return out;
  }
  /** Vrais prix (data/prices.js) : une période de `days` jours placée selon la graine */
  const REAL = { btc: 'Bitcoin', eth: 'Ethereum', eur: 'Euro / dollar' };
  const isReal = (p) => !!(REAL[p.regime] && window.ECO_PRICES);
  function realWindow(p) { const d = ECO_PRICES[p.regime]; const n = d.px.length; const len = Math.min(Math.round(p.days * (p.regime === 'eur' ? 256 / 365 : 1)), n); const back = Math.min(n - len, Math.floor((p.seed % 1000) / 1000 * (n - len))); const a = n - len - back; return [a, a + len, d]; }
  function prices(p) { if (!isReal(p)) return genPrices(p.regime === 'range' ? p : Object.assign({}, p, { regime: 'gbm' })); const [a, b, d] = realWindow(p); return d.px.slice(a, b); }
  function realDates(p) { const [a, b, d] = realWindow(p); const t0 = Date.parse(d.from), t1 = Date.parse(d.to), n = d.px.length - 1; const f = (i) => new Date(t0 + (t1 - t0) * i / n).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' }); return f(a) + ' → ' + f(b - 1); }
  function sma(a, n) { const o = new Array(a.length).fill(null); let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) o[i] = s / n; } return o; }
  function rsi(a, n) {
    const o = new Array(a.length).fill(null); let g = 0, l = 0;
    for (let i = 1; i < a.length; i++) {
      const d = a[i] - a[i - 1]; const up = Math.max(d, 0), dn = Math.max(-d, 0);
      if (i <= n) { g += up / n; l += dn / n; if (i === n) o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); }
      else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); }
    }
    return o;
  }
  /** Backtest : long ou cash, décision sur la clôture, exécution à la bougie suivante */
  function backtest(px, p, from = 0, to = px.length) {
    const sig = new Array(px.length).fill(0);
    if (p.strat === 'sma') { const f = sma(px, p.fast), s = sma(px, p.slow); for (let i = 0; i < px.length; i++) sig[i] = f[i] != null && s[i] != null && f[i] > s[i] ? 1 : 0; }
    else { const r = rsi(px, 14); let pos = 0; for (let i = 0; i < px.length; i++) { if (r[i] != null) { if (!pos && r[i] < p.lo) pos = 1; else if (pos && r[i] > p.hi) pos = 0; } sig[i] = pos; } }
    const cost = (p.fee + p.slip) / 100;
    let eq = 1, bh = 1, peak = 1, bhPeak = 1, dd = 0, bhDd = 0, trades = 0, wins = 0, entryEq = 0, inPos = 0, exposure = 0;
    const eqs = [1], bhs = [1], rets = [], bhRets = [], marks = [];
    for (let i = from + 1; i < to; i++) {
      const pos = sig[i - 1]; const prev = i - 1 > from ? sig[i - 2] : 0;
      const ret = px[i] / px[i - 1] - 1;
      let r = pos * ret;
      if (pos !== prev) { r -= cost; if (pos) { trades++; entryEq = eq; marks.push([i - 1 - from, 1]); } else { if (eq * (1 - cost) > entryEq) wins++; marks.push([i - 1 - from, 0]); } }
      eq *= 1 + r; bh *= 1 + ret; exposure += pos; inPos = pos;
      peak = Math.max(peak, eq); dd = Math.min(dd, eq / peak - 1); bhPeak = Math.max(bhPeak, bh); bhDd = Math.min(bhDd, bh / bhPeak - 1);
      eqs.push(eq); bhs.push(bh); rets.push(r); bhRets.push(ret);
    }
    if (inPos && eq > entryEq) wins++;
    const DY = p.regime === 'eur' ? 256 : 365; // jours cotés par an
    const years = (to - from) / DY;
    const sharpe = (rs) => { const m = rs.reduce((a, b) => a + b, 0) / rs.length; const v = rs.reduce((a, b) => a + (b - m) ** 2, 0) / rs.length; return v > 0 ? m / Math.sqrt(v) * Math.sqrt(DY) : 0; };
    return {
      eqs, bhs, sig: sig.slice(from, to), marks,
      s: { tot: eq - 1, cagr: Math.pow(eq, 1 / years) - 1, dd, sharpe: sharpe(rets), trades, win: trades ? wins / trades : 0, expo: exposure / (to - from - 1) },
      b: { tot: bh - 1, cagr: Math.pow(bh, 1 / years) - 1, dd: bhDd, sharpe: sharpe(bhRets) },
    };
  }
  function optimize(px, p) {
    let best = null;
    if (p.strat === 'sma') { for (let f = 5; f <= 50; f += 5) for (let s = 20; s <= 200; s += 10) { if (f >= s) continue; const r = backtest(px, Object.assign({}, p, { fast: f, slow: s })); if (!best || r.s.sharpe > best.v) best = { v: r.s.sharpe, fast: f, slow: s }; } }
    else { for (let lo = 15; lo <= 45; lo += 5) for (let hi = 50; hi <= 85; hi += 5) { const r = backtest(px, Object.assign({}, p, { lo, hi })); if (!best || r.s.sharpe > best.v) best = { v: r.s.sharpe, lo, hi }; } }
    return best;
  }
  function chart(px, res, p) {
    const W = 700, H1 = 190, H2 = 150, n = px.length, pad = 4;
    const xs = (i) => pad + i / (n - 1) * (W - 2 * pad);
    const lp = px.map(Math.log); const mn = Math.min(...lp), mx = Math.max(...lp);
    const y1 = (v) => pad + (1 - (Math.log(v) - mn) / (mx - mn || 1)) * (H1 - 2 * pad);
    const line = (arr, y) => arr.map((v, i) => v == null ? '' : (i && arr[i - 1] != null ? 'L' : 'M') + xs(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('');
    let ind = '';
    if (p.strat === 'sma') ind = `<path d="${line(sma(px, p.fast), y1)}" class="tr-l f"/><path d="${line(sma(px, p.slow), y1)}" class="tr-l s"/>`;
    // zones en position
    let zones = ''; let st = null;
    res.sig.forEach((v, i) => { if (v && st == null) st = i; if ((!v || i === n - 1) && st != null) { zones += `<rect x="${xs(st + 1)}" y="0" width="${Math.max(1, xs(i) - xs(st + 1))}" height="${H1}" class="tr-zone"/>`; st = null; } });
    const all = res.eqs.concat(res.bhs).map(Math.log); const e0 = Math.min(...all), e1 = Math.max(...all);
    const y2 = (v) => pad + (1 - (Math.log(v) - e0) / (e1 - e0 || 1)) * (H2 - 2 * pad);
    const base = y2(1);
    return `<svg viewBox="0 0 ${W} ${H1}" class="tr-chart" preserveAspectRatio="none">${zones}<path d="${line(px, y1)}" class="tr-l p"/>${ind}</svg>
      <div class="tr-leg small"><span><i class="tr-sw p"></i>Prix (échelle log)</span>${p.strat === 'sma' ? `<span><i class="tr-sw f"></i>SMA ${p.fast}</span><span><i class="tr-sw s"></i>SMA ${p.slow}</span>` : '<span>RSI 14</span>'}<span><i class="tr-sw z"></i>En position</span></div>
      <svg viewBox="0 0 ${W} ${H2}" class="tr-chart" preserveAspectRatio="none"><line x1="0" x2="${W}" y1="${base}" y2="${base}" class="tr-base"/><path d="${line(res.bhs, y2)}" class="tr-l b"/><path d="${line(res.eqs, y2)}" class="tr-l e"/></svg>
      <div class="tr-leg small"><span><i class="tr-sw e"></i>Capital de la stratégie</span><span><i class="tr-sw b"></i>Buy and hold</span><span class="faint">ligne : capital de départ</span></div>`;
  }
  const DEF = { strat: 'sma', fast: 20, slow: 50, lo: 30, hi: 70, fee: 0.1, slip: 0.05, drift: 0.2, vol: 0.6, days: 1095, seed: 7, regime: 'gbm' };
  let sim = null, optLog = null;
  function simulator(main) {
    sim = Object.assign({}, DEF, S.get('sim', {})); // relu à chaque dessin : les réglages de l'autre appareil ne sont pas écrasés
    const p = sim; const px = prices(p); const res = backtest(px, p);
    const row = (l, a, b, good) => `<tr><th>${l}</th><td class="${good == null ? '' : good ? 'pos' : 'neg'}">${a}</td><td>${b}</td></tr>`;
    main.innerHTML = `<div class="tr-sim">
      <div class="card tr-ctrl">
        <div class="card-title">${App.icon('chart', 14)}Marché</div>
        <div class="seg" id="ts-reg" style="flex-wrap:wrap">${[['gbm', 'Aléatoire'], ['range', 'En range']].concat(window.ECO_PRICES ? Object.entries(REAL) : []).map(([k, l]) => `<button data-v="${k}" class="${p.regime === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        ${isReal(p) ? `<div class="small muted" style="margin:8px 0">Vrais prix quotidiens, ${realDates(p)}.</div>` : `<label class="tr-sl">Tendance annuelle <b>${fmtP(p.drift, 0)}</b><input type="range" min="-0.6" max="1" step="0.05" value="${p.drift}" data-k="drift"></label>
        <label class="tr-sl">Volatilité annuelle <b>${Math.round(p.vol * 100)} %</b><input type="range" min="0.1" max="1.2" step="0.05" value="${p.vol}" data-k="vol"></label>`}
        <label class="tr-sl">Durée <b>${Math.round(p.days / 365 * 10) / 10} ans</b><input type="range" min="365" max="2920" step="365" value="${p.days}" data-k="days"></label>
        <div class="row" style="gap:6px;margin-top:6px"><button class="btn sm" id="ts-new">${App.icon('repeat', 14)}${isReal(p) ? 'Autre période' : 'Nouvelles données'}</button><span class="small faint">${isReal(p) ? '' : 'graine ' + p.seed}</span></div>
        <div class="card-title" style="margin-top:16px">${App.icon('target', 14)}Stratégie</div>
        <div class="seg" id="ts-strat">${[['sma', 'Croisement SMA'], ['rsi', 'RSI (rebond)']].map(([k, l]) => `<button data-v="${k}" class="${p.strat === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        ${p.strat === 'sma'
          ? `<label class="tr-sl">SMA rapide <b>${p.fast}</b><input type="range" min="3" max="60" step="1" value="${p.fast}" data-k="fast"></label><label class="tr-sl">SMA lente <b>${p.slow}</b><input type="range" min="10" max="250" step="5" value="${p.slow}" data-k="slow"></label>`
          : `<label class="tr-sl">Achat si RSI &lt; <b>${p.lo}</b><input type="range" min="10" max="50" step="1" value="${p.lo}" data-k="lo"></label><label class="tr-sl">Vente si RSI &gt; <b>${p.hi}</b><input type="range" min="50" max="90" step="1" value="${p.hi}" data-k="hi"></label>`}
        <label class="tr-sl">Frais par ordre <b>${fmtN(p.fee)} %</b><input type="range" min="0" max="0.5" step="0.01" value="${p.fee}" data-k="fee"></label>
        <label class="tr-sl">Slippage <b>${fmtN(p.slip)} %</b><input type="range" min="0" max="0.5" step="0.01" value="${p.slip}" data-k="slip"></label>
        <div class="row wrap" style="gap:6px;margin-top:10px"><button class="btn sm primary" id="ts-opt">${App.icon('sparkles', 14)}Optimiser</button><button class="btn sm ghost" id="ts-reset">Réinitialiser</button></div>
      </div>
      <div class="tr-out">
        <div class="card" style="padding:12px">${chart(px, res, p)}</div>
        <div class="card"><table class="tr-res"><tr><th></th><th>Stratégie</th><th>Buy &amp; hold</th></tr>
          ${row('Rendement total', fmtP(res.s.tot), fmtP(res.b.tot), res.s.tot > res.b.tot)}
          ${row('Rendement annualisé', fmtP(res.s.cagr), fmtP(res.b.cagr), res.s.cagr > res.b.cagr)}
          ${row('Drawdown maximal', fmtP(res.s.dd), fmtP(res.b.dd), res.s.dd > res.b.dd)}
          ${row('Ratio de Sharpe', fmtN(res.s.sharpe), fmtN(res.b.sharpe), res.s.sharpe > res.b.sharpe)}
          ${row('Trades', res.s.trades, '1')}
          ${row('Trades gagnants', Math.round(res.s.win * 100) + ' %', '—')}
          ${row('Temps en position', Math.round(res.s.expo * 100) + ' %', '100 %')}
        </table>
        <p class="small muted" style="margin:10px 0 0">Coût d'un aller-retour : ${fmtN(2 * (p.fee + p.slip))} % · coûts totaux ≈ ${fmtN(res.s.trades * 2 * (p.fee + p.slip), 1)} % du capital.</p></div>
        ${optLog ? `<div class="card tr-opt"><div class="card-title">${App.icon('brain', 14)}Expérience de surapprentissage</div>${optLog}</div>` : ''}
        ${isReal(p) ? '<div class="tr-note small">Ces prix sont <b>réels</b>, mais ce sont ceux du passé : une stratégie qui a gagné sur une période peut perdre sur la suivante. Touchez « Autre période » et comparez avant d\'en croire une seule.<br><span class="faint">Bitcoin et Ethereum : Coin Metrics (CC BY-NC 4.0). Euro / dollar : Banque centrale européenne.</span></div>' : `<div class="tr-note small">Ces prix sont <b>générés au hasard</b> : aucune stratégie ne peut y avoir de véritable avantage. Les écarts que vous voyez avec le buy and hold relèvent de la chance… exactement comme beaucoup de backtests « impressionnants » sur de vraies données.</div>`}
      </div></div>`;
    const save = () => { S.set('sim', sim); simulator(main); };
    main.querySelectorAll('input[type=range]').forEach((inp) => {
      inp.oninput = () => { const b = inp.parentElement.querySelector('b'); const k = inp.dataset.k; const v = +inp.value; if (k === 'drift') b.textContent = fmtP(v, 0); else if (k === 'vol') b.textContent = Math.round(v * 100) + ' %'; else if (k === 'days') b.textContent = Math.round(v / 365 * 10) / 10 + ' ans'; else if (k === 'fee' || k === 'slip') b.textContent = fmtN(v) + ' %'; else b.textContent = v; };
      inp.onchange = () => { sim[inp.dataset.k] = +inp.value; if (sim.fast >= sim.slow) sim.slow = Math.min(250, sim.fast + 10); save(); };
    });
    main.querySelector('#ts-reg').onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) { sim.regime = b.dataset.v; save(); } };
    main.querySelector('#ts-strat').onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) { sim.strat = b.dataset.v; optLog = null; save(); } };
    main.querySelector('#ts-new').onclick = () => {
      const before = optLog && optLog.includes('data-opt') ? backtest(prices(sim), sim).s : null;
      sim.seed = Math.floor(Math.random() * 1e6);
      if (before) { const after = backtest(prices(sim), sim).s; optLog = `<p class="small" style="margin:0">Mêmes réglages, nouvelles données :</p><table class="tr-res"><tr><th></th><th>Données optimisées</th><th>Nouvelles données</th></tr><tr><th>Sharpe</th><td>${fmtN(before.sharpe)}</td><td class="${after.sharpe < before.sharpe ? 'neg' : 'pos'}">${fmtN(after.sharpe)}</td></tr><tr><th>Rendement annualisé</th><td>${fmtP(before.cagr)}</td><td class="${after.cagr < before.cagr ? 'neg' : 'pos'}">${fmtP(after.cagr)}</td></tr></table><p class="small muted" style="margin:8px 0 0">La performance « optimisée » ne se retrouve en général pas sur des données nouvelles : c'est le surapprentissage.</p>`; }
      else optLog = null;
      save();
    };
    main.querySelector('#ts-opt').onclick = () => {
      const best = optimize(px, sim); const n = sim.strat === 'sma' ? 174 : 56;
      Object.assign(sim, sim.strat === 'sma' ? { fast: best.fast, slow: best.slow } : { lo: best.lo, hi: best.hi });
      optLog = `<p class="small" style="margin:0" data-opt>${n} réglages testés. Meilleur : <b>${sim.strat === 'sma' ? 'SMA ' + best.fast + ' / ' + best.slow : 'RSI ' + best.lo + ' / ' + best.hi}</b>, Sharpe ${fmtN(best.v)}.</p><p class="small muted" style="margin:6px 0 0">Cliquez maintenant sur « Nouvelles données » pour voir si ce réglage tient.</p>`;
      save();
    };
    main.querySelector('#ts-reset').onclick = () => { sim = Object.assign({}, DEF); optLog = null; save(); };
  }

  /* ================= Outils ================= */
  function tools(main) {
    const t = Object.assign({ cap: 1000, risk: 1, entry: 50, stop: 47.5, target: 57.5, p: 40, g: 3, l: 1, c: 0.3 }, S.get('tools', {}));
    main.innerHTML = `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:12px">
      <div class="card"><div class="card-title">${App.icon('target', 14)}Taille de position</div>
        <div class="fields">
          <label class="field">Capital (€)<input type="number" data-k="cap" value="${t.cap}" step="any"></label>
          <label class="field">Risque par trade (%)<input type="number" data-k="risk" value="${t.risk}" step="0.1"></label>
          <label class="field">Prix d'entrée<input type="number" data-k="entry" value="${t.entry}" step="any"></label>
          <label class="field">Stop-loss<input type="number" data-k="stop" value="${t.stop}" step="any"></label>
          <label class="field full">Objectif (take-profit)<input type="number" data-k="target" value="${t.target}" step="any"></label>
        </div><div id="tt-pos" class="tr-calc"></div></div>
      <div class="card"><div class="card-title">${App.icon('brain', 14)}Espérance d'une stratégie</div>
        <div class="fields">
          <label class="field">Trades gagnants (%)<input type="number" data-k="p" value="${t.p}" step="1"></label>
          <label class="field">Coûts par trade (%)<input type="number" data-k="c" value="${t.c}" step="0.05"></label>
          <label class="field">Gain moyen (%)<input type="number" data-k="g" value="${t.g}" step="0.1"></label>
          <label class="field">Perte moyenne (%)<input type="number" data-k="l" value="${t.l}" step="0.1"></label>
        </div><div id="tt-exp" class="tr-calc"></div></div>
      <div class="card"><div class="card-title">${App.icon('chart', 14)}Remonter une perte</div>
        <label class="tr-sl">Perte <b id="tt-lv">30 %</b><input type="range" id="tt-loss" min="5" max="95" step="5" value="30"></label><div id="tt-rec" class="tr-calc"></div></div>
    </div>`;
    const calc = () => {
      main.querySelectorAll('input[data-k]').forEach((i) => t[i.dataset.k] = parseFloat(i.value) || 0);
      const per = t.entry - t.stop; const riskE = t.cap * t.risk / 100;
      if (per <= 0) main.querySelector('#tt-pos').innerHTML = '<span class="neg">Le stop doit être sous le prix d\'entrée (position acheteuse).</span>';
      else {
        const q = riskE / per; const val = q * t.entry; const rr = (t.target - t.entry) / per;
        main.querySelector('#tt-pos').innerHTML = `Quantité : <b>${fmtN(q, 4)}</b> · position : <b>${fmtN(val)} €</b> (${fmtN(val / t.cap * 100, 1)} % du capital)<br>Perte si stop touché : <b class="neg">−${fmtN(riskE)} €</b> · gain à l'objectif : <b class="pos">+${fmtN(q * (t.target - t.entry))} €</b><br>Ratio gain/risque : <b>${fmtN(rr, 2)} R</b> — il faut gagner plus de <b>${Math.round(100 / (1 + Math.max(rr, 0.0001)))} %</b> des trades pour être rentable (hors frais).${val > t.cap ? '<br><span class="neg">La position dépasse le capital : il faudrait du levier. Éloignez l\'entrée du stop ou réduisez le risque.</span>' : ''}`;
      }
      const p = t.p / 100; const e = p * t.g - (1 - p) * t.l - t.c;
      main.querySelector('#tt-exp').innerHTML = `Espérance par trade : <b class="${e > 0 ? 'pos' : 'neg'}">${e >= 0 ? '+' : ''}${fmtN(e, 3)} %</b><br><span class="small muted">= ${t.p} % × ${t.g} − ${+(100 - t.p).toFixed(2)} % × ${t.l} − ${t.c}</span><br>Sur 100 trades : environ <b>${fmtP(Math.pow(1 + e / 100, 100) - 1)}</b> du capital engagé.`;
    };
    main.querySelectorAll('input[data-k]').forEach((i) => i.oninput = () => { calc(); S.set('tools', t); }); // ouvrir l'onglet n'enregistre rien
    const rec = () => { const l = +main.querySelector('#tt-loss').value / 100; main.querySelector('#tt-lv').textContent = Math.round(l * 100) + ' %'; main.querySelector('#tt-rec').innerHTML = `Après −${Math.round(l * 100)} %, il faut <b class="neg">+${fmtN((1 / (1 - l) - 1) * 100, 0)} %</b> pour revenir au capital de départ.`; };
    main.querySelector('#tt-loss').oninput = rec;
    calc(); rec();
  }

  /* ================= Révision ================= */
  function question(id) {
    const p = id.split(':');
    if (p[1] === 'q') { const c = chap(p[2]); const q = c && c.quiz[+p[3]]; return q ? { kind: c.title, q: App.esc(q.q), o: q.o, a: q.a, why: q.why } : null; }
    if (p[1] === 'g') {
      const g = T().glossary[+p[2]]; if (!g) return null;
      const o = App.shuffle([g].concat(App.shuffle(T().glossary.filter((x) => x !== g)).slice(0, 3))).map((x) => x[0]);
      return { kind: 'Glossaire', q: 'Quel terme correspond ?<div class="h19-ev">' + App.esc(g[1]) + '</div>', o, a: o.indexOf(g[0]), why: g[0] + ' : ' + g[1] };
    }
    return null;
  }
  function addCards(ids) { const now = Date.now(); S.update('cards', {}, (cs) => { const n = Object.assign({}, cs); ids.forEach((id) => { if (!n[id]) n[id] = Object.assign(FSRS.newCard(id), { due: now }); }); return n; }); }
  function markRead(cid) { S.update('read', {}, (r) => Object.assign({}, r, { [cid]: r[cid] || Date.now() })); addCards(chap(cid).quiz.map((q, i) => 'tr:q:' + cid + ':' + i)); }
  function quiz(el, queue, opts, onEnd) {
    let i = 0, ok = 0, answered = false;
    const show = () => {
      if (i >= queue.length) { if (opts.onScore) opts.onScore(ok); el.innerHTML = `<div class="card" style="text-align:center;padding:28px"><div class="big-mark">${App.icon('check', 24)}</div><h2>${ok} / ${queue.length}</h2><button class="btn primary" id="tq-end">Terminer</button></div>`; el.querySelector('#tq-end').onclick = onEnd; return; }
      const qq = typeof queue[i] === 'string' ? question(queue[i]) : queue[i]; if (!qq) { i++; return show(); }
      answered = false;
      el.innerHTML = `<div class="geo-top"><button class="icon-btn" id="tq-x">${App.icon('x')}</button><div class="progress" style="flex:1"><i style="width:${i / queue.length * 100}%"></i></div><span class="small faint">${i + 1} / ${queue.length}</span></div>
        <div class="card geo-q"><div class="small faint geo-mode">${App.esc(qq.kind)}</div><div class="h19-q">${qq.q}</div><div class="geo-opts">${qq.o.map((a, k) => `<button class="quiz-opt" data-k="${k}"><span class="kbd">${k + 1}</span>${App.esc(a)}</button>`).join('')}</div><div id="tq-fb"></div></div>`;
      el.querySelector('#tq-x').onclick = onEnd;
      el.querySelectorAll('.quiz-opt').forEach((b) => b.onclick = () => {
        if (answered) return; answered = true; const good = +b.dataset.k === qq.a; if (good) ok++;
        b.classList.add(good ? 'right' : 'wrong'); el.querySelector(`.quiz-opt[data-k="${qq.a}"]`).classList.add('right'); el.querySelectorAll('.quiz-opt').forEach((x) => x.disabled = true);
        if (opts.srs && typeof queue[i] === 'string') { const id = queue[i]; const c = cards()[id] || FSRS.newCard(id); S.update('cards', {}, (cs) => Object.assign({}, cs, { [id]: FSRS.review(c, good ? 3 : 1, Date.now(), 0.9) })); if (!good) queue.splice(Math.min(queue.length, i + 4), 0, id); }
        el.querySelector('#tq-fb').innerHTML = `<div class="geo-fb ${good ? 'ok' : 'ko'}">${good ? 'Exact !' : 'Raté.'}<div class="small" style="font-weight:400;margin-top:4px;color:var(--text)">${App.esc(qq.why || '')}</div><button class="btn primary sm" id="tq-next" style="margin-top:10px">Continuer</button> ${App.reportBtn('Trading', typeof queue[i] === 'string' ? queue[i] : 'quiz:' + qq.kind, String(qq.q).replace(/<[^>]+>/g, ' ') + ' → ' + qq.o[qq.a] + ' · ' + (qq.why || ''))}</div>`;
        const n = el.querySelector('#tq-next'); n.onclick = () => { i++; show(); }; n.focus();
      });
    };
    const key = (e) => { if (!el.isConnected) return document.removeEventListener('keydown', key); if (!answered && /^[1-4]$/.test(e.key)) { const b = el.querySelector(`.quiz-opt[data-k="${+e.key - 1}"]`); if (b) b.click(); } };
    document.addEventListener('keydown', key); show();
  }

  /* ================= Pages ================= */
  let tab = 'course', openChap = null, gq = '';
  function render(el) {
    const now = Date.now(); const cs = cards(); const due = Object.values(cs).filter((c) => c.due <= now);
    const nRead = Object.keys(read()).length; const road = S.get('road', {}); const nRoad = T().roadmap.filter((r) => road[r[0]]).length;
    el.innerHTML = `<div class="page-head"><div><h1>Bot de trading</h1><div class="sub">Parcours débutant · ${nRead}/${T().chapters.length} chapitres · feuille de route ${nRoad}/${T().roadmap.length}${due.length ? ' · <b>' + due.length + ' à réviser</b>' : ''}</div></div></div>
      <div class="tabs" id="t-tabs">${[['course', 'Parcours'], ['sim', 'Simulateur'], ['tools', 'Outils'], ['gloss', 'Glossaire'], ['review', 'Réviser'], ['road', 'Feuille de route']].map(([a, b]) => `<button data-t="${a}" class="${a === tab ? 'on' : ''}">${b}</button>`).join('')}</div>
      <div id="t-main"></div>`;
    const rerender = () => render(el);
    el.querySelector('#t-tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; openChap = null; rerender(); } };
    const main = el.querySelector('#t-main');
    if (tab === 'course') {
      if (openChap) return chapterView(main, chap(openChap), rerender);
      const rd = read(); const best = S.get('quizBest', {}); let part = null; let html = `<div class="tr-note small" style="margin-bottom:14px">Contenu <b>pédagogique</b> : ni conseil en investissement, ni recommandation d'achat. Le trading comporte un risque de perte en capital ; n'engagez jamais d'argent dont vous avez besoin.</div>`;
      T().chapters.forEach((c, i) => {
        if (c.part !== part) { if (part) html += '</div>'; part = c.part; html += `<h3 class="tr-part">${App.esc(part)}</h3><div class="h19-chaps">`; }
        html += `<button class="card h19-chap ${rd[c.id] ? 'done' : ''}" data-c="${c.id}" style="--rc:#1f6f78"><span class="h19-n">${i + 1}</span><span class="h19-ct"><b>${App.esc(c.title)}</b><span class="small muted">${c.min} min${best[c.id] != null ? ' · quiz ' + best[c.id] + '/' + c.quiz.length : ''}</span></span>${rd[c.id] ? `<span class="h19-ok">${App.icon('check', 15)}</span>` : ''}</button>`;
      });
      main.innerHTML = html + '</div>';
      main.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => { openChap = b.dataset.c; rerender(); window.scrollTo(0, 0); });
    } else if (tab === 'sim') simulator(main);
    else if (tab === 'tools') tools(main);
    else if (tab === 'gloss') {
      const inGl = T().glossary.every((g, i) => cs['tr:g:' + i]);
      main.innerHTML = `<div class="row wrap" style="gap:8px;margin-bottom:12px"><input type="text" id="tg-q" placeholder="Rechercher un terme…" value="${App.esc(gq)}" style="flex:1;min-width:200px">${inGl ? '<span class="small faint">Glossaire dans vos révisions</span>' : `<button class="btn" id="tg-add">${App.icon('plus', 14)}Ajouter aux révisions</button>`}</div><div id="tg-list" class="tr-gloss"></div>`;
      const draw = () => { const q = App.normalize(gq); main.querySelector('#tg-list').innerHTML = T().glossary.filter((g) => !q || App.normalize(g[0] + ' ' + g[1]).includes(q)).map((g) => `<div class="tr-gl"><b>${App.esc(g[0])}</b><span>${App.esc(g[1])} ${App.reportBtn('Glossaire trading', g[0], g[0] + ' : ' + g[1])}</span></div>`).join('') || '<div class="empty">Aucun terme.</div>'; };
      main.querySelector('#tg-q').oninput = (e) => { gq = e.target.value; draw(); };
      const add = main.querySelector('#tg-add'); if (add) add.onclick = () => { addCards(T().glossary.map((g, i) => 'tr:g:' + i)); App.toast(T().glossary.length + ' termes ajoutés aux révisions'); rerender(); };
      draw();
    } else if (tab === 'review') {
      if (!Object.keys(cs).length) { main.innerHTML = `<div class="card empty"><div class="big-mark">${App.icon('brain', 24)}</div>Marquez un chapitre comme lu ou ajoutez le glossaire : les questions rejoindront vos révisions espacées.</div>`; return; }
      const ids = due.sort((a, b) => FSRS.currentR(a, now) - FSRS.currentR(b, now)).slice(0, 20).map((c) => c.id);
      if (!ids.length) { main.innerHTML = `<div class="card empty"><div class="big-mark">${App.icon('check', 24)}</div>Tout est à jour.<div style="margin-top:12px"><button class="btn" id="tr-extra">Entraînement libre (10 questions)</button></div></div>`; main.querySelector('#tr-extra').onclick = () => quiz(main, App.shuffle(Object.keys(cs)).slice(0, 10), {}, rerender); return; }
      quiz(main, ids, { srs: true }, rerender);
    } else {
      let phase = null, html = '';
      T().roadmap.forEach((r) => { if (r[1] !== phase) { if (phase) html += '</div>'; phase = r[1]; html += `<div class="card tr-phase"><div class="card-title">${App.esc(phase)}</div>`; } html += `<label class="tr-step ${road[r[0]] ? 'done' : ''}"><input type="checkbox" data-r="${r[0]}" ${road[r[0]] ? 'checked' : ''}><span>${App.esc(r[2])}</span>${App.tasks ? `<button class="icon-btn sm-ic" data-task="${r[0]}" title="Ajouter aux tâches">${App.icon('plus', 14)}</button>` : ''}</label>`; });
      main.innerHTML = `<div class="progress" style="margin-bottom:14px"><i style="width:${nRoad / T().roadmap.length * 100}%"></i></div>${html}</div>`;
      main.querySelectorAll('[data-r]').forEach((c) => c.onchange = () => { S.update('road', {}, (o) => Object.assign({}, o, { [c.dataset.r]: c.checked ? Date.now() : 0 })); rerender(); });
      main.querySelectorAll('[data-task]').forEach((b) => b.onclick = (e) => {
        e.preventDefault(); const r = T().roadmap.find((x) => x[0] === b.dataset.task);
        const id = 'trading-' + r[0]; const items = App.tasks.items();
        if (items.some((t) => t.id === id)) return App.toast('Déjà dans vos tâches');
        App.tasks.save({ id, title: 'Bot de trading : ' + r[2], notes: '', prio: 1, list: 'inbox', due: null, done: false, created: Date.now(), sub: [], repeat: 'none' });
        App.toast('Ajouté aux tâches');
      });
    }
  }
  function chapterView(main, c, rerender) {
    const isRead = !!read()[c.id]; const idx = T().chapters.indexOf(c);
    main.innerHTML = `<button class="btn sm ghost" id="t-back">${App.icon('left', 14)}Parcours</button>
      <article class="card h19-read tr-read" style="--rc:#1f6f78"><div class="small faint">${App.esc(c.part)} · ${c.min} min</div><h2>${App.esc(c.title)}</h2>${c.body}
        <div class="h19-keys"><div class="card-title">${App.icon('target', 14)}À retenir</div><ul>${c.keys.map((k) => `<li>${App.esc(k)}</li>`).join('')}</ul></div>
        <div class="row wrap" style="gap:8px;margin-top:20px"><button class="btn ${isRead ? '' : 'primary'}" id="t-read">${App.icon('check', 16)}${isRead ? 'Lu — dans vos révisions' : 'J\'ai lu ce chapitre'}</button><button class="btn" id="t-quiz">${App.icon('target', 16)}Quiz</button><span class="spacer"></span>${idx < T().chapters.length - 1 ? `<button class="btn ghost" id="t-next">Suivant ${App.icon('right', 14)}</button>` : ''}</div>
        ${App.sourcesHtml('trading:' + c.id)}
        <div style="margin-top:10px">${App.reportBtn('Cours trading', 'trading:' + c.id, c.title)}</div>
      </article>`;
    main.querySelector('#t-back').onclick = () => { openChap = null; rerender(); };
    main.querySelector('#t-read').onclick = () => { markRead(c.id); App.toast('Chapitre ajouté aux révisions'); rerender(); };
    main.querySelector('#t-quiz').onclick = () => quiz(main, c.quiz.map((q) => ({ kind: c.title, q: App.esc(q.q), o: q.o, a: q.a, why: q.why })), { onScore: (ok) => { S.update('quizBest', {}, (b) => Object.assign({}, b, { [c.id]: Math.max(ok, b[c.id] || 0) })); markRead(c.id); } }, rerender);
    const n = main.querySelector('#t-next'); if (n) n.onclick = () => { openChap = T().chapters[idx + 1].id; rerender(); window.scrollTo(0, 0); };
  }

  App.registerModule({
    id: 'trading', title: 'Bot de trading', short: 'Trading', icon: 'chart', color: '#1f6f78', order: 36, widgetSize: 'sm',
    render,
    widget(el) {
      const rd = read(); const nxt = T().chapters.find((c) => !rd[c.id]); const road = S.get('road', {}); const step = T().roadmap.find((r) => !road[r[0]]);
      el.innerHTML = `<div class="small muted">${nxt ? 'Prochain chapitre' : 'Parcours terminé'}</div><div style="font-family:var(--font-display);font-size:18px;font-weight:600;margin:2px 0 8px">${App.esc(nxt ? nxt.title : 'Bravo !')}</div>${step ? `<div class="small"><span class="faint">Étape :</span> ${App.esc(step[2])}</div>` : ''}`;
    },
    widgetData() { return { dues: Object.values(cards()).map((c) => c.due), due: Object.values(cards()).filter((c) => c.due <= Date.now()).length, read: Object.keys(read()).length, total: T().chapters.length }; },
  });
})();
