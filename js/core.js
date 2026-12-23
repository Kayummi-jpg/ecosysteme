/* =====================================================================
   ÉCOSYSTÈME — Noyau
   ---------------------------------------------------------------------
   Le noyau ne connaît AUCUN module en particulier. Chaque module
   s'enregistre avec App.registerModule({...}) et reçoit :
     - un stockage isolé  : App.store('monModule')
     - une route          : #/monModule/...
     - une carte optionnelle sur le dashboard : widget(el)
   Voir docs/AJOUTER-UN-MODULE.md
   ===================================================================== */
(function () {
  'use strict';

  const PREFIX = 'eco:';
  const modules = [];
  const listeners = {};

  /* ---------- Stockage local (par module, JSON) ---------- */
  const cache = new Map();
  const kind = (v) => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v === 'object' ? 'object' : 'simple';
  // Éléments vides (null) d'une liste ou d'un ensemble de fiches : retirés à la lecture, sinon un seul fait planter la page
  const clean = (v) => {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.includes(null) ? v.filter((x) => x !== null) : v;
    for (const k in v) if (v[k] === null) delete v[k];
    return v;
  };
  function store(ns) {
    const k = (key) => PREFIX + ns + ':' + key;
    return {
      get(key, fallback) {
        try {
          const raw = localStorage.getItem(k(key));
          if (raw === null) return fallback;
          const v = JSON.parse(raw);
          // Donnée abîmée (mauvais type) : on repart de la valeur par défaut au lieu de planter
          return fallback == null ? v : kind(v) === kind(fallback) ? clean(v) : fallback;
        } catch (e) { return fallback; }
      },
      /** Lecture rapide (sans re-décoder si rien n'a changé) : ne modifiez PAS l'objet renvoyé. */
      peek(key, fallback) {
        const id = k(key), raw = localStorage.getItem(id), hit = cache.get(id);
        if (hit && hit.raw === raw) return raw === null ? fallback : hit.v;
        const v = this.get(key, fallback); cache.set(id, { raw, v }); return v;
      },
      set(key, value) {
        try {
          localStorage.setItem(k(key), JSON.stringify(value));
          if (window.EcoSync) EcoSync.touch(k(key)); // note la modification pour la synchro
        } catch (e) {
          console.warn('Stockage', e);
          toast('Mémoire de l\'app pleine : la dernière modification n\'est pas enregistrée. Faites une sauvegarde dans Réglages.', 7000);
        }
        emit('store:' + ns, { key, value });
        return value;
      },
      update(key, fallback, fn) {
        const v = fn(this.get(key, fallback));
        return this.set(key, v);
      },
      remove(key) { localStorage.removeItem(k(key)); if (window.EcoSync) EcoSync.touch(k(key)); },
    };
  }

  /* ---------- Bus d'évènements (communication entre modules) ---------- */
  function on(evt, fn) { (listeners[evt] = listeners[evt] || []).push(fn); return () => off(evt, fn); }
  function off(evt, fn) { listeners[evt] = (listeners[evt] || []).filter((f) => f !== fn); }
  function emit(evt, data) { (listeners[evt] || []).forEach((f) => { try { f(data); } catch (e) { console.error(e); } }); }

  /* ---------- Utilitaires ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => { n = String(n); return n.length < 2 ? '0' + n : n; };
  const dateKey = (d) => { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  /** Date écrite en français. Le formateur est gardé : toLocaleDateString en reconstruit un à chaque appel (environ 0,3 ms). */
  const formats = new Map();
  const frDate = (d, opts) => {
    if (isNaN(d)) return '';
    const k = JSON.stringify(opts || {}); let f = formats.get(k);
    if (!f) formats.set(k, f = new Intl.DateTimeFormat('fr-FR', opts));
    return f.format(d);
  };
  /** Nombre de jours depuis le 1er janvier 2024 (heure locale) — sert à choisir le mot du jour. */
  const dayNumber = (d) => { d = d || new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2024, 0, 1)) / 86400000); };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /** Question à choix { o, a } avec ses choix mélangés : dans les cours, la bonne réponse est presque toujours écrite en deuxième. */
  const mix = (q) => { const order = shuffle(q.o.map((_, i) => i)); return Object.assign({}, q, { o: order.map((i) => q.o[i]), a: order.indexOf(q.a) }); };
  const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const normalize = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();

  /* ---------- Icônes (SVG en ligne, style trait) ---------- */
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
    book: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5A2.5 2.5 0 0 1 6.5 19H20v3H6.5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
    zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    left: '<path d="m15 18-6-6 6-6"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    volume: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
    flame: '<path d="M12 22c4 0 7-2.7 7-7 0-3-2-5.5-3.5-7-.3 2-1.5 3-2.5 3 0-3-1-6-4-9 0 4-4 6.5-4 12 0 4.3 3 8 7 8z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
    sparkles: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    cards: '<rect x="3" y="7" width="13" height="14" rx="2.5"/><path d="M8 3.5h10.5A2.5 2.5 0 0 1 21 6v11"/>',
    camera: '<path d="M3 8.5A2.5 2.5 0 0 1 5.5 6H8l1.5-2h5L16 6h2.5A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="3.5"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
    upload: '<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
    text: '<path d="M4 7V5h16v2M9 19h6M12 5v14"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    tasks: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="m8 12 3 3 5-6"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M9.5 2.5h5M18.5 6.5l1.5-1.5"/>',
    pen: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    repeat: '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
    play: '<path d="M7 4.5v15l12-7.5z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    filter: '<path d="M3 5h18l-7 8.5V19l-4 2v-7.5z"/>',
    brain: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3h0a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3h0a3 3 0 0 1-3-3"/>',
  };
  const icon = (name, size) => '<svg class="ico" width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || P.layers) + '</svg>';

  /* ---------- Synthèse vocale (gratuite, intégrée au navigateur) ---------- */
  function speak(text, lang, rate) {
    if (!('speechSynthesis' in window)) return toast('Synthèse vocale indisponible sur cet appareil');
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang; u.rate = rate || 0.9;
    const v = speechSynthesis.getVoices().find((x) => x.lang && x.lang.replace('_', '-').toLowerCase().startsWith(lang.toLowerCase().slice(0, 2)));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  }

  /* ---------- Interface : toast & modale ---------- */
  function toast(msg, ms) {
    const el = document.createElement('div');
    el.className = 'toast'; el.textContent = msg;
    document.getElementById('toast-root').appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, ms || 2200);
  }

  function modal(title, bodyHtml, opts) {
    opts = opts || {};
    const root = document.getElementById('modal-root');
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<div class="modal-head"><h3>' + esc(title) + '</h3><button class="icon-btn" data-close aria-label="Fermer">' + icon('x') + '</button></div>' +
      '<div class="modal-body">' + bodyHtml + '</div></div>';
    let open = true;
    const close = () => { if (!open) return; open = false; wrap.style.pointerEvents = 'none'; wrap.classList.remove('show'); setTimeout(() => wrap.remove(), 200); document.removeEventListener('keydown', onKey); if (opts.onClose) opts.onClose(); };
    const onKey = (e) => { if (e.key === 'Escape' && wrap === root.lastElementChild) close(); }; // seulement la fenêtre du dessus
    wrap.closeModal = close;
    wrap.addEventListener('click', (e) => { if (!open) { e.stopPropagation(); e.preventDefault(); } }, true); // double appui pendant la fermeture : ignoré
    wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', onKey);
    root.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('show'));
    return { el: wrap.querySelector('.modal-body'), close };
  }

  /* ---------- Paramètres globaux (thème, couleur d'accent) ---------- */
  const settings = store('core');
  const ACCENTS = ['#b4532a', '#2f5d8a', '#3d7a5a', '#9a3f5a', '#b07a1c', '#6b4f8a', '#1f6f78', '#5a554c'];
  const OLD_ACCENTS = ['#7c6cff', '#3b82f6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#a3a3a3'];
  function applyTheme() {
    const theme = settings.get('theme', 'light');
    if (OLD_ACCENTS.includes(settings.get('accent', ''))) settings.remove('accent'); // ancienne palette → nouvelle
    const accent = settings.get('accent', ACCENTS[0]);
    const resolved = theme === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : theme;
    document.documentElement.dataset.theme = resolved;
    document.documentElement.style.setProperty('--accent', accent);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = resolved === 'light' ? '#f4f1ea' : '#181715';
  }

  /* ---------- Modules & routeur ---------- */
  function registerModule(def) {
    if (!def || !def.id || typeof def.render !== 'function') throw new Error('Module invalide : id et render() requis');
    def.order = def.order == null ? 50 : def.order;
    def.nav = def.nav !== false;
    modules.push(def);
    modules.sort((a, b) => a.order - b.order);
  }
  const getModule = (id) => modules.find((m) => m.id === id);
  let current = null, shownDay = '';

  function parseRoute() {
    const parts = (location.hash.replace(/^#\/?/, '') || 'dashboard').split('/').map((p) => { try { return decodeURIComponent(p); } catch (e) { return p; } });
    return { id: parts[0], params: parts.slice(1) };
  }
  function go(path) { location.hash = '#/' + path; }

  /* Téléphone : quatre raccourcis au choix dans la barre du bas, et « Plus » pour tous les modules */
  const shortcuts = (links) => {
    const ids = links.map((m) => m.id);
    const fav = settings.get('shortcuts', ['dashboard', 'calendar', 'tasks', 'lang']).filter((id) => ids.includes(id));
    return fav.concat(ids.filter((id) => !fav.includes(id))).slice(0, 4);
  };
  function markNav() {
    const id = current ? current.id : ''; let seen = false;
    document.querySelectorAll('#nav-links a').forEach((a) => { const on = a.dataset.id === id; a.classList.toggle('active', on); if (on && a.classList.contains('fav')) seen = true; });
    const b = document.getElementById('nav-more'); if (b) b.classList.toggle('active', !!id && !seen);
  }
  function navSheet(links) {
    let edit = false, fav = shortcuts(links);
    const m = modal('Tous les modules', '<div class="nav-grid"></div><div class="row" style="margin-top:14px"><span class="small muted" id="ns-t"></span><span class="spacer"></span><button class="btn sm" id="ns-e">Choisir les raccourcis</button></div>');
    const draw = () => {
      m.el.querySelector('.nav-grid').innerHTML = links.map((x) => '<button type="button" data-id="' + x.id + '" class="' + (edit && fav.includes(x.id) ? 'on' : '') + '" style="--mc:' + (x.color || 'var(--accent)') + '">' + icon(x.icon, 24) + '<span>' + esc(x.short || x.title) + '</span></button>').join('');
      m.el.querySelector('#ns-t').textContent = edit ? fav.length + ' sur 4 choisis' : '';
      m.el.querySelector('#ns-e').textContent = edit ? 'Terminé' : 'Choisir les raccourcis';
    };
    m.el.querySelector('.nav-grid').onclick = (e) => {
      const b = e.target.closest('[data-id]'); if (!b) return; const id = b.dataset.id;
      if (!edit) { m.close(); go(id); return; }
      if (fav.includes(id)) fav = fav.filter((x) => x !== id); else if (fav.length < 4) fav = fav.concat(id); else return toast('Quatre raccourcis au maximum : retirez-en un d\'abord');
      draw();
    };
    m.el.querySelector('#ns-e').onclick = () => { if (edit) { settings.set('shortcuts', links.map((x) => x.id).filter((id) => fav.includes(id))); renderNav(); } edit = !edit; draw(); };
    draw();
  }

  function renderNav() {
    const hidden = settings.get('hiddenModules', []);
    const links = modules.filter((m) => m.nav && !hidden.includes(m.id));
    const fav = shortcuts(links);
    document.getElementById('nav-links').innerHTML = links.map((m) =>
      '<a href="#/' + m.id + '" data-id="' + m.id + '" class="' + (fav.includes(m.id) ? 'fav' : '') + '" style="--mc:' + (m.color || 'var(--accent)') + '">' + icon(m.icon) + '<span>' + esc(m.short || m.title) + '</span></a>'
    ).join('') + '<button type="button" id="nav-more" aria-haspopup="dialog">' + icon('list') + '<span>Plus</span></button>';
    document.getElementById('nav-more').onclick = () => navSheet(links);
    markNav();
  }

  /* Changement d'onglet : le contenu apparaît en douceur et l'onglet choisi reste visible sur téléphone */
  document.addEventListener('click', (e) => {
    if (!e.target.closest || !e.target.closest('.tabs button')) return;
    const view = document.getElementById('view'), on = view.querySelector('.tabs button.on');
    if (on) { const bar = on.parentElement; bar.scrollLeft = on.offsetLeft - bar.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2; }
    view.classList.add('swap'); clearTimeout(swapTimer); swapTimer = setTimeout(() => view.classList.remove('swap'), 350);
  });

  let enterTimer = 0, swapTimer = 0;
  function route() {
    const { id, params } = parseRoute();
    const mod = getModule(id) || getModule('dashboard');
    const entering = current !== mod; // apparition en douceur au changement de page, pas à chaque mise à jour
    if (current && current.destroy) { try { current.destroy(); } catch (e) { console.error(e); } }
    current = mod; shownDay = dateKey();
    document.querySelectorAll('.modal-wrap').forEach((w) => { if (w.closeModal) w.closeModal(); }); // retour arrière : la fenêtre ouverte se ferme avec sa page
    const view = document.getElementById('view');
    view.innerHTML = '';
    view.className = 'view-' + mod.id + (entering ? ' enter' : '');
    clearTimeout(enterTimer); if (entering) enterTimer = setTimeout(() => view.classList.remove('enter'), 450);
    markNav();
    document.title = (mod.id === 'dashboard' ? '' : mod.title + ' · ') + 'Écosystème';
    try { mod.render(view, params); } catch (e) { console.error(e); view.innerHTML = '<div class="card">Erreur dans le module « ' + esc(mod.title) + ' » : ' + esc(e.message) + '</div>'; }
    view.scrollTop = 0; window.scrollTo(0, 0);
  }

  /* ---------- Sauvegarde / restauration (pour synchroniser Surface ⇄ iPhone) ---------- */
  function exportAll() {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key.startsWith(PREFIX)) data[key] = localStorage.getItem(key);
    }
    return { app: 'ecosysteme', version: 1, exportedAt: new Date().toISOString(), data };
  }
  function importAll(obj) {
    if (!obj || obj.app !== 'ecosysteme' || !obj.data) throw new Error('Fichier de sauvegarde non reconnu');
    // « Restaurer » remplace : ce qui n'est pas dans la sauvegarde est retiré
    Object.keys(localStorage).forEach((k) => { if (k.startsWith(PREFIX) && !(k in obj.data)) { localStorage.removeItem(k); if (window.EcoSync) EcoSync.touch(k); } });
    Object.keys(obj.data).forEach((k) => { if (k.startsWith(PREFIX)) { localStorage.setItem(k, obj.data[k]); if (window.EcoSync) EcoSync.touch(k); } });
  }

  /* Sauvegarde COMPLÈTE : localStorage + données que les modules gardent ailleurs
     (ex. photos des flashcards dans IndexedDB). Un module peut fournir :
       backup()  → Promise<objet>   ;   restore(objet) → Promise */
  async function backup() {
    const out = exportAll(); out.extra = {};
    for (const m of modules) {
      if (typeof m.backup === 'function') { try { out.extra[m.id] = await m.backup(); } catch (e) { console.error(e); } }
    }
    return out;
  }
  async function restore(obj) {
    importAll(obj);
    for (const m of modules) {
      if (typeof m.restore === 'function' && obj.extra && obj.extra[m.id]) await m.restore(obj.extra[m.id]);
    }
  }
  /** Crée le fichier de sauvegarde : feuille de partage sur iPhone (iCloud Drive, AirDrop…), téléchargement sinon. */
  async function saveBackupFile() {
    const data = await backup();
    const name = 'ecosysteme-sauvegarde-' + dateKey() + '.json';
    const text = JSON.stringify(data);
    const prev = settings.get('lastBackup', 0);
    settings.set('lastBackup', Date.now());
    const mobile = matchMedia('(pointer: coarse)').matches;
    if (mobile && navigator.canShare) {
      const file = new File([text], name, { type: 'application/json' });
      if (navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'Sauvegarde Écosystème' }); return 'shared'; }
        catch (e) { if (e.name === 'AbortError') { settings.set('lastBackup', prev); return 'cancel'; } }
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    return 'downloaded';
  }

  /* ---------- Stockage protégé : demande au navigateur de ne jamais effacer les données ---------- */
  async function persist() {
    if (!navigator.storage || !navigator.storage.persist) return null;
    try { return (await navigator.storage.persisted()) || (await navigator.storage.persist()); } catch (e) { return false; }
  }
  async function storageInfo() {
    const info = { supported: !!(navigator.storage && navigator.storage.persist), persisted: false, usage: null, quota: null,
      standalone: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true };
    try { if (navigator.storage && navigator.storage.persisted) info.persisted = await navigator.storage.persisted(); } catch (e) { /* ignoré */ }
    try { if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); info.usage = e.usage; info.quota = e.quota; } } catch (e) { /* ignoré */ }
    return info;
  }

  /* ---------- Rappel de sauvegarde ---------- */
  function backupReminder() {
    const every = settings.get('backupEvery', 7); // jours ; 0 = jamais
    const now = Date.now();
    if (!settings.get('lastBackup', 0)) { settings.set('lastBackup', now); return; } // première utilisation : on démarre le compteur
    if (!every || document.querySelector('.modal-wrap')) return;
    // Synchro active et récente : les données sont déjà copiées (avec historique) dans le dépôt privé
    if (window.EcoSync && EcoSync.connected() && now - EcoSync.status().last < every * 86400000) return;
    const since = Math.floor((now - settings.get('lastBackup', now)) / 86400000);
    if (since < every || now < settings.get('backupSnooze', 0)) return;
    const m = modal('Pensez à sauvegarder', `<p style="margin-top:0">Votre dernière sauvegarde date de <b>${since} jours</b>.
      Vos données ne sont enregistrées que sur cet appareil : une sauvegarde vous protège en cas de perte, de changement d'appareil
      ou d'effacement du navigateur, et sert à transférer vos données entre la Surface et l'iPhone.</p>
      <p class="small muted">Enregistrez le fichier dans iCloud Drive ou OneDrive. Il contient tout, y compris les photos des flashcards.</p>
      <div class="row wrap" style="margin-top:16px"><button class="btn ghost sm" id="bk-never">Ne plus rappeler</button><span class="spacer"></span>
      <button class="btn" id="bk-later">Plus tard</button><button class="btn primary" id="bk-now">${icon('download', 16)}Sauvegarder maintenant</button></div>`);
    m.el.querySelector('#bk-now').onclick = async () => {
      const r = await saveBackupFile();
      if (r !== 'cancel') { m.close(); toast('Sauvegarde créée ✓'); }
    };
    m.el.querySelector('#bk-later').onclick = () => { settings.set('backupSnooze', now + 2 * 86400000); m.close(); };
    m.el.querySelector('#bk-never').onclick = () => { settings.set('backupEvery', 0); m.close(); toast('Rappel désactivé (réactivable dans Réglages)'); };
  }

  /* ---------- Données volumineuses ----------
     App.bigData({ module: [fichiers] }) dans index.html : les fichiers sont chargés un par un après
     le premier affichage, ceux du module ouvert d'abord, sans bloquer l'écran.
     App.onData(fn, module) : exécute fn quand les fichiers de ce module sont là (sans module : tous). */
  const groups = {}, waiting = [], loaded = new Set(); let touched = false, dataOk = false;
  const isReady = (g) => g ? !groups[g] || loaded.has(g) : dataOk;
  const run = (fn) => { try { fn(); } catch (e) { console.error(e); } };
  const onData = (fn, g) => { if (isReady(g)) fn(); else waiting.push({ fn, g }); };
  const flush = () => { waiting.splice(0).forEach((w) => { if (isReady(w.g)) run(w.fn); else waiting.push(w); }); };
  const idle = () => new Promise((ok) => document.hidden ? ok() : window.requestIdleCallback ? requestIdleCallback(ok, { timeout: 300 }) : setTimeout(ok, 16));
  const script = (src) => new Promise((ok) => { const el = document.createElement('script'); el.src = src; el.onload = () => ok(true); el.onerror = () => { console.warn('Données absentes : ' + src); ok(false); }; document.head.appendChild(el); });
  async function bigData(list) {
    Object.assign(groups, list);
    const todo = Object.keys(list);
    while (todo.length) {
      const i = Math.max(0, todo.indexOf(current ? current.id : ''));
      const g = todo.splice(i, 1)[0];
      for (const src of list[g]) { await idle(); await script(src); }
      loaded.add(g); flush();
      // On redessine la page concernée, sauf si l'utilisateur a déjà commencé quelque chose
      if (current && current.id === g && !touched) route();
    }
    dataOk = true; flush();
    if (current && current.id === 'dashboard' && !touched) route();
  }
  /* App.lazyData({ groupe: [fichiers] }) : déclarés avant App.start(), chargés seulement quand un module les demande
     avec App.need(groupe) → Promise<bool>. En cas d'échec (hors-ligne), on peut redemander. */
  const lazy = {}, asked = {};
  const lazyData = (list) => { Object.assign(lazy, list); };
  const need = (g) => asked[g] || (asked[g] = Promise.all((lazy[g] || []).map(script)).then((r) => { const ok = r.length > 0 && r.every(Boolean); if (!ok) delete asked[g]; return ok; }));
  ['pointerdown', 'keydown'].forEach((e) => document.addEventListener(e, () => { touched = true; }, { once: true, capture: true }));

  /* ---------- Retour dans l'app ----------
     Laissée ouverte, l'app garderait la page d'hier : au changement de jour, on redessine
     (sauf exercice, saisie ou fenêtre en cours). */
  const busy = () => document.querySelector('.modal-wrap, #view .lesson-box, #view .quiz-opt') || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
  function checkDay() {
    if (!shownDay || shownDay === dateKey() || busy()) return;
    emit('newday'); route();
  }

  /* ---------- Mode hors-ligne et mises à jour (voir sw.js) ---------- */
  function serviceWorker() {
    if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
    const sw = navigator.serviceWorker; const had = !!sw.controller; let last = Date.now();
    sw.register('sw.js').then((reg) => {
      document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 3600000) { last = Date.now(); reg.update().catch(() => {}); } });
    }).catch((e) => console.warn('SW', e));
    sw.addEventListener('controllerchange', () => {
      if (!had) return;
      if (!touched || (document.hidden && !busy())) location.reload();
      else toast('Nouvelle version prête : elle s\'affichera au prochain lancement', 4000);
    });
  }

  function start() {
    applyTheme();
    matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme);
    modules.forEach((m) => { if (m.init) { try { m.init(); } catch (e) { console.error(e); } } });
    renderNav();
    window.addEventListener('hashchange', route);
    route();
    serviceWorker();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDay(); });
    setInterval(checkDay, 60000);
    if (window.speechSynthesis) speechSynthesis.getVoices();
    persist();
    if (window.EcoSync) EcoSync.startAuto();
    setTimeout(backupReminder, 2500);
  }

  window.App = {
    registerModule, getModule, get modules() { return modules.slice(); },
    store, on, off, emit, go, route, renderNav, applyTheme, start, bigData, onData, lazyData, need, busy, get dataReady() { return dataOk; },
    esc, pad, dateKey, frDate, parseKey, dayNumber, uid, shuffle, mix, rand, normalize,
    icon, speak, toast, modal, exportAll, importAll, backup, restore, saveBackupFile, persist, storageInfo, ACCENTS, settings,
    data: {},
  };
})();
