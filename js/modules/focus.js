/* Module : Focus (minuteur Pomodoro)
   - Cycles travail / pause courte / pause longue, durées réglables
   - Rattacher une séance à une tâche (module Tâches) ou à un libellé libre
   - Le minuteur tourne même si l'on change de page (horodatage de fin, pas de décompte fragile)
   - Fin de séance : son doux + notification + journal des séances (synchronisé)
   - Statistiques : minutes du jour, semaine, série de jours, répartition par tâche
   État du minuteur : local à l'appareil (localStorage « ecofocus:state »), pour ne pas se battre entre appareils. */
(function () {
  const S = App.store('focus');
  const LS = 'ecofocus:state';
  const DEF = { work: 25, short: 5, long: 15, every: 4, autoNext: false, sound: true };
  const PH = { work: { n: 'Concentration', c: '#b4532a' }, short: { n: 'Pause courte', c: '#3d7a5a' }, long: { n: 'Pause longue', c: '#2f5d8a' } };
  const prefs = () => Object.assign({}, DEF, S.get('prefs', {}));
  const sessions = () => S.get('sessions', []);
  const getState = () => { try { return Object.assign({ phase: 'work', running: false, endAt: 0, remaining: null, count: 0, taskId: null, label: '' }, JSON.parse(localStorage.getItem(LS) || '{}')); } catch (e) { return { phase: 'work', running: false, count: 0 }; } };
  const setState = (s) => localStorage.setItem(LS, JSON.stringify(s));
  const phaseMs = (ph) => prefs()[ph] * 60000;
  // durée de la séance en cours, figée au démarrage (un réglage changé en route ne la modifie pas)
  const totalMs = (st) => st.total || phaseMs(st.phase);
  const remainingMs = (st) => st.running ? Math.max(0, st.endAt - Date.now()) : (st.remaining != null ? st.remaining : phaseMs(st.phase));
  const fmt = (ms) => { const s = Math.ceil(ms / 1000); return App.pad(Math.floor(s / 60)) + ':' + App.pad(s % 60); };
  const td = () => App.dateKey();

  function taskTitle(st) {
    if (st.taskId && App.tasks) { const t = App.tasks.items().find((x) => x.id === st.taskId); if (t) return t.title; }
    return st.label || '';
  }
  function start() { const st = getState(); if (st.running) return; const rem = remainingMs(st); st.running = true; st.total = totalMs(st); st.endAt = Date.now() + rem; st.remaining = null; setState(st); ensureAudio(); tick(); }
  function pause() { const st = getState(); if (!st.running) return; st.remaining = Math.max(0, st.endAt - Date.now()); st.running = false; setState(st); tick(); }
  function reset() { const st = getState(); st.running = false; st.remaining = null; st.total = null; setState(st); tick(); }
  function setPhase(ph) { const st = getState(); st.phase = ph; st.running = false; st.remaining = null; st.total = null; setState(st); tick(); }
  /** Interrompre une séance de travail : on garde les minutes faites si ≥ 5 */
  function stopEarly() {
    const st = getState(); if (st.phase !== 'work') return reset();
    const done = totalMs(st) - remainingMs(st);
    if (done >= 5 * 60000) logSession(Math.round(done / 60000), st, true);
    reset();
  }
  function logSession(min, st, partial, end) {
    S.update('sessions', [], (l) => l.concat({ at: (end || Date.now()) - min * 60000, min, task: taskTitle(st) || null, taskId: st.taskId || null, partial: !!partial }).slice(-4000));
  }
  function complete() {
    const st = getState(); const p = prefs();
    if (st.phase === 'work') {
      // daté de la vraie fin, même si l'app n'est rouverte que plus tard
      logSession(Math.round(totalMs(st) / 60000), st, false, st.endAt);
      st.count = (st.count || 0) + 1;
      st.phase = st.count % p.every === 0 ? 'long' : 'short';
      ring('Séance terminée', 'Place à une ' + PH[st.phase].n.toLowerCase() + ' de ' + p[st.phase] + ' min.');
    } else {
      st.phase = 'work';
      ring('Pause terminée', 'On reprend ? ' + p.work + ' min de concentration.');
    }
    st.remaining = null;
    st.running = !!p.autoNext; st.total = st.running ? phaseMs(st.phase) : null; st.endAt = Date.now() + phaseMs(st.phase);
    setState(st);
  }

  /* ---------- Son & notification ---------- */
  let actx = null;
  function ensureAudio() { try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) { /* */ } }
  function bell() {
    if (!prefs().sound || !actx) return;
    [0, 0.35, 0.7].forEach((t, i) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.value = [660, 880, 990][i];
      g.gain.setValueAtTime(0.0001, actx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.25, actx.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + t + 1.2);
      o.connect(g); g.connect(actx.destination); o.start(actx.currentTime + t); o.stop(actx.currentTime + t + 1.3);
    });
  }
  function ring(title, body) {
    bell(); App.toast(title + ' — ' + body, 5000);
    if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
      const opts = { body, icon: 'icons/icon-192.png', tag: 'focus' };
      if (navigator.serviceWorker) navigator.serviceWorker.ready.then((r) => r.showNotification(title, opts)).catch(() => {});
    }
  }

  /* ---------- Horloge globale ---------- */
  let timer = null; let baseTitle = null, timerTitle = null;
  function tick() {
    const st = getState();
    if (st.running && Date.now() >= st.endAt) {
      complete();
      const page = document.querySelector('.view-focus'); if (page) return render(page); // cycle, stats et boutons à jour
    }
    const s2 = getState(); const rem = remainingMs(s2); const total = totalMs(s2);
    document.querySelectorAll('[data-fc-time]').forEach((x) => x.textContent = fmt(rem));
    document.querySelectorAll('[data-fc-phase]').forEach((x) => x.textContent = PH[s2.phase].n);
    document.querySelectorAll('[data-fc-ring]').forEach((x) => { const c = 2 * Math.PI * 120; x.style.strokeDasharray = c; x.style.strokeDashoffset = c * (1 - rem / total); x.style.stroke = PH[s2.phase].c; });
    document.querySelectorAll('[data-fc-toggle]').forEach((x) => { x.innerHTML = s2.running ? App.icon('pause', 18) + 'Pause' : App.icon('play', 18) + (s2.remaining != null ? 'Reprendre' : 'Démarrer'); });
    document.querySelectorAll('[data-fc-phasebtn]').forEach((x) => x.classList.toggle('on', x.dataset.fcPhasebtn === s2.phase));
    // titre de l'onglet : temps restant quand ça tourne
    if (s2.running) { if (document.title !== timerTitle) baseTitle = document.title; document.title = timerTitle = fmt(rem) + ' · ' + PH[s2.phase].n; }
    else if (timerTitle != null) { if (document.title === timerTitle) document.title = baseTitle; timerTitle = null; }
  }

  /* ---------- Statistiques ---------- */
  function stats() {
    const ss = sessions(); const k = td();
    const byDay = {}; ss.forEach((s) => { const d = App.dateKey(new Date(s.at)); byDay[d] = (byDay[d] || 0) + s.min; });
    let streak = 0; const d = new Date(); if (!byDay[k]) d.setDate(d.getDate() - 1);
    while (byDay[App.dateKey(d)]) { streak++; d.setDate(d.getDate() - 1); }
    const todayS = ss.filter((s) => App.dateKey(new Date(s.at)) === k);
    return { byDay, streak, todayMin: byDay[k] || 0, todayN: todayS.filter((s) => !s.partial).length, totalH: Math.round(ss.reduce((a, s) => a + s.min, 0) / 6) / 10 };
  }

  function settings(onDone) {
    const p = prefs();
    const num = (id, v, min, max) => `<input type="number" id="${id}" value="${v}" min="${min}" max="${max}" style="width:90px">`;
    const m = App.modal('Réglages du minuteur', `<div class="fields">
      <label class="field"><span>Concentration (min)</span>${num('f-w', p.work, 5, 120)}</label>
      <label class="field"><span>Pause courte (min)</span>${num('f-s', p.short, 1, 30)}</label>
      <label class="field"><span>Pause longue (min)</span>${num('f-l', p.long, 5, 60)}</label>
      <label class="field"><span>Pause longue toutes les</span>${num('f-e', p.every, 2, 8)}</label>
      <label class="field full row"><input type="checkbox" id="f-a" ${p.autoNext ? 'checked' : ''}> Enchaîner automatiquement la phase suivante</label>
      <label class="field full row"><input type="checkbox" id="f-snd" ${p.sound ? 'checked' : ''}> Son à la fin d'une phase</label></div>
      <div class="row wrap" style="margin-top:10px">${[[25, 5, 15, '25 / 5 (classique)'], [50, 10, 20, '50 / 10'], [90, 20, 30, '90 / 20 (travail profond)']].map(([w, s, l, n]) => `<button class="chip" style="cursor:pointer" data-pre="${w},${s},${l}">${n}</button>`).join('')}</div>
      <div class="row" style="margin-top:16px"><span class="spacer"></span><button class="btn primary" id="f-save">Enregistrer</button></div>`);
    const $ = (s) => m.el.querySelector(s);
    m.el.querySelectorAll('[data-pre]').forEach((b) => b.onclick = () => { const [w, s, l] = b.dataset.pre.split(','); $('#f-w').value = w; $('#f-s').value = s; $('#f-l').value = l; });
    $('#f-save').onclick = () => {
      const c = (v, a, b) => Math.max(a, Math.min(b, +v || a));
      const st = getState(); const before = phaseMs(st.phase);
      S.set('prefs', { work: c($('#f-w').value, 5, 120), short: c($('#f-s').value, 1, 30), long: c($('#f-l').value, 5, 60), every: c($('#f-e').value, 2, 8), autoNext: $('#f-a').checked, sound: $('#f-snd').checked });
      // une séance en pause n'est remise à zéro que si sa durée a été changée
      if (!st.running && phaseMs(st.phase) !== before) { st.remaining = null; st.total = null; setState(st); }
      m.close(); onDone && onDone();
    };
  }

  function render(el, params) {
    const st = getState();
    if (params && params[0] && App.tasks) { const t = App.tasks.items().find((x) => x.id === params[0]); if (t) { st.taskId = t.id; st.label = ''; setState(st); } }
    const p = prefs(); const sx = stats();
    const all = App.tasks ? App.tasks.open() : [];
    // tâche terminée ou supprimée entre-temps : on la détache en gardant son nom
    if (st.taskId && App.tasks && !all.some((t) => t.id === st.taskId)) { st.label = taskTitle(st); st.taskId = null; setState(st); }
    const open = all.slice(0, 40);
    if (st.taskId && !open.some((t) => t.id === st.taskId)) open.push(all.find((t) => t.id === st.taskId));
    const cycle = Array.from({ length: p.every }, (_, i) => `<i class="${i < (st.count || 0) % p.every ? 'on' : ''}"></i>`).join('');
    el.innerHTML = `
      <div class="page-head"><div><h1>Focus</h1><div class="sub">${sx.todayMin} min aujourd'hui · ${sx.todayN} séance(s)${sx.streak > 1 ? ' · série de ' + sx.streak + ' jours' : ''}</div></div>
        <span class="spacer"></span><button class="icon-btn" id="fc-set" aria-label="Réglages">${App.icon('settings')}</button></div>
      <div class="fc-layout">
        <div class="card fc-main">
          <div class="seg" style="margin:0 auto 18px;display:flex;width:max-content">${Object.entries(PH).map(([k, v]) => `<button data-fc-phasebtn="${k}" class="${k === st.phase ? 'on' : ''}">${v.n}</button>`).join('')}</div>
          <div class="fc-ring"><svg viewBox="0 0 260 260"><circle cx="130" cy="130" r="120" class="fc-track"/><circle cx="130" cy="130" r="120" class="fc-prog" data-fc-ring transform="rotate(-90 130 130)"/></svg>
            <div class="fc-center"><div class="fc-time" data-fc-time>--:--</div><div class="small muted" data-fc-phase></div><div class="fc-cycle">${cycle}</div></div></div>
          <div class="row" style="justify-content:center;gap:10px;margin-top:18px">
            <button class="icon-btn" id="fc-reset" title="Réinitialiser">${App.icon('undo')}</button>
            <button class="btn primary fc-go" id="fc-toggle" data-fc-toggle></button>
            <button class="icon-btn" id="fc-skip" title="Passer à la phase suivante">${App.icon('right')}</button></div>
          ${st.phase === 'work' && (st.running || st.remaining != null) ? `<div style="text-align:center;margin-top:10px"><button class="btn sm ghost" id="fc-stop">Arrêter et garder les minutes faites</button></div>` : ''}
          <div class="fc-task">
            <label class="field"><span>Sur quoi je travaille</span>
            <select id="fc-task"><option value="">— Libellé libre —</option>${open.map((t) => `<option value="${t.id}" ${t.id === st.taskId ? 'selected' : ''}>${App.esc(t.title)}</option>`).join('')}</select></label>
            <input type="text" id="fc-label" placeholder="Ex. Révision du chinois" value="${App.esc(st.label || '')}" class="${st.taskId ? 'hidden' : ''}" style="margin-top:8px">
            ${st.taskId ? `<button class="btn sm" id="fc-done" style="margin-top:8px">${App.icon('check', 14)}Marquer la tâche comme faite</button>` : ''}
          </div>
        </div>
        <div class="stack">
          <div class="card"><div class="card-title">${App.icon('chart', 15)}7 derniers jours</div><div id="fc-week"></div></div>
          <div class="card"><div class="card-title">${App.icon('target', 15)}Par sujet (7 j)</div><div id="fc-topics"></div></div>
          <div class="card flat"><div class="card-title">${App.icon('brain', 15)}Bien se concentrer</div>
            <ul class="small muted fc-tips"><li>Une seule tâche, définie avant de lancer le minuteur.</li><li>Téléphone hors de vue : sa simple présence peut réduire un peu la mémoire de travail disponible (Ward et al., 2017 ; effet faible et débattu).</li><li>Pendant la pause, levez-vous et regardez au loin, sans écran.</li><li>Notez les distractions sur papier au lieu d'y céder ; traitez-les à la pause.</li><li>Après 3–4 cycles, une vraie pause longue évite la baisse de vigilance.</li></ul></div>
        </div></div>`;
    const rerender = () => render(el);
    const $ = (s) => el.querySelector(s);
    $('#fc-toggle').onclick = () => { getState().running ? pause() : start(); rerender(); };
    $('#fc-reset').onclick = () => { reset(); rerender(); };
    $('#fc-skip').onclick = () => { const s = getState(); const ph = s.phase === 'work' ? ((s.count + 1) % p.every === 0 ? 'long' : 'short') : 'work'; setPhase(ph); rerender(); };
    el.querySelectorAll('[data-fc-phasebtn]').forEach((b) => b.onclick = () => { setPhase(b.dataset.fcPhasebtn); rerender(); });
    const stop = $('#fc-stop'); if (stop) stop.onclick = () => { stopEarly(); rerender(); };
    $('#fc-set').onclick = () => settings(rerender);
    $('#fc-task').onchange = (e) => { const s = getState(); s.taskId = e.target.value || null; setState(s); rerender(); };
    $('#fc-label').oninput = (e) => { const s = getState(); s.label = e.target.value; setState(s); };
    const dn = $('#fc-done'); if (dn) dn.onclick = () => { const s = getState(); App.tasks.toggleDone(s.taskId); s.taskId = null; setState(s); rerender(); };
    // Semaine
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return App.dateKey(d); });
    const mins = days.map((d) => sx.byDay[d] || 0); const mx = Math.max(25, ...mins);
    $('#fc-week').innerHTML = `<div class="mini-bars tall">${mins.map((v, i) => `<div title="${v} min"><i style="height:${v / mx * 100}%"></i><span>${App.parseKey(days[i]).toLocaleDateString('fr-FR', { weekday: 'narrow' })}</span></div>`).join('')}</div>
      <div class="stats" style="margin-top:12px"><div class="stat"><b>${Math.round(mins.reduce((a, b) => a + b, 0) / 6) / 10}</b><span>heures cette semaine</span></div><div class="stat"><b>${sx.totalH}</b><span>heures au total</span></div></div>`;
    const lim = Date.now() - 7 * 86400000; const by = {};
    sessions().filter((s) => s.at > lim).forEach((s) => { const k = s.task || 'Sans libellé'; by[k] = (by[k] || 0) + s.min; });
    const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 6); const tm = Math.max(1, ...top.map((x) => x[1]));
    $('#fc-topics').innerHTML = top.length ? top.map(([k, v]) => `<div class="fc-topic"><div class="row"><span class="small" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${App.esc(k)}</span><span class="spacer"></span><span class="small faint">${v} min</span></div><div class="progress"><i style="width:${v / tm * 100}%"></i></div></div>`).join('') : '<div class="small muted">Pas encore de séance cette semaine.</div>';
    tick();
  }

  App.registerModule({
    id: 'focus',
    title: 'Focus',
    short: 'Focus',
    icon: 'timer',
    color: '#b4532a',
    order: 16,
    widgetSize: 'sm',
    render,
    init() {
      clearInterval(timer); timer = setInterval(tick, 1000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
    },
    widget(el) {
      const st = getState(); const sx = stats();
      el.innerHTML = `<div style="text-align:center"><div class="fc-time sm" data-fc-time>${fmt(remainingMs(st))}</div><div class="small muted" data-fc-phase>${PH[st.phase].n}</div>
        ${taskTitle(st) ? `<div class="small" style="margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${App.esc(taskTitle(st))}</div>` : ''}
        <button class="btn sm primary" data-fc-toggle style="margin-top:10px"></button>
        <div class="small faint" style="margin-top:8px">${sx.todayMin} min aujourd'hui</div></div>`;
      el.querySelector('[data-fc-toggle]').onclick = () => { getState().running ? pause() : start(); };
      tick();
    },
    widgetData() { const st = getState(); const sx = stats(); return { running: st.running, endAt: st.running ? st.endAt : null, phase: PH[st.phase].n, todayMin: sx.todayMin, streak: sx.streak }; },
  });
  App.focus = { stats };
})();
