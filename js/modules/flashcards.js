/* =====================================================================
   MODULE « FLASHCARDS » — vos propres cartes, façon Anki
   ---------------------------------------------------------------------
   - Paquets (couleur, nouvelles cartes / jour, révisions max, voix)
   - Saisie : recto / verso (texte + photo), carte inverse, réponse à taper,
     ajout en masse (« mot ; traduction » par ligne, export texte Anki)
   - Photo → cartes :
       · photo = question ou photo = réponse
       · masquage de zones (« image occlusion ») : une carte par zone
       · liste de vocabulaire lue par OCR (Tesseract.js, chargé à la demande)
   - Révision : Échoué / Difficile / Réussi / Facile + intervalle affiché,
     file Anki (en cours → à revoir + nouvelles), annuler, modifier, suspendre
   - Planification FSRS (js/lib/fsrs.js), journée qui bascule à 4 h
   Données : textes dans localStorage (eco:flash:*), photos dans IndexedDB
   (« eco-flash ») — la sauvegarde du module inclut les photos.
   ===================================================================== */
(function () {
  'use strict';
  const S = App.store('flash');
  const esc = App.esc;
  const DAY = 86400000;
  const COLORS = ['#6b4f8a', '#2f5d8a', '#1f6f78', '#3d7a5a', '#b07a1c', '#b4532a', '#9a3f5a', '#5a554c'];
  const VOICES = [['', 'Aucune'], ['en-GB', 'Anglais'], ['en-US', 'Anglais (US)'], ['fr-FR', 'Français'], ['es-ES', 'Espagnol'], ['ru-RU', 'Russe'], ['zh-CN', 'Chinois'], ['de-DE', 'Allemand'], ['it-IT', 'Italien'], ['pt-PT', 'Portugais'], ['ja-JP', 'Japonais']];
  const OCR_LANGS = [['fra+eng', 'Français + anglais'], ['eng', 'Anglais'], ['spa+fra', 'Espagnol + français'], ['rus+fra', 'Russe + français'], ['chi_sim+fra', 'Chinois + français'], ['deu+fra', 'Allemand + français']];
  const GRADES = [[1, 'Échoué', 'g1'], [2, 'Difficile', 'g2'], [3, 'Réussi', 'g3'], [4, 'Facile', 'g4']];
  const STATE_FR = { new: 'Nouvelle', learning: 'En cours', review: 'À revoir' };

  /* ---------------- Données ---------------- */
  const prefs = () => Object.assign({ retention: 0.9, learnAhead: 20 }, S.get('prefs', {}));
  const decks = () => S.get('decks', []);
  const saveDecks = (d) => S.set('decks', d);
  const deckById = (id) => decks().find((d) => d.id === id);
  const cards = () => S.get('cards', {});
  const putCards = (list) => S.update('cards', {}, (all) => { list.forEach((c) => { all[c.id] = c; }); return all; });
  const delCards = (ids) => S.update('cards', {}, (all) => { ids.forEach((id) => delete all[id]); return all; });
  const log = () => S.get('log', []);
  const addLog = (e) => S.update('log', [], (l) => { l.push(e); return l.length > 12000 ? l.slice(-10000) : l; });
  // Entrée du journal : [horodatage, idCarte, note, étatAvant, idPaquet]

  // Paquet par défaut avec un id fixe : identique sur tous les appareils (pas de doublon à la synchro)
  const DEFAULT_DECK = { id: 'general', color: COLORS[0], created: 0 };
  /* Paquets créés automatiquement sur chaque appareil avant la synchro (ids différents) :
     on les réunit sous leur id fixe, cartes comprises. */
  function unifyDecks() {
    const ds = decks(); const moved = {};
    [['Général', 'general'], ['Claude & Claude Code', 'claude']].forEach(([name, fid]) => {
      const same = ds.filter((d) => d.name === name && d.id !== fid);
      if (!same.length) return;
      if (!ds.some((d) => d.id === fid)) ds.push(Object.assign({}, same[0], { id: fid }));
      same.forEach((d) => { moved[d.id] = fid; });
    });
    if (!Object.keys(moved).length) return;
    saveDecks(ds.filter((d) => !moved[d.id]));
    S.update('cards', {}, (all) => { Object.values(all).forEach((c) => { if (moved[c.deck]) c.deck = moved[c.deck]; }); return all; });
  }
  function newDeck(name, extra) {
    const d = Object.assign({ id: App.uid(), name: name || 'Nouveau paquet', color: COLORS[decks().length % COLORS.length], newPerDay: 20, maxReviews: 200, tts: '', created: Date.now() }, extra || {});
    saveDecks(decks().concat(d));
    return d;
  }
  let lastCreated = 0; // strictement croissant : les nouvelles cartes gardent l'ordre de la liste saisie
  function makeCard(fields) {
    lastCreated = Math.max(Date.now(), lastCreated + 0.001);
    return Object.assign(FSRS.newCard(App.uid()), { kind: 'basic', front: '', back: '', tags: '', created: lastCreated }, fields);
  }

  /* ---------------- Journée Anki (bascule à 4 h) ---------------- */
  function dayCutoff(now) { const d = new Date(now || Date.now()); if (d.getHours() >= 4) d.setDate(d.getDate() + 1); d.setHours(4, 0, 0, 0); return d.getTime(); }
  const dayStart = (now) => { const d = new Date(dayCutoff(now)); d.setDate(d.getDate() - 1); return d.getTime(); };
  const logDay = (t) => App.dateKey(new Date(t - 4 * 3600000));

  /* ---------------- Files de révision ---------------- */
  function pools(deck, all, lg, now) {
    now = now || Date.now();
    const cut = dayCutoff(now), ahead = now + prefs().learnAhead * 60000, start = dayStart(now);
    const mine = all.filter((c) => c.deck === deck.id && !c.suspended);
    const learn = mine.filter((c) => c.state === 'learning' && c.due <= ahead).sort((a, b) => a.due - b.due);
    const rev = mine.filter((c) => c.state === 'review' && c.due < cut).sort((a, b) => a.due - b.due).slice(0, deck.maxReviews == null ? 200 : deck.maxReviews);
    const introduced = lg.filter((e) => e[0] >= start && e[3] === 'new' && e[4] === deck.id).length;
    const lim = Math.max(0, (deck.newPerDay == null ? 20 : deck.newPerDay) - introduced);
    const neu = mine.filter((c) => c.state === 'new').sort((a, b) => a.created - b.created).slice(0, lim);
    return { learn, rev, neu };
  }
  const poolSize = (p) => p.neu.length + p.learn.length + p.rev.length;
  function dueTotal() {
    const all = Object.values(cards()), lg = log();
    return decks().reduce((n, d) => n + poolSize(pools(d, all, lg)), 0);
  }
  function buildQueue(deckId) {
    const all = Object.values(cards()), lg = log(), now = Date.now();
    const ds = deckId === 'all' ? decks() : decks().filter((d) => d.id === deckId);
    let learn = [], rev = [], neu = [];
    ds.forEach((d) => { const p = pools(d, all, lg, now); learn = learn.concat(p.learn); rev = rev.concat(p.rev); neu = neu.concat(p.neu); });
    learn.sort((a, b) => a.due - b.due);
    rev = App.shuffle(rev);
    // Comme Anki : les nouvelles cartes sont réparties entre les révisions
    const mixed = []; const step = neu.length ? Math.max(1, Math.floor(rev.length / neu.length)) : 0; let ni = 0;
    rev.forEach((c, i) => { mixed.push(c); if (step && (i + 1) % step === 0 && ni < neu.length) mixed.push(neu[ni++]); });
    while (ni < neu.length) mixed.push(neu[ni++]);
    return learn.filter((c) => c.due <= now).concat(mixed, learn.filter((c) => c.due > now)).map((c) => c.id);
  }

  /* ---------------- Photos : IndexedDB ---------------- */
  const IDB = (() => {
    let p = null;
    const open = () => p || (p = new Promise((res, rej) => {
      const r = indexedDB.open('eco-flash', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('img');
      r.onsuccess = () => { const db = r.result; db.onversionchange = () => { db.close(); p = null; }; res(db); }; // laisse passer un effacement
      r.onerror = () => rej(r.error);
    }));
    const run = (mode, fn) => open().then((db) => new Promise((res, rej) => {
      const t = db.transaction('img', mode); const req = fn(t.objectStore('img'));
      t.oncomplete = () => res(req ? req.result : undefined); t.onerror = () => rej(t.error);
    }));
    return {
      get: (id) => run('readonly', (s) => s.get(id)),
      put: (id, v) => run('readwrite', (s) => s.put(v, id)),
      del: (id) => run('readwrite', (s) => s.delete(id)),
      keys: () => run('readonly', (s) => s.getAllKeys()),
    };
  })();
  const imgCache = new Map();
  async function getImg(id) { if (!imgCache.has(id)) imgCache.set(id, await IDB.get(id)); return imgCache.get(id); }
  async function saveImg(dataUrl) { const id = 'img_' + App.uid(); await IDB.put(id, dataUrl); imgCache.set(id, dataUrl); return id; }
  function hydrate(root) {
    root.querySelectorAll('img[data-img]').forEach(async (im) => { const src = await getImg(im.dataset.img).catch(() => null); if (src) im.src = src; else im.alt = '(photo introuvable)'; });
  }
  /** Réduit la photo (max 1400 px, JPEG) pour économiser la place. */
  function compress(file, max) {
    max = max || 1400;
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file); const im = new Image();
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
        const cv = document.createElement('canvas'); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
        const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(im, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url); res(cv.toDataURL('image/jpeg', 0.82));
      };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Image illisible')); };
      im.src = url;
    });
  }
  /** Supprime les photos qui ne sont plus utilisées par aucune carte. */
  async function gcImages() {
    try {
      const used = new Set(); Object.values(cards()).forEach((c) => { ['frontImg', 'backImg', 'img'].forEach((k) => c[k] && used.add(c[k])); });
      const keys = await IDB.keys();
      for (const k of keys) if (!used.has(k)) { await IDB.del(k); imgCache.delete(k); }
    } catch (e) { /* IndexedDB indisponible (navigation privée…) */ }
  }

  /* ---------------- OCR (lecture du texte d'une photo) ---------------- */
  function loadTesseract() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
      s.onload = () => res(window.Tesseract);
      s.onerror = () => rej(new Error('Impossible de charger la lecture de texte (connexion Internet requise)'));
      document.head.appendChild(s);
    });
  }
  async function ocr(dataUrl, lang, onProgress) {
    const T = await loadTesseract();
    const r = await T.recognize(dataUrl, lang, { logger: (m) => { if (onProgress) onProgress(m); } });
    return r.data.text;
  }

  /* ---------------- Mise en forme ---------------- */
  const fmt = (s) => esc(s || '').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/__(.+?)__/g, '<u>$1</u>').replace(/\n/g, '<br>');
  const plain = (s) => String(s || '').replace(/\*\*|__/g, '');
  const sideHtml = (text, img) => (img ? `<img class="fc-img" data-img="${esc(img)}" alt="">` : '') + (text ? `<div class="fc-text">${fmt(text)}</div>` : '');
  function occHtml(c, reveal) {
    const rects = (c.rects || []).map((r, i) => {
      const target = i === c.idx;
      // Zone demandée : « ? » puis révélée ; autres zones : cachées seulement en mode « tout masquer »
      const cls = target ? (reveal ? 'occ-open' : 'occ-target') : (c.mode === 'all' ? 'occ-other' : '');
      if (!cls) return '';
      return `<div class="occ ${cls}" style="left:${r.x * 100}%;top:${r.y * 100}%;width:${r.w * 100}%;height:${r.h * 100}%">${target && !reveal ? '?' : ''}</div>`;
    }).join('');
    return `<div class="occ-wrap"><img class="fc-img" data-img="${esc(c.img)}" alt="">${rects}</div>`;
  }
  const summary = (c) => c.kind === 'occ' ? '🖼️ Zone ' + (c.idx + 1) + '/' + c.rects.length + (c.front ? ' · ' + plain(c.front) : '') : (plain(c.front) || (c.frontImg ? '📷 photo' : '—'));
  const summaryBack = (c) => c.kind === 'occ' ? plain(c.back) || '' : (plain(c.back) || (c.backImg ? '📷 photo' : '—'));
  const deckOptions = (sel) => decks().map((d) => `<option value="${d.id}" ${d.id === sel ? 'selected' : ''}>${esc(d.name)}</option>`).join('');
  function download(name, text, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  /** Découpe « recto ; verso » (une carte par ligne). Séparateurs reconnus : tab ; = — – - : , | */
  function parseLines(txt) {
    const seps = ['\t', ' ; ', ';', ' | ', '|', ' = ', '=', ' — ', ' – ', ' - ', ' : ', ': ', ','];
    return String(txt || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      for (const s of seps) { const i = l.indexOf(s); if (i > 0) return [l.slice(0, i).trim(), l.slice(i + s.length).trim()]; }
      return null;
    }).filter((p) => p && p[0] && p[1]);
  }

  /* ---------------- Routeur du module ---------------- */
  let keyHandler = null;
  const onKey = (e) => { if (keyHandler) keyHandler(e); };
  const TABS = [['decks', 'Paquets'], ['add', 'Ajouter'], ['photo', 'Photo → cartes'], ['browse', 'Parcourir'], ['stats', 'Statistiques']];

  function render(el, params) {
    keyHandler = null;
    unifyDecks(); if (!decks().length) newDeck('Général', DEFAULT_DECK);
    const tab = params[0] || 'decks';
    if (tab === 'review') return reviewView(el, params[1] || 'all');
    const due = dueTotal();
    el.innerHTML = `<div class="page-head"><div><h1>Flashcards</h1><div class="sub">Vos cartes, répétition espacée façon Anki (FSRS)</div></div><span class="spacer"></span>
      ${due ? `<a class="btn primary" href="#/flash/review/all">${App.icon('cards', 16)}Réviser tout (${due})</a>` : ''}</div>
      <div class="tabs">${TABS.map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div><div id="fl-body"></div>`;
    el.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => App.go('flash/' + b.dataset.t + (params[1] && b.dataset.t !== 'decks' ? '/' + params[1] : '')));
    const body = el.querySelector('#fl-body');
    const deckParam = params[1] && deckById(params[1]) ? params[1] : null;
    ({ decks: decksView, add: addView, photo: photoView, browse: browseView, stats: statsView }[tab] || decksView)(body, deckParam);
  }

  /* ---------------- Paquets ---------------- */
  function decksView(body) {
    const all = Object.values(cards()), lg = log();
    const ds = decks();
    body.innerHTML = `<div class="card flat" style="padding:6px 18px">
      ${ds.map((d) => {
        const p = pools(d, all, lg); const n = all.filter((c) => c.deck === d.id).length; const tot = poolSize(p);
        return `<div class="deck-row" style="--c:${d.color}"><span class="deck-dot"></span>
          <div style="flex:1;min-width:0"><b class="deck-name">${esc(d.name)}</b><div class="small muted">${n} carte${n > 1 ? 's' : ''}</div></div>
          <span class="deck-counts" title="nouvelles · en cours · à revoir"><span class="cn-new">${p.neu.length}</span><span class="cn-learn">${p.learn.length}</span><span class="cn-rev">${p.rev.length}</span></span>
          <a class="btn sm ${tot ? 'primary' : ''}" href="#/flash/review/${d.id}" ${tot ? '' : 'aria-disabled="true"'}>Réviser</a>
          <a class="icon-btn" href="#/flash/add/${d.id}" title="Ajouter des cartes">${App.icon('plus', 18)}</a>
          <button class="icon-btn" data-opt="${d.id}" title="Options du paquet">${App.icon('settings', 18)}</button></div>`;
      }).join('')}</div>
      <div class="row wrap" style="margin-top:14px"><button class="btn" id="fd-new">${App.icon('plus', 16)}Nouveau paquet</button><a class="btn" href="#/flash/photo">${App.icon('camera', 16)}Créer depuis une photo</a><span class="spacer"></span>
        <span class="small muted"><span class="cn-new">■</span> nouvelles · <span class="cn-learn">■</span> en cours · <span class="cn-rev">■</span> à revoir</span></div>
      <div class="card" style="margin-top:18px"><div class="card-title">${App.icon('download', 14)}Sauvegarde</div>
        <p class="small muted" style="margin-top:0">Les photos sont stockées dans l'appareil. Pour transférer vos cartes (avec leurs photos) entre la Surface et l'iPhone, exportez un fichier ici puis importez-le sur l'autre appareil.</p>
        <div class="row wrap"><button class="btn sm" id="fd-exp">${App.icon('download', 14)}Exporter tout (.json)</button>
        <label class="btn sm">${App.icon('upload', 14)}Importer un fichier<input type="file" id="fd-imp" accept=".json,.txt,.csv,.tsv,application/json,text/plain" hidden></label></div>
        <p class="small faint" style="margin-bottom:0">Un fichier texte (.txt/.csv, une carte par ligne « recto ; verso », comme l'export « Notes en texte brut » d'Anki) est aussi accepté.</p></div>`;
    body.querySelector('#fd-new').onclick = () => deckModal(null, () => decksView(body));
    body.querySelectorAll('[data-opt]').forEach((b) => b.onclick = () => deckModal(b.dataset.opt, () => App.route()));
    body.querySelectorAll('[aria-disabled]').forEach((a) => a.onclick = (e) => { e.preventDefault(); App.toast('Rien à réviser dans ce paquet pour le moment ✓'); });
    body.querySelector('#fd-exp').onclick = exportAllFlash;
    body.querySelector('#fd-imp').onchange = (e) => { importFile(e.target.files[0], () => App.route()); e.target.value = ''; };
  }

  function deckModal(id, done) {
    const d = id ? deckById(id) : { name: '', color: COLORS[decks().length % COLORS.length], newPerDay: 20, maxReviews: 200, tts: '' };
    const n = id ? Object.values(cards()).filter((c) => c.deck === id).length : 0;
    let color = d.color;
    const m = App.modal(id ? 'Options du paquet' : 'Nouveau paquet', `<div class="fields">
      <label class="field full"><span>Nom</span><input type="text" id="dm-name" value="${esc(d.name)}" placeholder="ex. Anatomie, Vocabulaire japonais…"></label>
      <div class="field full"><span class="small muted" style="font-weight:600">Couleur</span><div class="swatches" style="margin-top:6px">${COLORS.map((c) => `<span class="swatch ${c === color ? 'on' : ''}" data-c="${c}" style="background:${c}"></span>`).join('')}</div></div>
      <label class="field"><span>Nouvelles cartes / jour</span><input type="number" id="dm-new" min="0" max="9999" value="${d.newPerDay}"></label>
      <label class="field"><span>Révisions max / jour</span><input type="number" id="dm-max" min="0" max="99999" value="${d.maxReviews}"></label>
      <label class="field full"><span>Voix de lecture (bouton 🔊)</span><select id="dm-tts">${VOICES.map(([v, l]) => `<option value="${v}" ${v === (d.tts || '') ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <div class="row wrap" style="margin-top:18px">${id ? `<button class="btn sm danger" id="dm-del">${App.icon('trash', 14)}Supprimer</button><button class="btn sm" id="dm-csv">${App.icon('download', 14)}Exporter en texte</button>` : ''}<span class="spacer"></span><button class="btn primary" id="dm-ok">${id ? 'Enregistrer' : 'Créer'}</button></div>`);
    m.el.querySelectorAll('[data-c]').forEach((s) => s.onclick = () => { color = s.dataset.c; m.el.querySelectorAll('[data-c]').forEach((x) => x.classList.toggle('on', x === s)); });
    m.el.querySelector('#dm-ok').onclick = () => {
      if (!m.el.closest('.show')) return; // 2e clic pendant la fermeture : ne pas créer deux paquets
      const vals = { name: m.el.querySelector('#dm-name').value.trim() || 'Sans nom', color, newPerDay: Math.max(0, +m.el.querySelector('#dm-new').value || 0), maxReviews: Math.max(0, +m.el.querySelector('#dm-max').value || 0), tts: m.el.querySelector('#dm-tts').value };
      if (id) saveDecks(decks().map((x) => x.id === id ? Object.assign({}, x, vals) : x)); else newDeck(vals.name, vals);
      m.close(); done && done();
    };
    if (id) {
      m.el.querySelector('#dm-del').onclick = () => {
        if (!confirm('Supprimer le paquet « ' + d.name + ' » et ses ' + n + ' carte(s) ? Cette action est définitive.')) return;
        delCards(Object.values(cards()).filter((c) => c.deck === id).map((c) => c.id));
        saveDecks(decks().filter((x) => x.id !== id)); gcImages(); m.close(); done && done();
      };
      m.el.querySelector('#dm-csv').onclick = () => {
        const rows = Object.values(cards()).filter((c) => c.deck === id && c.kind === 'basic' && !c.reverseOf).map((c) => plain(c.front).replace(/[\t\n]/g, ' ') + '\t' + plain(c.back).replace(/[\t\n]/g, ' '));
        download((d.name.replace(/[\\/:*?"<>|]+/g, '').trim() || 'paquet') + '.txt', rows.join('\n'));
      };
    }
    setTimeout(() => m.el.querySelector('#dm-name').focus(), 50);
  }

  /* ---------------- Éditeur de carte ---------------- */
  function imgSlot(side, id) {
    return `<div class="fc-slot" data-side="${side}">
      ${id ? `<div class="fc-thumb"><img data-img="${esc(id)}" alt=""><button class="icon-btn" data-rm="${side}" title="Retirer la photo">${App.icon('x', 14)}</button></div>` : ''}
      <label class="btn sm ghost" title="Prendre une photo">${App.icon('camera', 15)}<span>Photo</span><input type="file" accept="image/*" capture="environment" data-pick="${side}" hidden></label>
      <label class="btn sm ghost" title="Choisir une image">${App.icon('image', 15)}<span>Image</span><input type="file" accept="image/*" data-pick="${side}" hidden></label></div>`;
  }
  /** Monte un éditeur recto/verso dans `root`. Renvoie { read(), reset() }. */
  function mountEditor(root, card, opts) {
    opts = opts || {};
    const st = { frontImg: card.frontImg || null, backImg: card.backImg || null };
    root.innerHTML = `<div class="stack">
      <label class="field"><span>Recto (question)</span><textarea id="ed-front" rows="3" placeholder="ex. petrichor   —  astuce : **gras**, __souligné__">${esc(card.front || '')}</textarea></label>
      <div data-slot="front"></div>
      <label class="field"><span>Verso (réponse)</span><textarea id="ed-back" rows="3" placeholder="ex. odeur de la pluie sur la terre sèche">${esc(card.back || '')}</textarea></label>
      <div data-slot="back"></div>
      <label class="field"><span>Étiquettes (facultatif)</span><input type="text" id="ed-tags" value="${esc(card.tags || '')}" placeholder="ex. chapitre1 verbes"></label>
      <div class="row wrap small">
        ${opts.isNew ? '<label class="row" style="gap:6px"><input type="checkbox" id="ed-rev"> Créer aussi la carte inverse (verso → recto)</label>' : ''}
        <label class="row" style="gap:6px"><input type="checkbox" id="ed-type" ${card.typing ? 'checked' : ''}> Taper la réponse avant de la voir</label></div></div>`;
    const drawSlots = () => {
      ['front', 'back'].forEach((s) => { root.querySelector(`[data-slot="${s}"]`).innerHTML = imgSlot(s, st[s + 'Img']); });
      hydrate(root);
      root.querySelectorAll('[data-pick]').forEach((inp) => inp.onchange = async () => {
        const f = inp.files[0]; if (!f) return;
        try { st[inp.dataset.pick + 'Img'] = await saveImg(await compress(f)); drawSlots(); } catch (e) { App.toast(e.message); }
      });
      root.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => { st[b.dataset.rm + 'Img'] = null; drawSlots(); });
    };
    drawSlots();
    // Coller une image (Ctrl+V sur la Surface) dans le recto ou le verso
    ['front', 'back'].forEach((s) => root.querySelector('#ed-' + s).addEventListener('paste', async (e) => {
      const item = [...(e.clipboardData || {}).items || []].find((i) => i.type.startsWith('image/'));
      if (!item) return; e.preventDefault();
      st[s + 'Img'] = await saveImg(await compress(item.getAsFile())); drawSlots(); App.toast('Image collée');
    }));
    return {
      read() {
        return { front: root.querySelector('#ed-front').value.trim(), back: root.querySelector('#ed-back').value.trim(), frontImg: st.frontImg, backImg: st.backImg,
          tags: root.querySelector('#ed-tags').value.trim(), typing: root.querySelector('#ed-type').checked, reverse: !!(root.querySelector('#ed-rev') || {}).checked };
      },
      reset() { st.frontImg = st.backImg = null; root.querySelector('#ed-front').value = ''; root.querySelector('#ed-back').value = ''; drawSlots(); root.querySelector('#ed-front').focus(); },
    };
  }
  /** Crée les cartes d'une liste de saisies avec une seule écriture (ajout en masse). */
  function createMany(deck, values) {
    const list = [];
    values.forEach((v) => {
      const c = makeCard({ deck, front: v.front, back: v.back, frontImg: v.frontImg, backImg: v.backImg, tags: v.tags, typing: v.typing });
      list.push(c);
      if (v.reverse) list.push(makeCard({ deck, front: v.back, back: v.front, frontImg: v.backImg, backImg: v.frontImg, tags: v.tags, typing: v.typing, reverseOf: c.id }));
    });
    putCards(list); return list.length;
  }
  const createBasic = (deck, v) => createMany(deck, [v]);

  /* ---------------- Ajouter ---------------- */
  function addView(body, deckParam) {
    let deck = deckParam || S.get('lastDeck', decks()[0].id);
    if (!deckById(deck)) deck = decks()[0].id;
    let added = 0;
    body.innerHTML = `<div class="fl-cols">
      <div class="card"><div class="row" style="margin-bottom:14px"><div class="card-title" style="margin:0">${App.icon('plus', 14)}Nouvelle carte</div><span class="spacer"></span>
        <select id="ad-deck" style="width:auto;max-width:60%">${deckOptions(deck)}</select></div>
        <div id="ad-ed"></div>
        <div class="row" style="margin-top:16px"><span class="small muted" id="ad-count"></span><span class="spacer"></span><button class="btn primary" id="ad-save">Ajouter <span class="small" style="opacity:.7">Ctrl+Entrée</span></button></div></div>
      <div class="card"><div class="card-title">${App.icon('layers', 14)}Ajout en masse</div>
        <p class="small muted" style="margin-top:0">Une carte par ligne : <code>recto ; verso</code> (séparateurs acceptés : <code>;</code> <code>=</code> <code>-</code> <code>:</code> tabulation…). Idéal pour coller une liste de vocabulaire.</p>
        <textarea id="ad-bulk" rows="9" placeholder="serendipity ; heureux hasard&#10;el éxito = le succès&#10;спасибо - merci"></textarea>
        <div class="row wrap" style="margin-top:10px"><label class="row small" style="gap:6px"><input type="checkbox" id="ad-brev"> + cartes inverses</label><span class="spacer"></span><span class="small muted" id="ad-bn">0 carte</span><button class="btn" id="ad-bsave">Ajouter la liste</button></div></div></div>`;
    const ed = mountEditor(body.querySelector('#ad-ed'), {}, { isNew: true });
    const save = () => {
      const v = ed.read();
      if (!(v.front || v.frontImg) || !(v.back || v.backImg)) return App.toast('Remplissez le recto et le verso (texte ou photo)');
      deck = body.querySelector('#ad-deck').value; S.set('lastDeck', deck);
      added += createBasic(deck, v);
      body.querySelector('#ad-count').textContent = added + ' carte(s) ajoutée(s) ✓';
      App.toast('Carte ajoutée'); ed.reset();
    };
    body.querySelector('#ad-save').onclick = save;
    keyHandler = (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); save(); } };
    const bulk = body.querySelector('#ad-bulk');
    bulk.oninput = () => { const n = parseLines(bulk.value).length; body.querySelector('#ad-bn').textContent = n + ' carte' + (n > 1 ? 's' : '') + ' détectée' + (n > 1 ? 's' : ''); };
    body.querySelector('#ad-bsave').onclick = () => {
      const pairs = parseLines(bulk.value); if (!pairs.length) return App.toast('Aucune ligne « recto ; verso » détectée');
      deck = body.querySelector('#ad-deck').value; S.set('lastDeck', deck);
      const rev = body.querySelector('#ad-brev').checked;
      const n = createMany(deck, pairs.map(([front, back]) => ({ front, back, reverse: rev })));
      bulk.value = ''; bulk.oninput(); App.toast(n + ' cartes ajoutées à « ' + deckById(deck).name + ' »');
    };
    setTimeout(() => body.querySelector('#ed-front').focus(), 50);
  }

  /* ---------------- Photo → cartes ---------------- */
  function photoView(body, deckParam) {
    let deck = deckParam || S.get('lastDeck', decks()[0].id); if (!deckById(deck)) deck = decks()[0].id;
    let queue = []; let mode = S.get('photoMode', 'front');
    const start = () => {
      body.innerHTML = `<div class="card photo-start">
        <div class="big-mark">${App.icon('camera', 24)}</div><h2>Créer des cartes depuis une photo</h2>
        <p class="muted" style="max-width:560px;margin:8px auto 18px">Photographiez une page de manuel, un schéma, une liste de vocabulaire ou vos notes. Ensuite : la photo devient la question ou la réponse, vous <b>masquez des zones</b> à deviner (idéal pour les schémas et cartes), ou l'app <b>lit la liste de mots</b> pour en faire des cartes d'un coup.</p>
        <div class="row wrap" style="justify-content:center"><label class="btn primary lg">${App.icon('camera', 18)}Prendre une photo<input type="file" accept="image/*" capture="environment" id="ph-cam" hidden></label>
        <label class="btn lg">${App.icon('image', 18)}Importer des images<input type="file" accept="image/*" multiple id="ph-files" hidden></label></div>
        <p class="small faint" style="margin-top:14px">Astuce Surface : vous pouvez aussi coller une capture d'écran ici (Ctrl+V).</p></div>`;
      const take = (files) => { queue = [...files].filter((f) => f.type.startsWith('image/')); if (queue.length) next(); };
      body.querySelector('#ph-cam').onchange = (e) => take(e.target.files);
      body.querySelector('#ph-files').onchange = (e) => take(e.target.files);
    };
    const pasteHandler = (e) => { if (!document.body.contains(body)) return document.removeEventListener('paste', pasteHandler); const it = [...(e.clipboardData || {}).items || []].find((i) => i.type.startsWith('image/')); if (it && body.querySelector('.photo-start')) { queue = [it.getAsFile()]; next(); } };
    document.addEventListener('paste', pasteHandler);
    const next = async () => {
      if (!queue.length) { App.toast('Toutes les photos sont traitées ✓'); return start(); }
      const file = queue.shift();
      body.innerHTML = '<div class="card empty">Préparation de la photo…</div>';
      let dataUrl; try { dataUrl = await compress(file, 1600); } catch (e) { App.toast(e.message); return next(); }
      work(dataUrl);
    };
    const work = (dataUrl) => {
      const left = queue.length;
      body.innerHTML = `<div class="card">
        <div class="row wrap" style="margin-bottom:12px"><div class="seg" id="ph-mode">${[['front', 'Photo = question'], ['back', 'Photo = réponse'], ['occ', 'Masquer des zones'], ['ocr', 'Liste de mots (lecture)']].map(([k, l]) => `<button data-m="${k}" class="${k === mode ? 'on' : ''}">${l}</button>`).join('')}</div>
          <span class="spacer"></span><select id="ph-deck" style="width:auto">${deckOptions(deck)}</select></div>
        <div id="ph-work"></div>
        <div class="row" style="margin-top:16px"><button class="btn ghost" id="ph-cancel">Annuler</button><span class="spacer"></span>${left ? `<span class="small muted">encore ${left} photo(s)</span><button class="btn" id="ph-skip">Passer</button>` : ''}</div></div>`;
      body.querySelector('#ph-deck').onchange = (e) => { deck = e.target.value; S.set('lastDeck', deck); };
      body.querySelector('#ph-cancel').onclick = () => { queue = []; start(); };
      const sk = body.querySelector('#ph-skip'); if (sk) sk.onclick = next;
      body.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => { mode = b.dataset.m; S.set('photoMode', mode); body.querySelectorAll('[data-m]').forEach((x) => x.classList.toggle('on', x === b)); drawMode(); });
      const w = body.querySelector('#ph-work');
      const done = (n) => { App.toast(n + ' carte(s) créée(s) dans « ' + deckById(deck).name + ' »'); next(); };
      const drawMode = () => {
        if (mode === 'front' || mode === 'back') {
          const q = mode === 'front';
          w.innerHTML = `<div class="ph-grid"><div><img class="ph-img" src="${dataUrl}" alt=""></div><div class="stack">
            <label class="field"><span>${q ? 'Réponse (verso)' : 'Question (recto)'}</span><textarea id="ph-txt" rows="4" placeholder="${q ? 'Que montre / signifie cette photo ?' : 'Quelle question a pour réponse cette photo ?'}"></textarea></label>
            <label class="field"><span>${q ? 'Indice sous la photo (facultatif)' : 'Légende de la photo (facultatif)'}</span><input type="text" id="ph-cap"></label>
            <label class="row small" style="gap:6px"><input type="checkbox" id="ph-rev"> Créer aussi la carte inverse</label>
            <button class="btn primary" id="ph-ok">Créer la carte</button></div></div>`;
          setTimeout(() => w.querySelector('#ph-txt').focus(), 50);
          w.querySelector('#ph-ok').onclick = async (ev) => {
            const txt = w.querySelector('#ph-txt').value.trim(); const cap = w.querySelector('#ph-cap').value.trim();
            if (!txt) return App.toast(q ? 'Écrivez la réponse' : 'Écrivez la question');
            ev.currentTarget.disabled = true;
            const id = await saveImg(dataUrl);
            const v = q ? { front: cap, frontImg: id, back: txt } : { front: txt, back: cap, backImg: id };
            v.reverse = w.querySelector('#ph-rev').checked;
            done(createBasic(deck, v));
          };
        } else if (mode === 'occ') occEditor(w, dataUrl, async (rects, occMode, header, notes) => {
          const id = await saveImg(dataUrl); const group = App.uid();
          putCards(rects.map((r, i) => makeCard({ deck, kind: 'occ', img: id, rects, idx: i, mode: occMode, group, front: header, back: notes })));
          done(rects.length);
        });
        else ocrPanel(w, dataUrl, (pairs, rev) => done(createMany(deck, pairs.map(([front, back]) => ({ front, back, reverse: rev })))));
      };
      drawMode();
    };
    start();
  }

  /** Éditeur de masques : on dessine des rectangles sur la photo. */
  function occEditor(w, dataUrl, onCreate) {
    const rects = [];
    w.innerHTML = `<p class="small muted" style="margin-top:0">Glissez sur la photo pour couvrir chaque élément à mémoriser (nom, date, légende de schéma…). Chaque zone devient une carte : vous devrez deviner ce qu'elle cache.</p>
      <div class="occ-edit" id="oc-wrap"><img src="${dataUrl}" alt="" draggable="false"><div id="oc-rects"></div></div>
      <div class="fields" style="margin-top:14px">
        <label class="field"><span>Titre / consigne (facultatif)</span><input type="text" id="oc-head" placeholder="ex. Os de la main"></label>
        <label class="field"><span>Pendant la question</span><select id="oc-mode"><option value="one">Masquer seulement la zone demandée</option><option value="all">Masquer toutes les zones</option></select></label>
        <label class="field full"><span>Notes au verso (facultatif)</span><input type="text" id="oc-notes"></label></div>
      <div class="row" style="margin-top:12px"><button class="btn sm" id="oc-undo">${App.icon('undo', 14)}Retirer la dernière</button><span class="spacer"></span><button class="btn primary" id="oc-ok" disabled>Créer 0 carte</button></div>`;
    const wrap = w.querySelector('#oc-wrap'), layer = w.querySelector('#oc-rects'), ok = w.querySelector('#oc-ok');
    const draw = (draft) => {
      layer.innerHTML = rects.concat(draft ? [draft] : []).map((r, i) => `<div class="occ occ-target${r === draft ? ' draft' : ''}" style="left:${r.x * 100}%;top:${r.y * 100}%;width:${r.w * 100}%;height:${r.h * 100}%">${r === draft ? '' : i + 1}</div>`).join('');
      ok.disabled = !rects.length; ok.textContent = 'Créer ' + rects.length + ' carte' + (rects.length > 1 ? 's' : '');
    };
    let st = null;
    const pos = (e) => { const b = wrap.getBoundingClientRect(); return { x: Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), y: Math.min(1, Math.max(0, (e.clientY - b.top) / b.height)) }; };
    const box = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });
    wrap.onpointerdown = (e) => { e.preventDefault(); st = pos(e); wrap.setPointerCapture(e.pointerId); };
    wrap.onpointermove = (e) => { if (st) draw(box(st, pos(e))); };
    wrap.onpointerup = (e) => { if (!st) return; const r = box(st, pos(e)); st = null; if (r.w > 0.015 && r.h > 0.01) rects.push(r); draw(); };
    w.querySelector('#oc-undo').onclick = () => { rects.pop(); draw(); };
    ok.onclick = () => { ok.disabled = true; onCreate(rects.slice(), w.querySelector('#oc-mode').value, w.querySelector('#oc-head').value.trim(), w.querySelector('#oc-notes').value.trim()); };
    draw();
  }

  /** Lecture du texte (OCR) d'une liste « mot - traduction ». */
  function ocrPanel(w, dataUrl, onCreate) {
    w.innerHTML = `<div class="ph-grid"><div><img class="ph-img" src="${dataUrl}" alt=""></div><div class="stack">
      <p class="small muted" style="margin:0">Pour une liste de vocabulaire, une ligne par mot avec sa traduction (« mot – traduction »). La lecture se fait dans l'appareil ; la première fois, le moteur (~10 Mo) est téléchargé.</p>
      <div class="row"><select id="oc-lang">${OCR_LANGS.map(([v, l]) => `<option value="${v}" ${v === S.get('ocrLang', 'fra+eng') ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn" id="oc-read">${App.icon('text', 15)}Lire le texte</button></div>
      <div class="progress hidden" id="oc-prog"><i style="width:0%"></i></div><div class="small muted" id="oc-status"></div>
      <label class="field"><span>Texte (corrigez si besoin — une carte par ligne)</span><textarea id="oc-txt" rows="9" placeholder="Le texte lu apparaîtra ici. Vous pouvez aussi le taper."></textarea></label>
      <div class="row"><label class="row small" style="gap:6px"><input type="checkbox" id="oc-rev"> + cartes inverses</label><span class="spacer"></span><button class="btn primary" id="oc-ok" disabled>Créer 0 carte</button></div>
      <div id="oc-prev" class="small"></div></div></div>`;
    const txt = w.querySelector('#oc-txt'), ok = w.querySelector('#oc-ok');
    const refresh = () => {
      const p = parseLines(txt.value); ok.disabled = !p.length; ok.textContent = 'Créer ' + p.length + ' carte' + (p.length > 1 ? 's' : '');
      w.querySelector('#oc-prev').innerHTML = p.length ? '<table class="list">' + p.slice(0, 40).map(([a, b]) => `<tr><td>${esc(a)}</td><td class="muted">${esc(b)}</td></tr>`).join('') + '</table>' + (p.length > 40 ? '<div class="faint">…</div>' : '') : '';
    };
    txt.oninput = refresh;
    w.querySelector('#oc-read').onclick = async (ev) => {
      const btn = ev.currentTarget; const lang = w.querySelector('#oc-lang').value; S.set('ocrLang', lang);
      const prog = w.querySelector('#oc-prog'), status = w.querySelector('#oc-status');
      btn.disabled = true; prog.classList.remove('hidden'); status.textContent = 'Chargement du moteur de lecture…';
      try {
        const t = await ocr(dataUrl, lang, (m) => {
          if (m.status === 'recognizing text') { status.textContent = 'Lecture… ' + Math.round(m.progress * 100) + ' %'; prog.firstChild.style.width = m.progress * 100 + '%'; }
          else if (m.status) status.textContent = ({ 'loading tesseract core': 'Chargement du moteur…', 'loading language traineddata': 'Téléchargement de la langue…', 'initializing api': 'Préparation…' })[m.status] || status.textContent;
        });
        txt.value = t.split('\n').map((l) => l.trim()).filter(Boolean).join('\n'); status.textContent = 'Texte lu ✓ — vérifiez-le avant de créer les cartes.'; refresh();
      } catch (e) { status.textContent = e.message || 'Lecture impossible'; }
      btn.disabled = false; prog.classList.add('hidden');
    };
    ok.onclick = () => onCreate(parseLines(txt.value), w.querySelector('#oc-rev').checked);
  }

  /* ---------------- Révision ---------------- */
  function reviewView(el, deckId) {
    const deck = deckId === 'all' ? null : deckById(deckId);
    if (deckId !== 'all' && !deck) return App.go('flash');
    const queue = buildQueue(deckId);
    const undo = []; let doneN = 0; const res = { 1: 0, 2: 0, 3: 0, 4: 0 }; const t0 = Date.now();
    el.innerHTML = `<div class="page-head"><a class="icon-btn" href="#/flash" aria-label="Retour">${App.icon('left')}</a><div><h1>${esc(deck ? deck.name : 'Tous les paquets')}</h1><div class="sub" id="rv-counts"></div></div></div><div id="rv"></div>`;
    const body = el.querySelector('#rv');
    const counts = (all) => {
      let n = 0, l = 0, r = 0;
      queue.forEach((id) => { const c = all[id]; if (!c) return; if (c.state === 'new') n++; else if (c.state === 'learning') l++; else r++; });
      el.querySelector('#rv-counts').innerHTML = `<span class="cn-new">${n} nouvelle${n > 1 ? 's' : ''}</span> · <span class="cn-learn">${l} en cours</span> · <span class="cn-rev">${r} à revoir</span>`;
    };
    const finish = () => {
      keyHandler = null; counts(cards());
      const mins = Math.max(1, Math.round((Date.now() - t0) / 60000));
      const nextC = Object.values(cards()).filter((c) => !c.suspended && c.state !== 'new' && (!deck || c.deck === deck.id)).sort((a, b) => a.due - b.due)[0];
      body.innerHTML = `<div class="card" style="text-align:center;padding:34px;max-width:620px;margin:0 auto"><div class="big-mark">${App.icon(doneN ? 'check' : 'cards', 24)}</div>
        <h2>${doneN ? 'Félicitations, session terminée !' : 'Rien à réviser pour le moment'}</h2>
        ${doneN ? `<div class="stats" style="margin:18px 0"><div class="stat"><b>${doneN}</b><span>cartes vues</span></div><div class="stat"><b>${Math.round((doneN - res[1]) / doneN * 100)} %</b><span>réussies</span></div><div class="stat"><b>${mins} min</b><span>durée</span></div></div>` : ''}
        <p class="muted">${nextC ? 'Prochaine révision : ' + (nextC.due <= Date.now() ? 'dès demain (limite du jour atteinte)' : 'dans ' + FSRS.humanInterval(nextC.due - Date.now())) : 'Ajoutez des cartes pour commencer.'}</p>
        <div class="row" style="justify-content:center;margin-top:10px"><a class="btn" href="#/flash">Retour aux paquets</a><a class="btn primary" href="#/flash/add${deck ? '/' + deck.id : ''}">Ajouter des cartes</a></div></div>`;
    };
    const show = () => {
      const all = cards();
      while (queue.length && (!all[queue[0]] || all[queue[0]].suspended)) queue.shift();
      if (!queue.length) return finish();
      counts(all);
      const c = all[queue[0]]; const d = deckById(c.deck) || {};
      const pv = FSRS.preview(c, Date.now(), prefs().retention);
      let revealed = false; let typed = null;
      const frontHtml = c.kind === 'occ' ? (c.front ? `<div class="fc-text small muted">${fmt(c.front)}</div>` : '') + occHtml(c, false) : sideHtml(c.front, c.frontImg);
      body.innerHTML = `<div class="fc-review">
        <div class="fc-card" style="--c:${d.color || 'var(--accent)'}"><div id="fc-q">${frontHtml}</div><div id="fc-a"></div></div>
        ${c.typing && c.kind !== 'occ' ? '<input type="text" id="fc-type" class="fc-type" placeholder="Tapez votre réponse puis Entrée" autocomplete="off" autocapitalize="off">' : ''}
        <div class="fc-actions" id="fc-show"><button class="btn primary lg" id="fc-reveal">Afficher la réponse</button></div>
        <div class="grade-bar hidden" id="fc-grades">${GRADES.map(([g, l, cls]) => `<button class="${cls}" data-g="${g}">${l}<small>${FSRS.humanInterval(pv[g])}</small></button>`).join('')}</div>
        <div class="row fc-tools"><button class="btn sm ghost" id="fc-undo" ${undo.length ? '' : 'disabled'} title="Annuler (Z)">${App.icon('undo', 14)}Annuler</button>
          <button class="btn sm ghost" id="fc-edit" title="Modifier (E)">${App.icon('edit', 14)}Modifier</button>
          <button class="btn sm ghost" id="fc-susp" title="Suspendre (S)">${App.icon('x', 14)}Suspendre</button>
          ${d.tts ? `<button class="btn sm ghost" id="fc-say" title="Écouter (R)">${App.icon('volume', 14)}Écouter</button>` : ''}
          <span class="spacer"></span><span class="chip">${STATE_FR[c.state] || ''}</span></div>
        <p class="small faint" style="text-align:center">Espace = afficher / Réussi · 1 Échoué · 2 Difficile · 3 Réussi · 4 Facile</p></div>`;
      hydrate(body);
      const typeIn = body.querySelector('#fc-type'); if (typeIn) setTimeout(() => typeIn.focus(), 30);
      const reveal = () => {
        if (revealed) return; revealed = true;
        if (typeIn) { typed = typeIn.value; typeIn.disabled = true; }
        let ans = '';
        if (c.kind === 'occ') { body.querySelector('#fc-q').innerHTML = (c.front ? `<div class="fc-text small muted">${fmt(c.front)}</div>` : '') + occHtml(c, true); ans = c.back ? `<hr class="fc-sep"><div class="fc-text">${fmt(c.back)}</div>` : ''; }
        else {
          if (typed != null) {
            const want = plain(c.back).trim(), nw = App.normalize(want);
            const okT = !!typed.trim() && (nw ? App.normalize(typed) === nw : typed.trim() === want); // réponse faite de symboles : comparaison exacte
            ans += `<div class="fc-typed ${okT ? 'ok' : 'ko'}">${okT ? '✓ ' : '✗ '}${esc(typed || '(vide)')}</div>`;
          }
          ans = `<hr class="fc-sep">` + ans + sideHtml(c.back, c.backImg);
        }
        body.querySelector('#fc-a').innerHTML = ans; hydrate(body);
        body.querySelector('#fc-show').classList.add('hidden'); body.querySelector('#fc-grades').classList.remove('hidden');
      };
      const grade = (g) => {
        if (!revealed) return;
        const now = Date.now();
        const upd = FSRS.review(c, g, now, prefs().retention);
        undo.push({ prev: c, queue: queue.slice(), doneN, g });
        putCards([upd]); addLog([now, c.id, g, c.state, c.deck]);
        res[g]++; doneN++; queue.shift();
        if (upd.state === 'learning') queue.splice(Math.min(queue.length, g === 1 ? 3 : 6), 0, upd.id);
        show();
      };
      const doUndo = () => {
        const u = undo.pop(); if (!u) return;
        // On ne rétablit que la planification : une modification faite entre-temps est conservée
        const cur = cards()[u.prev.id];
        if (cur) { const { state, D, S: stab, reps, lapses, last, due } = u.prev; putCards([Object.assign({}, cur, { state, D, S: stab, reps, lapses, last, due })]); }
        S.update('log', [], (l) => { const i = l.map((e) => e[1]).lastIndexOf(u.prev.id); if (i >= 0) l.splice(i, 1); return l; });
        queue.length = 0; u.queue.forEach((x) => queue.push(x)); doneN = u.doneN; res[u.g]--; show(); App.toast('Dernière réponse annulée');
      };
      const say = () => d.tts && App.speak(plain(c.front || c.back), d.tts);
      body.querySelector('#fc-reveal').onclick = reveal;
      body.querySelector('.fc-card').onclick = () => { if (!revealed) reveal(); };
      body.querySelectorAll('[data-g]').forEach((b) => b.onclick = () => grade(+b.dataset.g));
      body.querySelector('#fc-undo').onclick = doUndo;
      body.querySelector('#fc-edit').onclick = () => editModal(c.id, show);
      body.querySelector('#fc-susp').onclick = () => { putCards([Object.assign({}, c, { suspended: true })]); queue.shift(); App.toast('Carte suspendue (réactivable dans Parcourir)'); show(); };
      const sb = body.querySelector('#fc-say'); if (sb) sb.onclick = say;
      if (typeIn) typeIn.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); reveal(); } };
      keyHandler = (e) => {
        if (document.querySelector('.modal-wrap') || e.repeat || e.altKey || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() !== 'z')) return;
        if (e.target.tagName === 'INPUT' && !e.target.disabled) return;
        if (e.target.tagName === 'TEXTAREA') return;
        if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); revealed ? grade(3) : reveal(); }
        else if (revealed && ['1', '2', '3', '4'].includes(e.key)) grade(+e.key);
        else if (e.key === 'z' || e.key === 'Z') doUndo();
        else if (e.key === 'e' || e.key === 'E') editModal(c.id, show);
        else if (e.key === 'r' || e.key === 'R') say();
        else if (e.key === 's' || e.key === 'S') body.querySelector('#fc-susp').click();
      };
    };
    show();
  }

  /* ---------------- Modifier une carte ---------------- */
  function editModal(id, after) {
    const c = cards()[id]; if (!c) return;
    const m = App.modal('Modifier la carte', `<div class="row" style="margin-bottom:12px"><select id="em-deck">${deckOptions(c.deck)}</select></div><div id="em-ed"></div>
      <div class="small muted" style="margin-top:12px">${STATE_FR[c.state]} · ${c.reps} révision(s) · ${c.lapses} oubli(s)${c.state !== 'new' ? ' · prochaine : ' + (c.due <= Date.now() ? 'maintenant' : 'dans ' + FSRS.humanInterval(c.due - Date.now())) : ''}</div>
      <div class="row wrap" style="margin-top:16px"><button class="btn sm danger" id="em-del">${App.icon('trash', 14)}Supprimer</button>
        <button class="btn sm" id="em-susp">${c.suspended ? 'Réactiver' : 'Suspendre'}</button><button class="btn sm" id="em-reset">Réapprendre</button><span class="spacer"></span><button class="btn primary" id="em-ok">Enregistrer</button></div>`);
    let ed = null;
    if (c.kind === 'occ') {
      m.el.querySelector('#em-ed').innerHTML = `<div class="fc-card">${occHtml(c, false)}</div><div class="fields" style="margin-top:12px"><label class="field full"><span>Titre / consigne</span><input type="text" id="eo-head" value="${esc(c.front)}"></label><label class="field full"><span>Notes au verso</span><input type="text" id="eo-notes" value="${esc(c.back)}"></label></div>`;
      hydrate(m.el);
    } else ed = mountEditor(m.el.querySelector('#em-ed'), c);
    const finish = () => { m.close(); if (after) after(); };
    m.el.querySelector('#em-ok').onclick = () => {
      const deck = m.el.querySelector('#em-deck').value;
      if (ed) { const v = ed.read(); if (!(v.front || v.frontImg) || !(v.back || v.backImg)) return App.toast('Le recto et le verso ne peuvent pas être vides'); putCards([Object.assign({}, c, { deck, front: v.front, back: v.back, frontImg: v.frontImg, backImg: v.backImg, tags: v.tags, typing: v.typing })]); }
      else { const head = m.el.querySelector('#eo-head').value.trim(), notes = m.el.querySelector('#eo-notes').value.trim(); putCards(Object.values(cards()).filter((x) => x.group === c.group).map((x) => Object.assign({}, x, { deck, front: head, back: notes }))); }
      gcImages(); finish();
    };
    m.el.querySelector('#em-del').onclick = () => {
      const ids = c.kind === 'occ' ? Object.values(cards()).filter((x) => x.group === c.group).map((x) => x.id) : [c.id];
      if (!confirm(ids.length > 1 ? 'Supprimer les ' + ids.length + ' cartes de cette photo ?' : 'Supprimer cette carte ?')) return;
      delCards(ids); gcImages(); finish();
    };
    m.el.querySelector('#em-susp').onclick = () => { putCards([Object.assign({}, c, { suspended: !c.suspended })]); finish(); };
    m.el.querySelector('#em-reset').onclick = () => { if (confirm('Remettre cette carte à zéro (comme une nouvelle carte) ?')) { putCards([Object.assign({}, c, FSRS.newCard(c.id))]); finish(); } };
  }

  /* ---------------- Parcourir ---------------- */
  function browseView(body, deckParam) {
    body.innerHTML = `<div class="card"><div class="row wrap" style="margin-bottom:10px">
        <input type="search" id="br-q" placeholder="Rechercher (texte, étiquette)…" style="flex:2;min-width:180px">
        <select id="br-deck" style="flex:1;min-width:140px"><option value="">Tous les paquets</option>${deckOptions(deckParam)}</select>
        <select id="br-state" style="flex:1;min-width:140px"><option value="">Tous les états</option><option value="new">Nouvelles</option><option value="learning">En cours</option><option value="review">À revoir</option><option value="due">Dues aujourd'hui</option><option value="weak">Fragiles (&lt; 80 %)</option><option value="susp">Suspendues</option></select></div>
      <div class="small muted" id="br-n"></div>
      <div style="overflow-x:auto"><table class="list" id="br-t"></table></div></div>`;
    const PAGE = 300; let shown = PAGE;
    const hay = new Map(); // texte → texte de recherche, pour ne pas tout recalculer à chaque frappe
    const norm = (t) => { let h = hay.get(t); if (h === undefined) hay.set(t, h = App.normalize(t)); return h; };
    const draw = () => {
      const q = App.normalize(body.querySelector('#br-q').value), dk = body.querySelector('#br-deck').value, stF = body.querySelector('#br-state').value;
      const cut = dayCutoff(), dmap = Object.fromEntries(decks().map((d) => [d.id, d]));
      let list = Object.values(cards()).filter((c) => (!dk || c.deck === dk) && (!q || norm(c.front + ' ' + c.back + ' ' + (c.tags || '')).includes(q)));
      list = list.filter((c) => {
        if (stF === 'susp') return c.suspended; if (!stF) return true; if (c.suspended) return false;
        if (stF === 'due') return c.state !== 'new' && c.due < cut;
        if (stF === 'weak') { const r = FSRS.currentR(c); return r != null && r < 0.8; }
        return c.state === stF;
      }).sort((a, b) => b.created - a.created);
      body.querySelector('#br-n').textContent = list.length + ' carte(s)';
      body.querySelector('#br-t').innerHTML = list.length ? `<tr><th>Recto</th><th>Verso</th><th>Paquet</th><th>Échéance</th><th>Mémoire</th></tr>` + list.slice(0, shown).map((c) => {
        const r = FSRS.currentR(c); const d = dmap[c.deck] || {};
        return `<tr data-id="${c.id}" class="br-row${c.suspended ? ' susp' : ''}"><td>${(c.frontImg || c.img) ? '📷 ' : ''}${esc(summary(c).slice(0, 80))}</td><td class="muted">${c.backImg ? '📷 ' : ''}${esc(summaryBack(c).slice(0, 80))}</td>
          <td><span class="chip"><span class="dot" style="background:${d.color}"></span>${esc(d.name || '?')}</span></td>
          <td class="small muted">${c.suspended ? 'suspendue' : c.state === 'new' ? 'nouvelle' : c.due <= Date.now() ? '<b style="color:var(--accent)">maintenant</b>' : FSRS.humanInterval(c.due - Date.now())}</td>
          <td>${r == null ? '<span class="faint small">—</span>' : `<div class="progress" style="width:70px" title="${Math.round(r * 100)} %"><i style="width:${Math.round(r * 100)}%;background:${r > .85 ? 'var(--ok)' : r > .6 ? 'var(--warn)' : 'var(--bad)'}"></i></div>`}</td></tr>`;
      }).join('') + (list.length > shown ? `<tr><td colspan="5"><button class="btn sm" id="br-more">Afficher plus (${list.length - shown} autres)</button></td></tr>` : '') : '<tr><td class="empty">Aucune carte</td></tr>';
      body.querySelectorAll('[data-id]').forEach((tr) => tr.onclick = () => editModal(tr.dataset.id, draw));
      const more = body.querySelector('#br-more'); if (more) more.onclick = () => { shown += PAGE; draw(); };
    };
    ['#br-q', '#br-deck', '#br-state'].forEach((s) => body.querySelector(s).oninput = () => { shown = PAGE; draw(); });
    draw();
  }

  /* ---------------- Statistiques ---------------- */
  function statsView(body, deckParam) {
    body.innerHTML = `<div class="row" style="margin-bottom:14px"><select id="st-deck" style="width:auto"><option value="">Tous les paquets</option>${deckOptions(deckParam)}</select></div><div id="st"></div>`;
    const draw = () => {
      const dk = body.querySelector('#st-deck').value;
      const all = Object.values(cards()).filter((c) => !dk || c.deck === dk);
      const lg = log().filter((e) => !dk || e[4] === dk);
      const today = logDay(Date.now());
      const todayN = lg.filter((e) => logDay(e[0]) === today).length;
      const month = lg.filter((e) => e[0] > Date.now() - 30 * DAY && e[3] === 'review');
      const ret = month.length ? Math.round(month.filter((e) => e[2] > 1).length / month.length * 100) : null;
      const days = new Set(lg.map((e) => logDay(e[0]))); let streak = 0; const d = new Date(Date.now() - 4 * 3600000);
      if (!days.has(App.dateKey(d))) d.setDate(d.getDate() - 1);
      while (days.has(App.dateKey(d))) { streak++; d.setDate(d.getDate() - 1); }
      const live = all.filter((c) => !c.suspended);
      const cat = { new: live.filter((c) => c.state === 'new').length, learning: live.filter((c) => c.state === 'learning').length, young: live.filter((c) => c.state === 'review' && c.S < 21).length, mature: live.filter((c) => c.state === 'review' && c.S >= 21).length, susp: all.length - live.length };
      const fc = []; const cut = dayCutoff();
      for (let i = 0; i < 14; i++) fc.push(live.filter((c) => c.state !== 'new' && (i === 0 ? c.due < cut : c.due >= cut + (i - 1) * DAY && c.due < cut + i * DAY)).length);
      const fmax = Math.max(1, ...fc);
      const perDay = {}; lg.forEach((e) => { const k = logDay(e[0]); perDay[k] = (perDay[k] || 0) + 1; });
      const heat = []; const h = new Date(); h.setDate(h.getDate() - 7 * 26 + 1);
      for (let i = 0; i < 7 * 26; i++) { const k = App.dateKey(h); const n = perDay[k] || 0; heat.push(`<i title="${k} : ${n}" style="${n ? `background:color-mix(in srgb, var(--accent) ${Math.min(100, 25 + n * 3)}%, var(--card2))` : ''}"></i>`); h.setDate(h.getDate() + 1); }
      const rs = live.map((c) => FSRS.currentR(c)).filter((r) => r != null); const avgR = rs.length ? Math.round(rs.reduce((a, b) => a + b, 0) / rs.length * 100) : null;
      const segs = [['new', 'Nouvelles', '#60a5fa'], ['learning', 'En cours', '#f87171'], ['young', 'Jeunes (< 21 j)', '#86efac'], ['mature', 'Mûres (≥ 21 j)', '#16a34a'], ['susp', 'Suspendues', '#facc15']];
      body.querySelector('#st').innerHTML = `<div class="card"><div class="stats">
          <div class="stat"><b>${todayN}</b><span>révisions aujourd'hui</span></div>
          <div class="stat"><b>${ret == null ? '—' : ret + ' %'}</b><span>réussite (30 j, cartes en révision)</span></div>
          <div class="stat"><b>${avgR == null ? '—' : avgR + ' %'}</b><span>mémoire moyenne actuelle</span></div>
          <div class="stat"><b>${streak} j</b><span>série</span></div>
          <div class="stat"><b>${all.length}</b><span>cartes</span></div></div></div>
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));margin-top:16px">
          <div class="card"><div class="card-title">${App.icon('chart', 14)}Prévision (14 jours)</div>
            <div class="fc-bars">${fc.map((n, i) => `<div title="${n} carte(s)"><span style="height:${n / fmax * 100}%"></span><small>${i === 0 ? 'auj.' : '+' + i}</small></div>`).join('')}</div></div>
          <div class="card"><div class="card-title">${App.icon('layers', 14)}Répartition</div>
            <div class="fc-split">${segs.map(([k, , c]) => cat[k] ? `<i style="flex:${cat[k]};background:${c}"></i>` : '').join('') || '<i style="flex:1;background:var(--card2)"></i>'}</div>
            ${segs.map(([k, l, c]) => `<div class="row small" style="margin-top:6px"><span class="chip"><span class="dot" style="background:${c}"></span>${l}</span><span class="spacer"></span><b>${cat[k]}</b></div>`).join('')}</div></div>
        <div class="card" style="margin-top:16px"><div class="card-title">${App.icon('flame', 14)}Activité (6 derniers mois)</div><div class="heat fc-heat">${heat.join('')}</div></div>`;
    };
    body.querySelector('#st-deck').onchange = draw; draw();
  }

  /* ---------------- Sauvegarde / import ---------------- */
  async function exportAllFlash() {
    const all = cards(); const images = {};
    const ids = new Set(); Object.values(all).forEach((c) => ['frontImg', 'backImg', 'img'].forEach((k) => c[k] && ids.add(c[k])));
    for (const id of ids) { const v = await getImg(id).catch(() => null); if (v) images[id] = v; }
    download('flashcards-' + App.dateKey() + '.json', JSON.stringify({ app: 'ecosysteme-flash', version: 1, exportedAt: new Date().toISOString(), decks: decks(), cards: all, images, log: log() }), 'application/json');
    App.toast('Export prêt (' + Object.keys(all).length + ' cartes, ' + Object.keys(images).length + ' photos)');
  }
  function importFile(file, done) {
    if (!file) return;
    const r = new FileReader();
    r.onload = async () => {
      const text = String(r.result);
      let obj = null;
      try { obj = JSON.parse(text); } catch (e) { /* fichier texte */ }
      if (obj && typeof obj === 'object') {
        if (obj.app !== 'ecosysteme-flash') return App.toast('Fichier non reconnu');
        try {
          if (!confirm('Importer ' + Object.keys(obj.cards || {}).length + ' carte(s) et ' + (obj.decks || []).length + ' paquet(s) ? Les cartes déjà présentes avec le même identifiant seront remplacées.')) return;
          for (const [id, v] of Object.entries(obj.images || {})) { await IDB.put(id, v); imgCache.set(id, v); }
          const ds = decks(); (obj.decks || []).forEach((d) => { const i = ds.findIndex((x) => x.id === d.id); if (i >= 0) ds[i] = d; else ds.push(d); }); saveDecks(ds);
          putCards(Object.values(obj.cards || {}));
          if (obj.log && !log().length) S.set('log', obj.log.slice(-10000));
          App.toast('Import terminé ✓'); done && done();
        } catch (e) { App.toast('Import impossible : ' + e.message); }
        return;
      }
      // Un .json abîmé ne doit pas devenir un paquet de cartes illisibles
      const pairs = /\.json$/i.test(file.name) ? [] : parseLines(text.split(/\r?\n/).filter((l) => !l.startsWith('#')).join('\n'));
      if (!pairs.length) return App.toast('Fichier non reconnu');
      const d = newDeck(file.name.replace(/\.[^.]+$/, ''));
      createMany(d.id, pairs.map(([front, back]) => ({ front, back })));
      App.toast(pairs.length + ' cartes importées dans « ' + d.name + ' »'); done && done();
    };
    r.readAsText(file);
  }

  /* ---------------- Enregistrement ---------------- */
  App.registerModule({
    id: 'flash',
    title: 'Flashcards',
    short: 'Cartes',
    icon: 'cards',
    color: '#6b4f8a',
    order: 35,
    widgetSize: 'sm',
    render,
    init() {
      document.addEventListener('keydown', onKey);
      setTimeout(gcImages, 4000);
    },
    destroy() { keyHandler = null; },
    // Sauvegarde générale (Réglages) : les cartes sont déjà dans localStorage, on ajoute les photos
    async backup() {
      const images = {}; const ids = new Set();
      Object.values(cards()).forEach((c) => ['frontImg', 'backImg', 'img'].forEach((k) => c[k] && ids.add(c[k])));
      for (const id of ids) { const v = await getImg(id).catch(() => null); if (v) images[id] = v; }
      return { images };
    },
    async restore(data) {
      for (const [id, v] of Object.entries(data.images || {})) { await IDB.put(id, v); imgCache.set(id, v); }
    },
    // Synchro automatique (js/sync.js) : les photos utilisées par les cartes, une par fichier
    syncBlobs: {
      ids() { const ids = new Set(); Object.values(cards()).forEach((c) => ['frontImg', 'backImg', 'img'].forEach((k) => c[k] && ids.add(c[k]))); return [...ids]; },
      get: (id) => getImg(id).catch(() => null),
      async has(id) { return !!(await IDB.get(id).catch(() => null)); },
      async put(id, v) { await IDB.put(id, v); imgCache.set(id, v); },
    },
    widget(el) {
      unifyDecks(); if (!decks().length) newDeck('Général', DEFAULT_DECK);
      const all = Object.values(cards()), lg = log(); let tot = 0;
      const rows = decks().map((d) => { const p = pools(d, all, lg); tot += poolSize(p); return { d, p }; });
      el.innerHTML = `<div class="row" style="margin-bottom:10px"><span class="stat"><b>${tot}</b><span>carte(s) à voir aujourd'hui</span></span><span class="spacer"></span>${tot ? '<a class="btn primary sm" href="#/flash/review/all">Réviser</a>' : '<a class="btn sm" href="#/flash/add">Ajouter</a>'}</div>
        ${rows.slice(0, 5).map(({ d, p }) => `<a class="row deck-mini" href="#/flash/review/${d.id}" style="--c:${d.color}"><span class="deck-dot"></span><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(d.name)}</span><span class="deck-counts"><span class="cn-new">${p.neu.length}</span><span class="cn-learn">${p.learn.length}</span><span class="cn-rev">${p.rev.length}</span></span></a>`).join('')}`;
    },
    widgetData() {
      const all = Object.values(cards()), lg = log();
      const per = decks().map((d) => { const p = pools(d, all, lg); return { name: d.name, color: d.color, due: poolSize(p) }; });
      return { dues: all.filter((c) => c.state === 'review' && !c.suspended && c.due >= dayCutoff(Date.now())).map((c) => c.due), due: per.reduce((s, x) => s + x.due, 0), decks: per };
    },
  });

  App.flash = { decks, cards, newDeck, createBasic };
})();
