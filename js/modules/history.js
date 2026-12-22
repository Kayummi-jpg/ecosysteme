/* Module : Histoire du XIXe siècle (1799-1914)
   - Cours en 14 chapitres (lecture, points clés, quiz)
   - Frise chronologique filtrable par région, personnages clés
   - Révision espacée (FSRS) : questions de cours, dates de la frise, personnages — débloqués quand un chapitre est lu
   - Défi chronologie : remettre des évènements dans l'ordre
   - Chronologie mondiale (évènements datés, « ce jour-là ») et personnalités : data/history-chrono.js, data/history-people.js
   Données : data/history19-course.js, history19-course-2.js, history19-timeline.js */
(function () {
  const S = App.store('h19');
  const H = () => window.ECO_H19 || { chapters: [], events: [], people: [] };
  const REGIONS = ['Europe', 'Amériques', 'Asie', 'Afrique', 'Moyen-Orient', 'Monde', 'Océanie'];
  const X = () => window.ECO_CHRONO || [];
  /** Personnalités de Wikidata, sans celles déjà présentées dans le cours */
  let PX = null;
  const people2 = () => { if (PX) return PX; if (!window.ECO_PEOPLE) return []; const known = H().people.map((p) => App.normalize(p[0])); return (PX = ECO_PEOPLE.filter((p) => { const n = App.normalize(p[1]); return !known.some((k) => k === n || (k.length > 6 && n.includes(k)) || (n.length > 6 && k.includes(n))); })); };
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const dm = (n) => n ? (n % 100 === 1 ? '1er' : n % 100) + ' ' + MOIS[Math.floor(n / 100) - 1] : '';
  const NK = new WeakMap(); // texte normalisé, calculé une seule fois par entrée (recherche sur de grandes listes)
  const searchKey = (o, text) => { let k = NK.get(o); if (k == null) NK.set(o, (k = App.normalize(text))); return k; };
  const wikiYear = (y) => 'https://fr.wikipedia.org/wiki/' + y;
  const y0 = () => (X()[0] || [1799])[0], y1 = () => (X()[X().length - 1] || [2000])[0]; // années couvertes
  const thisDay = () => { const d = new Date(); const k = (d.getMonth() + 1) * 100 + d.getDate(); return X().filter((e) => e[1] === k); };
  const chronoRow = (e) => `<div class="h19-ev-row static" style="--rc:${RC[e[3]] || 'var(--accent)'}"><b>${e[0]}</b><span>${e[1] ? `<span class="small muted">${dm(e[1])} · </span>` : ''}${App.esc(e[2])} <a class="ev-src" href="${wikiYear(e[4] ? encodeURIComponent(e[4].replace(/ /g, '_')) : e[0])}" target="_blank" rel="noopener">${e[4] ? App.esc(e[4]) : 'Source'}</a> ${App.reportBtn('Histoire', 'chrono:' + e[0] + ':' + e[1], e[0] + ' : ' + e[2])}</span></div>`;
  const RC = { 'Europe': '#2f5d8a', 'Amériques': '#3d7a5a', 'Asie': '#9a3f5a', 'Afrique': '#b07a1c', 'Moyen-Orient': '#6b4f8a', 'Monde': '#5a554c', 'Océanie': '#1f6f78' };
  const chap = (id) => H().chapters.find((c) => c.id === id);
  const read = () => S.get('read', {});
  const cards = () => S.get('cards', {});

  /** Toutes les cartes possibles d'un chapitre */
  function itemsOf(cid) {
    const out = [];
    const c = chap(cid); if (!c) return out;
    c.quiz.forEach((q, i) => out.push('h19:q:' + cid + ':' + i));
    H().events.forEach((e, i) => { if (e[3] === cid) out.push('h19:e:' + i); });
    H().people.forEach((p, i) => { if (p[4] === cid) out.push('h19:p:' + i); });
    return out;
  }
  function unlock(cid) {
    const now = Date.now();
    S.update('read', {}, (r) => Object.assign({}, r, { [cid]: r[cid] || now }));
    S.update('cards', {}, (cs) => { const n = Object.assign({}, cs); itemsOf(cid).forEach((id) => { if (!n[id]) n[id] = Object.assign(FSRS.newCard(id), { due: now + 86400000 }); }); return n; });
  }
  /** Construit une question à partir d'un id de carte */
  function question(id) {
    const p = id.split(':');
    if (p[1] === 'q') { const c = chap(p[2]); const q = c && c.quiz[+p[3]]; if (!q) return null; return { kind: 'Cours · ' + c.title, q: q.q, o: q.o, a: q.a, why: q.why }; }
    if (p[1] === 'e') {
      const e = H().events[+p[2]]; if (!e) return null;
      const years = new Set([e[0]]); const deltas = App.shuffle([1, 2, 3, 4, 5, 6, 8, 10, 12, 15, -1, -2, -3, -4, -5, -6, -8, -10, -12, -15]);
      for (const d of deltas) { const y = e[0] + d; if (y >= 1795 && y <= 1918) years.add(y); if (years.size >= 4) break; }
      const o = App.shuffle([...years]).map(String);
      return { kind: 'Date', q: 'En quelle année ?<div class="h19-ev">' + App.esc(e[1]) + '</div>', o, a: o.indexOf(String(e[0])), why: e[0] + ' · ' + e[2] };
    }
    if (p[1] === 'p') {
      const pp = H().people[+p[2]]; if (!pp) return null;
      const others = App.shuffle(H().people.filter((x) => x !== pp)).slice(0, 3);
      const o = App.shuffle([pp].concat(others)).map((x) => x[0]);
      return { kind: 'Personnage', q: 'Qui est-ce ?<div class="h19-ev">' + App.esc(pp[3]) + '</div>', o, a: o.indexOf(pp[0]), why: pp[0] + ' (' + pp[1] + ') — ' + pp[2] };
    }
    if (p[1] === 'w') {
      const pp = people2().find((x) => x[0] === p[2]) || (window.ECO_PEOPLE || []).find((x) => x[0] === p[2]); if (!pp) return null;
      const others = App.shuffle(people2().filter((x) => x !== pp && x[3] !== pp[3])).slice(0, 3);
      const o = App.shuffle([pp].concat(others)).map((x) => x[1]);
      return { kind: 'Personnalité', q: 'Qui est-ce ?<div class="h19-ev">' + App.esc(pp[3]) + '<div class="small muted">' + App.esc(pp[2]) + '</div></div>', o, a: o.indexOf(pp[1]), why: pp[1] + ' (' + pp[2] + ') — ' + pp[3] };
    }
    return null;
  }
  /** Question « en quelle année ? » tirée de la chronologie complète */
  function yearQuestion(e) {
    const ys = new Set([e[0]]); for (const d of App.shuffle([4, 7, 11, 16, 23, -4, -7, -11, -16, -23])) { const y = e[0] + d; if (y >= y0() && y <= y1()) ys.add(y); if (ys.size === 4) break; }
    const o = [...ys].sort((a, b) => a - b).map(String);
    return { kind: 'Chronologie', q: 'En quelle année ?<div class="h19-ev">' + App.esc(e[2]) + '</div>', o, a: o.indexOf(String(e[0])), why: (dm(e[1]) + ' ' + e[0]).trim() + ' · ' + e[3] };
  }

  /* ---------- Quiz générique (QCM) ---------- */
  function runQuiz(el, ids, opts, onEnd) {
    let i = 0, ok = 0, answered = false; const queue = ids.slice();
    const show = () => {
      if (i >= queue.length) {
        if (opts.onScore) opts.onScore(ok, queue.length);
        el.innerHTML = `<div class="card" style="text-align:center;padding:28px"><div class="big-mark">${App.icon('check', 24)}</div><h2>${ok} / ${queue.length}</h2><p class="muted">${opts.endText || ''}</p><button class="btn primary" id="hq-end">Terminer</button></div>`;
        el.querySelector('#hq-end').onclick = onEnd; return;
      }
      const qq = typeof queue[i] === 'string' ? question(queue[i]) : queue[i];
      if (!qq) { i++; return show(); }
      answered = false;
      el.innerHTML = `<div class="geo-top"><button class="icon-btn" id="hq-x">${App.icon('x')}</button><div class="progress" style="flex:1"><i style="width:${i / queue.length * 100}%"></i></div><span class="small faint">${i + 1} / ${queue.length}</span></div>
        <div class="card geo-q"><div class="small faint geo-mode">${App.esc(qq.kind || '')}</div><div class="h19-q">${qq.q}</div>
        <div class="geo-opts">${qq.o.map((a, k) => `<button class="quiz-opt" data-k="${k}"><span class="kbd">${k + 1}</span>${App.esc(a)}</button>`).join('')}</div><div id="hq-fb"></div></div>`;
      el.querySelector('#hq-x').onclick = onEnd;
      el.querySelectorAll('.quiz-opt').forEach((b) => b.onclick = () => {
        if (answered) return; answered = true; const good = +b.dataset.k === qq.a; if (good) ok++;
        b.classList.add(good ? 'right' : 'wrong'); el.querySelector(`.quiz-opt[data-k="${qq.a}"]`).classList.add('right');
        el.querySelectorAll('.quiz-opt').forEach((x) => x.disabled = true);
        if (opts.srs && typeof queue[i] === 'string') {
          const id = queue[i]; const c = cards()[id] || FSRS.newCard(id);
          S.update('cards', {}, (cs) => Object.assign({}, cs, { [id]: FSRS.review(c, good ? 3 : 1, Date.now(), 0.9) }));
          if (!good) queue.splice(Math.min(queue.length, i + 4), 0, id);
        }
        el.querySelector('#hq-fb').innerHTML = `<div class="geo-fb ${good ? 'ok' : 'ko'}">${good ? 'Exact !' : 'Raté.'}<div class="small" style="font-weight:400;margin-top:4px;color:var(--text)">${App.esc(qq.why || '')}</div><button class="btn primary sm" id="hq-next" style="margin-top:10px">Continuer</button> ${App.reportBtn('Histoire', typeof queue[i] === 'string' ? queue[i] : 'quiz:' + (qq.kind || ''), String(qq.q).replace(/<[^>]+>/g, ' ') + ' → ' + qq.o[qq.a] + ' · ' + (qq.why || ''))}</div>`;
        const n = el.querySelector('#hq-next'); n.onclick = () => { i++; show(); }; n.focus();
      });
    };
    const key = (e) => { if (!el.isConnected) return document.removeEventListener('keydown', key); if (!answered && /^[1-4]$/.test(e.key)) { const b = el.querySelector(`.quiz-opt[data-k="${+e.key - 1}"]`); if (b) b.click(); } };
    document.addEventListener('keydown', key);
    show();
  }

  /* ---------- Défi chronologie ---------- */
  function chrono(el, onEnd) {
    let round = 0, score = 0; const ROUNDS = 8;
    const unlockedChaps = Object.keys(read());
    const evPool = H().events.filter((e) => !unlockedChaps.length || unlockedChaps.includes(e[3]) || Math.random() < 0.3);
    const next = () => {
      if (round >= ROUNDS) {
        const best = S.get('chronoBest', 0); if (score > best) S.set('chronoBest', score);
        el.innerHTML = `<div class="card" style="text-align:center;padding:28px"><div class="big-mark">${App.icon('clock', 24)}</div><h2>${score} / ${ROUNDS} séries parfaites</h2><p class="muted">Record : ${Math.max(score, best)}</p><div class="row" style="justify-content:center;gap:8px"><button class="btn" id="ch-end">Retour</button><button class="btn primary" id="ch-again">Rejouer</button></div></div>`;
        el.querySelector('#ch-end').onclick = onEnd; el.querySelector('#ch-again').onclick = () => chrono(el, onEnd); return;
      }
      const pick = []; const years = new Set();
      for (const e of App.shuffle(evPool.length >= 8 ? evPool : H().events)) { if (!years.has(e[0])) { pick.push(e); years.add(e[0]); } if (pick.length === 4) break; }
      const order = []; let done = false;
      const draw = () => {
        el.innerHTML = `<div class="geo-top"><button class="icon-btn" id="ch-x">${App.icon('x')}</button><div class="progress" style="flex:1"><i style="width:${round / ROUNDS * 100}%"></i></div><span class="small faint">${round + 1} / ${ROUNDS}</span></div>
          <div class="card geo-q"><div class="small faint geo-mode">Touchez les évènements du plus ancien au plus récent</div>
          <div class="ch-list">${pick.map((e, k) => { const pos = order.indexOf(k); const right = done && [...pick].sort((a, b) => a[0] - b[0]).indexOf(e); return `<button class="ch-item ${pos >= 0 ? 'on' : ''} ${done ? (pos === right ? 'ok' : 'ko') : ''}" data-k="${k}"><span class="ch-num">${pos >= 0 ? pos + 1 : ''}</span><span>${App.esc(e[1])}${done ? `<b class="ch-year">${e[0]}</b>` : ''}</span></button>`; }).join('')}</div>
          ${done ? `<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn primary" id="ch-next">Suivant</button></div>` : `<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn ghost sm" id="ch-reset">Recommencer</button></div>`}</div>`;
        el.querySelector('#ch-x').onclick = onEnd;
        el.querySelectorAll('.ch-item').forEach((b) => b.onclick = () => {
          if (done) return; const k = +b.dataset.k; if (order.includes(k)) return; order.push(k);
          if (order.length === 4) { done = true; const sorted = [...pick].sort((a, b2) => a[0] - b2[0]); if (order.every((kk, idx) => pick[kk][0] === sorted[idx][0])) score++; }
          draw();
        });
        const r = el.querySelector('#ch-reset'); if (r) r.onclick = () => { order.length = 0; draw(); };
        const n = el.querySelector('#ch-next'); if (n) n.onclick = () => { round++; next(); };
      };
      draw();
    };
    next();
  }

  /* ---------- Pages ---------- */
  let tab = 'course', region = '', openChap = null, tlMode = 'cles', cy = null, cq = '';
  function render(el) {
    const now = Date.now(); const cs = cards();
    const due = Object.values(cs).filter((c) => c.due <= now);
    const nRead = Object.keys(read()).length;
    el.innerHTML = `
      <div class="page-head"><div><h1>Le XIXe siècle</h1><div class="sub">De Bonaparte à Sarajevo (1799-1914) · ${nRead}/${H().chapters.length} chapitres lus${due.length ? ' · <b>' + due.length + ' à réviser</b>' : ''}</div></div></div>
      <div class="tabs" id="h-tabs">${[['course', 'Cours'], ['timeline', 'Frise'], ['people', 'Personnages'], ['review', 'Réviser'], ['chrono', 'Défi chronologie']].map(([a, b]) => `<button data-t="${a}" class="${a === tab ? 'on' : ''}">${b}</button>`).join('')}</div>
      <div id="h-main"></div>`;
    const rerender = () => render(el);
    el.querySelector('#h-tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; openChap = null; rerender(); } };
    const main = el.querySelector('#h-main');
    const tlSeg = () => X().length ? `<div class="seg" id="tl-m" style="margin-bottom:12px"><button data-v="cles" class="${tlMode === 'cles' ? 'on' : ''}">Dates clés du cours</button><button data-v="full" class="${tlMode === 'full' ? 'on' : ''}">Chronologie ${y0()}-${y1()}</button></div>` : '';
    const bindSeg = () => { const s = main.querySelector('#tl-m'); if (s) s.onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) { tlMode = b.dataset.v; rerender(); } }; };
    if (tab === 'course') {
      if (openChap) return chapterView(main, chap(openChap), rerender);
      const rd = read(); const best = S.get('quizBest', {});
      main.innerHTML = `<div class="h19-chaps">${H().chapters.map((c, i) => `<button class="card h19-chap ${rd[c.id] ? 'done' : ''}" data-c="${c.id}" style="--rc:${RC[c.region] || 'var(--accent)'}">
        <span class="h19-n">${i + 1}</span><span class="h19-ct"><b>${App.esc(c.title)}</b><span class="small muted">${c.period} · ${c.region}${best[c.id] != null ? ' · quiz ' + best[c.id] + '/' + c.quiz.length : ''}</span></span>${rd[c.id] ? `<span class="h19-ok">${App.icon('check', 15)}</span>` : ''}</button>`).join('')}</div>`;
      main.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => { openChap = b.dataset.c; rerender(); window.scrollTo(0, 0); });
    } else if (tab === 'timeline' && tlMode === 'full') {
      if (cy == null) cy = y0() + (App.dayNumber() * 7) % (y1() - y0() + 1);
      const tdy = thisDay();
      main.innerHTML = `${tlSeg()}${tdy.length ? `<div class="card" style="margin-bottom:14px"><div class="card-title">${App.icon('calendar', 14)}Un ${dm(tdy[0][1])} dans l'histoire</div><div class="h19-tl compact">${tdy.map(chronoRow).join('')}</div></div>` : ''}
        <div class="card"><div class="row wrap" style="gap:8px;margin-bottom:10px"><button class="icon-btn" id="cy-p" aria-label="Année précédente">${App.icon('left')}</button><input type="number" id="cy" min="${y0()}" max="${y1()}" value="${cy}" style="width:96px" aria-label="Année"><button class="icon-btn" id="cy-n" aria-label="Année suivante">${App.icon('right')}</button><input type="search" id="cq" placeholder="Chercher dans ${X().length} évènements…" value="${App.esc(cq)}" style="flex:1;min-width:180px"><button class="btn" id="cy-quiz">${App.icon('target', 16)}Quiz des dates</button></div><div id="cy-l" class="h19-tl compact"></div><div class="small faint" id="cy-src" style="margin-top:10px"></div></div>`;
      const draw = () => {
        const q = App.normalize(cq); const l = q.length > 1 ? X().filter((e) => searchKey(e, e[2]).includes(q)) : X().filter((e) => e[0] === cy);
        main.querySelector('#cy-l').innerHTML = l.slice(0, 80).map(chronoRow).join('') || '<div class="empty">Aucun évènement.</div>';
        main.querySelector('#cy-src').innerHTML = (l.length > 80 ? (l.length - 80) + ' autres résultats : précisez la recherche. ' : '') + `Source : Wikipédia, pages d'années${q.length > 1 ? '' : ` (<a href="${wikiYear(cy)}" target="_blank" rel="noopener">${cy}</a>)`}, CC BY-SA 4.0.`;
      };
      const setY = (y) => { cy = Math.min(y1(), Math.max(y0(), y || y0())); cq = ''; main.querySelector('#cy').value = cy; main.querySelector('#cq').value = ''; draw(); };
      main.querySelector('#cy-p').onclick = () => setY(cy - 1); main.querySelector('#cy-n').onclick = () => setY(cy + 1); main.querySelector('#cy').onchange = (e) => setY(+e.target.value);
      main.querySelector('#cq').oninput = (e) => { cq = e.target.value; draw(); };
      main.querySelector('#cy-quiz').onclick = () => runQuiz(main, App.shuffle(X().filter((e) => e[2].length < 150 && !/\b(1[789]|20)\d\d\b/.test(e[2]))).slice(0, 10).map(yearQuestion), { endText: `Dix évènements pris au hasard entre ${y0()} et ${y1()}.` }, rerender);
      bindSeg(); draw();
    } else if (tab === 'timeline') {
      const evs = H().events.filter((e) => !region || e[2] === region).sort((a, b) => a[0] - b[0]);
      let html = tlSeg() + `<div class="row wrap" style="gap:6px;margin-bottom:14px"><button class="chip fx-cat ${!region ? 'on' : ''}" data-r="">Tout</button>${REGIONS.map((r) => `<button class="chip fx-cat ${region === r ? 'on' : ''}" data-r="${r}"><i class="dot" style="background:${RC[r]}"></i>${r}</button>`).join('')}</div><div class="h19-tl">`;
      let dec = null;
      evs.forEach((e) => { const d = Math.floor(e[0] / 10) * 10; if (d !== dec) { dec = d; html += `<div class="h19-dec">${d}s</div>`; } html += `<div class="h19-ev-row" data-c="${e[3]}" style="--rc:${RC[e[2]]}"><b>${e[0]}</b><span>${App.esc(e[1])}</span></div>`; });
      main.innerHTML = html + '</div>'; bindSeg();
      main.querySelectorAll('[data-r]').forEach((b) => b.onclick = () => { region = b.dataset.r; rerender(); });
      main.querySelectorAll('.h19-ev-row').forEach((r) => r.onclick = () => { tab = 'course'; openChap = r.dataset.c; rerender(); window.scrollTo(0, 0); });
    } else if (tab === 'people') {
      main.innerHTML = `<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(min(250px,100%),1fr));gap:10px">${H().people.map((p) => `<div class="card h19-person" data-c="${p[4]}"><b>${App.esc(p[0])}</b><div class="small muted">${p[1]} · ${App.esc(p[2])}</div><p class="small" style="margin:6px 0 0">${App.esc(p[3])}</p></div>`).join('')}</div>`;
      const P2 = people2(); if (P2.length) {
        const mine = P2.filter((p) => cs['h19:w:' + p[0]]).length;
        main.insertAdjacentHTML('beforeend', `<div class="card" style="margin-top:16px"><div class="row wrap" style="gap:8px;margin-bottom:10px"><div style="flex:1;min-width:200px"><h3>Autres grands noms</h3><div class="small muted">${P2.length} personnalités, de la plus connue à la moins connue · ${mine} dans vos révisions</div></div><button class="btn" id="p2-add" ${mine >= P2.length ? 'disabled' : ''}>${App.icon('plus', 14)}En apprendre 10</button></div><input type="search" id="p2-q" placeholder="Chercher un nom ou un métier…"><div id="p2-l" class="h19-p2"></div><div class="small faint" style="margin-top:8px">Source : Wikidata (CC0).</div></div>`);
        const draw = () => { const q = App.normalize(main.querySelector('#p2-q').value); const l = P2.filter((p) => !q || searchKey(p, p[1] + ' ' + p[3]).includes(q)); main.querySelector('#p2-l').innerHTML = l.slice(0, q ? 80 : 40).map((p) => `<div class="geo-place"><b>${App.esc(p[1])}</b><span class="small muted">${p[2]} · ${App.esc(p[3])} ${App.reportBtn('Histoire', 'personne:' + p[0], p[1] + ' (' + p[2] + ') : ' + p[3])}</span></div>`).join('') + (l.length > (q ? 80 : 40) ? `<p class="small faint">… et ${l.length - (q ? 80 : 40)} autres : utilisez la recherche.</p>` : ''); };
        main.querySelector('#p2-q').oninput = draw; draw();
        main.querySelector('#p2-add').onclick = () => { const t = Date.now(); const add = P2.filter((p) => !cs['h19:w:' + p[0]]).slice(0, 10); S.update('cards', {}, (o) => { const n = Object.assign({}, o); add.forEach((p) => { n['h19:w:' + p[0]] = Object.assign(FSRS.newCard('h19:w:' + p[0]), { due: t }); }); return n; }); App.toast(add.length + ' personnalités ajoutées aux révisions'); rerender(); };
      }
      main.querySelectorAll('.h19-person').forEach((c) => c.onclick = () => { tab = 'course'; openChap = c.dataset.c; rerender(); window.scrollTo(0, 0); });
    } else if (tab === 'review') {
      if (!Object.keys(cs).length) { main.innerHTML = `<div class="card empty"><div class="big-mark">${App.icon('book', 24)}</div>Lisez un chapitre et touchez « J'ai lu ce chapitre » : ses questions, dates et personnages rejoindront vos révisions.</div>`; return; }
      const ids = due.sort((a, b) => FSRS.currentR(a, now) - FSRS.currentR(b, now)).slice(0, 25).map((c) => c.id);
      if (!ids.length) {
        const nextDue = Math.min(...Object.values(cs).map((c) => c.due));
        main.innerHTML = `<div class="card empty"><div class="big-mark">${App.icon('check', 24)}</div>Tout est à jour. Prochaine révision ${FSRS.humanInterval(nextDue - now) ? 'dans ' + FSRS.humanInterval(nextDue - now) : 'bientôt'}.<div style="margin-top:12px"><button class="btn" id="h-extra">Réviser quand même 10 cartes</button></div></div>`;
        main.querySelector('#h-extra').onclick = () => runQuiz(main, App.shuffle(Object.keys(cs)).slice(0, 10), { srs: false, endText: 'Entraînement libre (sans effet sur le calendrier de révision).' }, rerender);
        return;
      }
      runQuiz(main, ids, { srs: true, endText: 'Les cartes ratées reviendront plus tôt, les autres s\'espacent.' }, rerender);
    } else {
      main.innerHTML = `<div class="card plan-card"><h3 style="margin-bottom:4px">Défi chronologie</h3><p class="small muted">8 séries de 4 évènements à remettre dans l'ordre. Record : <b>${S.get('chronoBest', 0)}</b> / 8. Les évènements des chapitres lus apparaissent en priorité.</p><button class="btn primary" id="ch-go">${App.icon('play', 16)}Commencer</button></div>`;
      main.querySelector('#ch-go').onclick = () => chrono(main, rerender);
    }
  }
  function chapterView(main, c, rerender) {
    const isRead = !!read()[c.id];
    const evs = H().events.filter((e) => e[3] === c.id).sort((a, b) => a[0] - b[0]);
    const idx = H().chapters.indexOf(c);
    main.innerHTML = `<button class="btn sm ghost" id="h-back">${App.icon('left', 14)}Chapitres</button>
      <article class="card h19-read" style="--rc:${RC[c.region]}"><div class="small faint">${c.period} · ${c.region}</div><h2>${App.esc(c.title)}</h2>${c.body}
        <div class="h19-keys"><div class="card-title">${App.icon('target', 14)}À retenir</div><ul>${c.keys.map((k) => `<li>${App.esc(k)}</li>`).join('')}</ul></div>
        ${evs.length ? `<div class="card-title" style="margin-top:18px">${App.icon('clock', 14)}Dates du chapitre</div><div class="h19-tl compact">${evs.map((e) => `<div class="h19-ev-row" style="--rc:${RC[e[2]]}"><b>${e[0]}</b><span>${App.esc(e[1])}</span></div>`).join('')}</div>` : ''}
        ${App.sourcesHtml('h19:' + c.id)}
        <div style="margin-top:10px">${App.reportBtn('Cours d\'histoire', 'h19:' + c.id, c.title)}</div>
        <div class="row wrap" style="gap:8px;margin-top:20px"><button class="btn ${isRead ? '' : 'primary'}" id="h-read">${App.icon('check', 16)}${isRead ? 'Lu — dans vos révisions' : 'J\'ai lu ce chapitre'}</button><button class="btn" id="h-quiz">${App.icon('target', 16)}Quiz du chapitre</button><span class="spacer"></span>
          ${idx < H().chapters.length - 1 ? `<button class="btn ghost" id="h-next">Chapitre suivant ${App.icon('right', 14)}</button>` : ''}</div>
      </article>`;
    main.querySelector('#h-back').onclick = () => { openChap = null; rerender(); };
    main.querySelector('#h-read').onclick = () => { unlock(c.id); App.toast('Ajouté aux révisions : ' + itemsOf(c.id).length + ' cartes'); rerender(); };
    main.querySelector('#h-quiz').onclick = () => runQuiz(main, c.quiz.map((q) => Object.assign({ kind: c.title }, q)), {
      onScore: (ok) => { S.update('quizBest', {}, (b) => Object.assign({}, b, { [c.id]: Math.max(ok, b[c.id] || 0) })); if (!read()[c.id]) unlock(c.id); },
      endText: 'Les questions de ce chapitre sont maintenant dans vos révisions espacées.',
    }, rerender);
    const n = main.querySelector('#h-next'); if (n) n.onclick = () => { openChap = H().chapters[idx + 1].id; rerender(); window.scrollTo(0, 0); };
  }

  App.registerModule({
    id: 'history',
    title: 'Histoire du XIXe',
    short: 'Histoire',
    icon: 'book',
    color: '#b07a1c',
    order: 34,
    widgetSize: 'sm',
    render,
    widget(el) {
      const ev = H().events; if (!ev.length) return;
      const tdy = thisDay().filter((x) => x[2].length < 150); const td = tdy.length ? tdy[new Date().getFullYear() % tdy.length] : null;
      const e = td ? [td[0], td[2]] : ev[(((App.dayNumber() * 13) % ev.length) + ev.length) % ev.length];
      const due = Object.values(cards()).filter((c) => c.due <= Date.now()).length;
      el.innerHTML = `<div class="small muted">${td ? 'Un ' + dm(td[1]) + ', il' : 'Il'} y a ${new Date().getFullYear() - e[0]} ans</div><div style="font-family:var(--font-display);font-size:24px;font-weight:600">${e[0]}</div><div style="margin-top:4px">${App.esc(e[1])}</div>
        <div class="small ${due ? '' : 'faint'}" style="margin-top:10px">${due ? due + ' carte(s) à réviser' : Object.keys(read()).length + ' / ' + H().chapters.length + ' chapitres lus'}</div>`;
    },
    widgetData() { return { dues: Object.values(cards()).map((c) => c.due), due: Object.values(cards()).filter((c) => c.due <= Date.now()).length, read: Object.keys(read()).length }; },
  });
})();
