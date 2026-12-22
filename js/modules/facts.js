/* Module : Le saviez-vous ? — un fait étonnant par jour
   Données : data/facts-*.js → window.ECO_FACTS = [[catégorie, fait, précision, article Wikipédia source], …]
   facts-1 à 4 : 403 faits rédigés pour l'app, chacun vérifié avec la source jointe (sauf quelques-uns affichés « Sans source jointe ») ; facts-wiki-* : « Le saviez-vous ? » de Wikipédia.
   Le fait du jour dépend seulement de la date (identique sur tous les appareils, sans synchro).
   Stockage : fav (ids favoris), known ({id: 1 = je savais, 0 = je ne savais pas}) */
(function () {
  const S = App.store('facts');
  const F = () => window.ECO_FACTS || [];
  const OFFSET = 1085; // aligne le fait n°0 sur le 21/12/2026
  const CATS = {
    espace: ['Espace', '#2f5d8a'], animaux: ['Animaux', '#3d7a5a'], corps: ['Corps humain', '#9a3f5a'], science: ['Science', '#1f6f78'],
    histoire: ['Histoire', '#b07a1c'], langues: ['Langues', '#6b4f8a'], 'géo': ['Géographie', '#3d7a5a'], tech: ['Technologie', '#5a554c'],
    art: ['Art & culture', '#9a3f5a'], cuisine: ['Cuisine', '#b4532a'], maths: ['Maths', '#2f5d8a'], nature: ['Nature', '#3d7a5a'],
    sport: ['Sport', '#b4532a'], divers: ['Divers', '#5a554c'],
  };
  const idxFor = (d) => { const n = F().length; return n ? (((App.dayNumber(d) - OFFSET) % n) + n) % n : 0; };
  const cat = (c) => CATS[c] || [c, 'var(--accent)'];
  const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };

  const srcName = (t) => /^https?:/.test(t) ? t.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] : t;
  const wikiUrl = (t) => /^https?:/.test(t) ? t : 'https://fr.wikipedia.org/wiki/' + encodeURIComponent(t.charAt(0).toUpperCase() + t.trim().slice(1).replace(/ /g, '_'));
  const NK = new WeakMap(); // texte normalisé, calculé une seule fois par fait (recherche sur ~8 000 faits)
  const searchKey = (f) => { let k = NK.get(f); if (k == null) NK.set(f, (k = App.normalize(f[1] + ' ' + (f[3] || '')))); return k; };
  function factHtml(i, big) {
    const f = F()[i]; if (!f) return '';
    const [name, color] = cat(f[0]);
    const fav = (S.get('fav', [])).includes(i);
    return `<div class="fact ${big ? 'big' : ''}" style="--fc:${color}">
      <div class="fact-cat"><i class="dot" style="background:${color}"></i>${name}<span class="faint">· n° ${i + 1}</span></div>
      <p class="fact-text">${App.esc(f[1])}</p>
      ${f[2] ? `<p class="fact-more">${App.esc(f[2])}</p>` : ''}
      <div class="row wrap small fact-src">${f[3] ? `<a href="${App.esc(wikiUrl(f[3]))}" target="_blank" rel="noopener">Source : ${App.esc(srcName(f[3]))}</a>` : '<span class="faint">Sans source jointe</span>'}<span class="spacer"></span>${App.reportBtn('Anecdote', 'facts:' + (i + 1), f[1])}</div>
      ${big ? `<div class="row wrap fact-acts">
        <button class="btn sm ${S.get('known', {})[i] === 1 ? 'primary' : ''}" data-k="1">Je savais</button>
        <button class="btn sm ${S.get('known', {})[i] === 0 ? 'primary' : ''}" data-k="0">Je ne savais pas !</button>
        <span class="spacer"></span>
        <button class="icon-btn" data-fav aria-label="Favori" title="Favori" style="${fav ? 'color:#b07a1c' : ''}">${App.icon('star', 18)}</button>
        <button class="icon-btn" data-speak aria-label="Écouter">${App.icon('volume', 18)}</button></div>` : ''}
    </div>`;
  }
  function bindFact(box, i, rerender) {
    box.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { S.update('known', {}, (k) => Object.assign({}, k, { [i]: +b.dataset.k })); rerender(); });
    const fb = box.querySelector('[data-fav]'); if (fb) fb.onclick = () => { S.update('fav', [], (l) => l.includes(i) ? l.filter((x) => x !== i) : l.concat(i)); rerender(); };
    const sp = box.querySelector('[data-speak]'); if (sp) sp.onclick = () => App.speak(F()[i][1] + ' ' + (F()[i][2] || ''), 'fr-FR', 1);
  }

  let tab = 'today', catFilter = '', randomI = null, exq = '', exn = 20, exSeed = Math.floor(Math.random() * 1e6);
  function render(el) {
    const today = idxFor(new Date());
    const known = S.get('known', {}); const seen = Object.keys(known).length; const surprised = Object.values(known).filter((v) => v === 0).length;
    el.innerHTML = `
      <div class="page-head"><div><h1>Le saviez-vous ?</h1><div class="sub">${F().length} faits · un nouveau chaque jour pendant ${Math.floor(F().length / 365)} ans${seen ? ` · ${surprised} découverte(s) sur ${seen}` : ''}</div></div></div>
      <div class="tabs" id="fx-tabs">${[['today', 'Aujourd\'hui'], ['explore', 'Explorer'], ['past', 'Jours précédents'], ['fav', 'Favoris'], ['random', 'Au hasard']].map(([a, b]) => `<button data-t="${a}" class="${a === tab ? 'on' : ''}">${b}</button>`).join('')}</div>
      <div id="fx-main"></div>`;
    const rerender = () => render(el);
    el.querySelector('#fx-tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; if (tab === 'random') randomI = null; rerender(); } };
    const main = el.querySelector('#fx-main');
    if (tab === 'today') {
      main.innerHTML = `<div class="card fact-card">${factHtml(today, true)}</div>
        <div class="small muted" style="margin-top:12px">Demain : un fait de la catégorie <b>${cat(F()[idxFor(addDays(1))][0])[0]}</b>.</div>`;
      bindFact(main, today, rerender);
    } else if (tab === 'past') {
      // uniquement les jours déjà passés depuis la mise en place (pas de « spoiler » des jours à venir)
      const firstDay = App.parseKey('2026-12-21');
      const days = []; for (let k = 1; k <= 365; k++) { const d = addDays(-k); if (d < firstDay) break; days.push(d); }
      main.innerHTML = `<div class="row wrap" style="margin-bottom:12px;gap:6px"><button class="chip fx-cat ${!catFilter ? 'on' : ''}" data-c="">Toutes</button>${Object.entries(CATS).map(([k, v]) => `<button class="chip fx-cat ${catFilter === k ? 'on' : ''}" data-c="${k}"><i class="dot" style="background:${v[1]}"></i>${v[0]}</button>`).join('')}</div>` +
        (days.length ? days.map((d) => ({ d, i: idxFor(d) })).filter((o) => !catFilter || F()[o.i][0] === catFilter)
          .map((o) => `<div class="card fact-row"><div class="small faint" style="margin-bottom:4px">${o.d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</div>${factHtml(o.i)}</div>`).join('') || '<div class="card empty">Aucun fait dans cette catégorie pour l\'instant.</div>'
          : '<div class="card empty">Les faits des jours précédents apparaîtront ici, jour après jour.</div>');
      main.querySelectorAll('.fx-cat').forEach((b) => b.onclick = () => { catFilter = b.dataset.c; rerender(); });
    } else if (tab === 'explore') {
      const cnt = {}; F().forEach((f) => { cnt[f[0]] = (cnt[f[0]] || 0) + 1; });
      main.innerHTML = `<input type="search" id="fx-q" placeholder="Chercher dans ${F().length} faits…" value="${App.esc(exq)}" style="margin-bottom:10px">
        <div class="row wrap" style="margin-bottom:12px;gap:6px"><button class="chip fx-cat ${!catFilter ? 'on' : ''}" data-c="">Toutes</button>${Object.entries(CATS).map(([k, v]) => `<button class="chip fx-cat ${catFilter === k ? 'on' : ''}" data-c="${k}"><i class="dot" style="background:${v[1]}"></i>${v[0]} <span class="faint">${cnt[k] || 0}</span></button>`).join('')}</div><div id="fx-list"></div>`;
      // ordre mélangé mais stable pendant la visite, pour picorer sans tomber toujours sur les mêmes
      const mix = (i) => (Math.imul(i + exSeed, 2654435761) >>> 0);
      const draw = () => {
        const q = App.normalize(exq); const hits = [];
        F().forEach((f, i) => { if ((!catFilter || f[0] === catFilter) && (!q || searchKey(f).includes(q))) hits.push(i); });
        hits.sort((a, b) => mix(a) - mix(b));
        const box = main.querySelector('#fx-list');
        box.innerHTML = hits.slice(0, exn).map((i) => `<div class="card fact-row">${factHtml(i)}</div>`).join('') + (hits.length > exn ? `<div style="text-align:center"><button class="btn" id="fx-more">Voir plus (${hits.length - exn})</button></div>` : hits.length ? '' : '<div class="card empty">Aucun fait trouvé.</div>');
        const mo = box.querySelector('#fx-more'); if (mo) mo.onclick = () => { exn += 30; draw(); };
      };
      main.querySelectorAll('.fx-cat').forEach((b) => b.onclick = () => { catFilter = b.dataset.c; exn = 20; rerender(); });
      let tm; main.querySelector('#fx-q').oninput = (e) => { exq = e.target.value; exn = 20; clearTimeout(tm); tm = setTimeout(draw, 180); };
      draw();
    } else if (tab === 'fav') {
      const fav = S.get('fav', []);
      main.innerHTML = fav.length ? fav.slice().reverse().map((i) => `<div class="card fact-row">${factHtml(i)}</div>`).join('') : `<div class="card empty"><div class="big-mark">${App.icon('star', 24)}</div>Touchez l'étoile d'un fait pour le garder ici.</div>`;
    } else {
      if (randomI == null) randomI = Math.floor(Math.random() * F().length);
      main.innerHTML = `<div class="card fact-card">${factHtml(randomI, true)}</div><div style="text-align:center;margin-top:14px"><button class="btn" id="fx-next">${App.icon('repeat', 16)}Un autre</button></div>`;
      bindFact(main, randomI, rerender);
      main.querySelector('#fx-next').onclick = () => { randomI = null; rerender(); };
    }
  }

  App.registerModule({
    id: 'facts',
    title: 'Le saviez-vous ?',
    short: 'Faits',
    icon: 'sparkles',
    color: '#b07a1c',
    order: 22,
    widgetSize: 'md',
    render,
    widget(el) {
      const i = idxFor(new Date());
      el.innerHTML = factHtml(i, false);
    },
    widgetData() { const f = F()[idxFor(new Date())] || []; return { cat: cat(f[0])[0], text: f[1], more: f[2] || '', src: f[3] || '' }; },
  });
})();
