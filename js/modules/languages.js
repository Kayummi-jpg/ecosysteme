/* =====================================================================
   Module : Langues (espagnol, russe, chinois — extensible)
   ---------------------------------------------------------------------
   Conçu à partir de ce que la recherche en sciences cognitives montre
   le plus solidement (voir l'onglet « Méthode ») :
     1. RÉPÉTITION ESPACÉE (FSRS)  — chaque mot est revu juste avant d'être oublié.
     2. RAPPEL ACTIF               — on produit la réponse plutôt que de la reconnaître :
        chaque mot a une carte de compréhension (langue → français) ET, dès qu'elle
        est stable, une carte de PRODUCTION (français → langue, réponse tapée et
        corrigée automatiquement, donc notée objectivement).
     3. CONTEXTE                   — phrases d'exemple, textes à trous, lecture guidée
        (input compréhensible) avec glossaire au toucher et ajout de mots.
     4. ENTRELACEMENT              — révisions mélangées (types d'exercices, langues).
     5. GRAMMAIRE EN PRATIQUE       — règles courtes + exercices à trous, eux aussi en FSRS.
     6. CHARGE MAÎTRISÉE           — plan du jour : révisions d'abord, nouveaux mots
        limités (budget quotidien réduit automatiquement si le retard s'accumule).
     7. MOTS RÉCALCITRANTS         — repérés après plusieurs oublis ; vous leur ajoutez
        un moyen mnémotechnique (méthode des mots-clés).
   Données : data/lang-xx.js (+ fichiers complémentaires data/lang-xx-*.js).
   Format d'un mot : ["terme", "traduction", "romanisation", "exemple", "trad. exemple", "romanisation exemple"]
   ===================================================================== */
(function () {
  const S = App.store('lang');
  const LANGS = () => window.ECO_LANGS || {};
  const DAY = 86400000;
  const esc = App.esc;

  /* ================= Données ================= */
  let INDEX = null, GINDEX = null, WORDS = {};
  /** Une unité peut fournir directement `items` : on la découpe en leçons de ~7 mots. */
  function prepare() {
    // Unités rangées par niveau (l'ordre du fichier est gardé à l'intérieur d'un niveau)
    Object.values(LANGS()).forEach((L) => { const r = (u) => { const i = (L.levels || []).indexOf(u.level); return i < 0 ? 0 : i; }; L.units = (L.units || []).map((u, i) => [u, i]).sort((a, b) => r(a[0]) - r(b[0]) || a[1] - b[1]).map((x) => x[0]); });
    Object.values(LANGS()).forEach((L) => (L.units || []).forEach((u) => {
      if (u.lessons || !u.items) return;
      const n = Math.max(1, Math.round(u.items.length / (u.size || 7)));
      const per = Math.ceil(u.items.length / n);
      u.lessons = [];
      for (let i = 0; i < u.items.length; i += per) {
        const items = u.items.slice(i, i + per);
        u.lessons.push({ title: items.slice(0, 3).map((it) => it[0]).join(' · ') + (items.length > 3 ? ' …' : ''), items });
      }
    }));
  }
  const customWords = (lang) => (S.get('custom', {})[lang] || []);
  function mkItem(L, it, ui, li, custom) {
    const ex = (L.examples && L.examples[it[0]]) || [];
    return { id: L.id + ':' + it[0], lang: L.id, term: it[0], fr: it[1], roman: it[2] || '', ex: it[3] || ex[0] || '', exFr: it[4] || ex[1] || '', exRoman: it[5] || ex[2] || '', unit: ui, lesson: li, letter: /^\S \S$/.test(it[0]), custom: !!custom };
  }
  let indexed = 0; // nombre d'unités indexées : le vocabulaire arrive en plusieurs fichiers (App.bigData)
  function index() {
    const n = Object.values(LANGS()).reduce((s, L) => s + (L.units || []).length, 0);
    if (INDEX && n === indexed) return INDEX;
    indexed = n;
    prepare();
    INDEX = {}; GINDEX = {};
    Object.values(LANGS()).forEach((L) => {
      (L.units || []).forEach((u, ui) => u.lessons.forEach((les, li) => les.items.forEach((it) => {
        const id = L.id + ':' + it[0]; if (!INDEX[id]) INDEX[id] = mkItem(L, it, ui, li);
      })));
      customWords(L.id).forEach((w) => { const id = L.id + ':' + w[0]; if (!INDEX[id]) INDEX[id] = mkItem(L, w, -1, -1, true); });
      (L.grammar || []).forEach((g) => (g.drills || []).forEach((d, i) => {
        const id = L.id + ':g:' + g.id + ':' + i;
        GINDEX[id] = { id, lang: L.id, topic: g, i, q: d[0], a: d[1], hint: d[2] || '', gram: true };
      }));
    });
    WORDS = {}; for (const id in INDEX) { const l = INDEX[id].lang; WORDS[l] = (WORDS[l] || 0) + 1; }
    return INDEX;
  }
  const reindex = () => { INDEX = null; GINDEX = null; index(); };
  /** Que représente une carte ? compréhension (rec), production (prod) ou grammaire (gram) */
  function info(cardId) {
    const idx = index();
    if (GINDEX[cardId]) return { kind: 'gram', g: GINDEX[cardId], lang: GINDEX[cardId].lang };
    if (cardId.endsWith('#p')) { const it = idx[cardId.slice(0, -2)]; return it ? { kind: 'prod', it, lang: it.lang } : null; }
    const it = idx[cardId]; return it ? { kind: 'rec', it, lang: it.lang } : null;
  }

  const prefs = () => Object.assign({ retention: 0.9, autoplay: true, dailyGoal: 20, levels: {}, newPerDay: 12, production: true, prodPerDay: 15, zhTyping: 'pinyin', rate: 0.9 }, S.get('prefs', {}));
  // Les cartes (des milliers) ne sont relues que si le texte enregistré a changé. Ne pas modifier l'objet renvoyé.
  let cardsRaw = null, cardsMemo = {};
  const cards = () => {
    const raw = localStorage.getItem('eco:lang:cards');
    if (raw !== cardsRaw) { cardsRaw = raw; cardsMemo = S.get('cards', {}); }
    return cardsMemo;
  };
  const saveCard = (c) => S.update('cards', {}, (all) => { all[c.id] = c; return all; });
  const saveCards = (list) => { if (list.length) S.update('cards', {}, (all) => { list.forEach((c) => { all[c.id] = c; }); return all; }); };
  const lessonKey = (L, ui, li) => L.units[ui].title + '#' + li;
  const levelOf = (L) => prefs().levels[L.id] || L.defaultLevel || (L.levels || [''])[0];
  const rank = (L, lvl) => Math.max(0, (L.levels || []).indexOf(lvl));
  const progress = (lang) => (S.get('lessons', {})[lang] || {});
  const notes = () => S.get('notes', {});

  /* ================= Activité, journal des révisions ================= */
  function markActive(xp) {
    S.update('xp', 0, (x) => x + xp);
    S.update('days', {}, (d) => { const k = App.dateKey(); d[k] = (d[k] || 0) + xp; return d; });
  }
  function logReview(id, g, kind) {
    S.update('revlog', [], (l) => { l.push([Date.now(), id, g, kind]); return l.length > 6000 ? l.slice(-5000) : l; });
  }
  function bumpIntro(lang, n) { S.update('intro', {}, (x) => { const k = App.dateKey(); x[k] = x[k] || {}; x[k][lang] = (x[k][lang] || 0) + n; Object.keys(x).filter((d) => d < App.dateKey(new Date(Date.now() - 20 * DAY))).forEach((d) => delete x[d]); return x; }); }
  const introToday = (lang) => ((S.get('intro', {})[App.dateKey()] || {})[lang] || 0);
  function streak() {
    const d = S.get('days', {}); let n = 0;
    for (let i = 0; i < 3650; i++) { const k = new Date(); k.setDate(k.getDate() - i); if (d[App.dateKey(k)]) n++; else if (i > 0) break; }
    return n;
  }

  /* ================= Cartes dues ================= */
  /** Ajoute progressivement les cartes de PRODUCTION des mots déjà stables (≥ 3 jours). */
  function ensureProduction(lang) {
    const p = prefs(); if (!p.production) return;
    const all = cards(); const today = App.dateKey();
    const done = (S.get('prodIntro', {})[today] || {})[lang] || 0;
    let budget = p.prodPerDay - done; if (budget <= 0) return;
    const fresh = [];
    Object.values(all).forEach((c) => {
      if (budget <= 0 || c.id.endsWith('#p') || c.id.includes(':g:')) return;
      const it = index()[c.id]; if (!it || it.lang !== lang || it.letter) return;
      if (c.state !== 'review' || c.S < 3 || all[c.id + '#p']) return;
      fresh.push(Object.assign(FSRS.newCard(c.id + '#p'), { due: Date.now() })); budget--;
    });
    if (!fresh.length) return;
    saveCards(fresh);
    S.update('prodIntro', {}, (x) => { x[today] = x[today] || {}; x[today][lang] = (x[today][lang] || 0) + fresh.length; Object.keys(x).filter((d) => d !== today).forEach((d) => delete x[d]); return x; });
  }
  /** Cartes rangées par langue, refaites seulement quand les cartes ou le vocabulaire changent. */
  let sorted = { all: null };
  function cardsOf(lang) {
    const all = cards(), idx = index();
    if (sorted.all !== all || sorted.idx !== idx) {
      const by = {}, list = [];
      for (const k in all) { const c = all[k], i = c && info(c.id); if (!i) continue; list.push(c); const o = by[i.lang] = by[i.lang] || { any: [], rec: [] }; o.any.push(c); if (i.kind === 'rec') o.rec.push(c); }
      sorted = { all, idx, by, list };
    }
    return lang ? sorted.by[lang] || { any: [], rec: [] } : { any: sorted.list };
  }
  function dueCards(lang, opts) {
    if (!opts || !opts.noIntro) Object.keys(LANGS()).forEach((l) => { if (!lang || l === lang) ensureProduction(l); });
    const now = Date.now();
    return cardsOf(lang).any.filter((c) => c.due <= now && !c.suspended).map((c) => [FSRS.currentR(c) || 0, c]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  }
  const langCards = (lang) => cardsOf(lang).rec.slice();
  const allLangCards = (lang) => cardsOf(lang).any.slice();

  /* ================= Plan du jour ================= */
  function plan(L) {
    index();
    const p = prefs();
    const due = dueCards(L.id).length;
    // Charge maîtrisée : beaucoup de retard → on ralentit (ou on stoppe) l'introduction de mots nouveaux
    const factor = due > 200 ? 0 : due > 120 ? 0.34 : due > 60 ? 0.67 : 1;
    const budget = Math.round(p.newPerDay * factor);
    const newLeft = Math.max(0, budget - introToday(L.id));
    const minutes = Math.round(due * 9 / 60 + (newLeft ? Math.ceil(newLeft / 7) * 4 : 0));
    return { due, newLeft, budget, factor, minutes, next: nextLesson(L) };
  }
  function nextLesson(L) {
    const prog = progress(L.id); const myRank = rank(L, levelOf(L));
    for (let ui = 0; ui < L.units.length; ui++) {
      const u = L.units[ui]; if (u.level && rank(L, u.level) < myRank) continue;
      for (let li = 0; li < (u.lessons || []).length; li++) if (!prog[lessonKey(L, ui, li)]) return { ui, li };
    }
    return null;
  }

  /* ================= Utilitaires ================= */
  const say = (item, text, rate) => App.speak(text || (item.letter ? item.term.split(' ')[0] : item.term.replace(/…/g, '')), LANGS()[item.lang].tts, rate || prefs().rate);
  const badge = (L, size) => '<span class="lang-badge" style="background:' + L.color + ';width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * .5) + 'px">' + L.glyph + '</span>';
  const ARTICLES = { es: /^(el|la|los|las|un|una|unos|unas|lo)\s+/i, ru: null, zh: null };
  /** Réponses acceptées pour un terme : variantes séparées par / , ; « ou », sans parenthèses. */
  function variants(it) {
    const raw = it.term.replace(/\(.*?\)/g, '').replace(/[¿?¡!.…]/g, '');
    const list = raw.split(/[\/,;]| ou /).map((s) => s.trim()).filter(Boolean);
    const out = new Set(list);
    list.forEach((v) => { const a = ARTICLES[it.lang]; if (a && a.test(v)) out.add(v.replace(a, '')); });
    if (it.roman) it.roman.split(/[\/,;]/).forEach((r) => out.add(r.trim()));
    return [...out];
  }
  const lower = (s) => String(s).toLowerCase().replace(/[¿?¡!.,;:«»"“”…]/g, '').replace(/\s+/g, ' ').trim();
  const noTone = (s) => App.normalize(s).replace(/ /g, '');
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  /** Correction d'une réponse tapée : exact / accents / presque / faux. */
  function check(it, input) {
    const v = lower(input); if (!v) return { res: 'empty' };
    const vs = variants(it);
    if (vs.some((x) => lower(x) === v)) return { res: 'exact' };
    if (vs.some((x) => noTone(x) === noTone(v))) return { res: it.lang === 'zh' && /^[a-z0-9 ]+$/.test(v) ? 'exact' : 'accent' };
    const close = vs.some((x) => { const a = noTone(x), b = noTone(v); return a.length >= 5 && lev(a, b) <= 1; });
    return { res: close ? 'close' : 'wrong' };
  }
  /** Met le mot en évidence dans la phrase d'exemple (ou le masque pour un texte à trous). */
  function inSentence(it, mode) {
    if (!it.ex) return '';
    const base = it.term.replace(/\(.*?\)/g, '').split(/[\/,;]/)[0].trim().replace(ARTICLES[it.lang] || /^$/, '');
    const i = base ? it.ex.toLowerCase().indexOf(base.toLowerCase()) : -1;
    if (i < 0) return mode === 'cloze' ? '' : esc(it.ex);
    const w = it.ex.slice(i, i + base.length);
    const mid = mode === 'cloze' ? '<span class="cloze-gap">' + '_'.repeat(Math.max(3, Math.min(10, base.length))) + '</span>' : '<b class="hl">' + esc(w) + '</b>';
    return esc(it.ex.slice(0, i)) + mid + esc(it.ex.slice(i + base.length));
  }
  /** Page du mot dans le Wiktionnaire (sans article ni accent tonique) */
  const wikt = (it) => 'https://fr.wiktionary.org/wiki/' + encodeURIComponent(it.term.normalize('NFD').replace(it.lang === 'ru' ? /\u0301/g : /^$/, '').normalize('NFC').replace(it.lang === 'es' ? /^(el|la|los|las|un|una)(\/\w+)? / : /^$/, ''));
  const repBtn = (it) => `<a class="ev-src" href="${wikt(it)}" target="_blank" rel="noopener">Wiktionnaire</a> ` + App.reportBtn(LANGS()[it.lang].name, it.id, it.term + ' = ' + it.fr + (it.ex ? ' · ' + it.ex + ' / ' + it.exFr : ''));
  const exBlock = (it, opts) => (it.ex ? `<div class="ex-sent">${opts && opts.cloze ? inSentence(it, 'cloze') : inSentence(it)}${it.exRoman ? `<div class="small muted">${esc(it.exRoman)}</div>` : ''}${opts && opts.hideFr ? '' : `<div class="small muted ex-fr">${esc(it.exFr)}</div>`}</div>` : '') + (opts && opts.hideFr ? '' : repBtn(it));
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function listen(lang, onText) {
    if (!SR) return App.toast('Reconnaissance vocale indisponible dans ce navigateur');
    const r = new SR(); r.lang = LANGS()[lang].tts; r.interimResults = false; r.maxAlternatives = 3;
    r.onresult = (e) => onText([...e.results[0]].map((x) => x.transcript));
    r.onerror = (e) => App.toast('Micro : ' + (e.error === 'not-allowed' ? 'accès refusé' : e.error));
    r.start(); App.toast('Parlez…', 1500);
  }

  /* ================= Vues ================= */
  let active = null, tab = 'path', elRef = null;
  function render(el, params) {
    elRef = el; keyHandler = null;
    index();
    const prev = active;
    active = params[0] && LANGS()[params[0]] ? params[0] : null;
    if (active !== prev) tab = 'path';
    if (params[0] === 'review') {
      el.innerHTML = `<div class="page-head"><a class="icon-btn" href="#/lang" aria-label="Retour">${App.icon('left')}</a><div><h1>Révision</h1><div class="sub">Toutes les langues mélangées (entrelacement)</div></div></div><div id="rv-all"></div>`;
      return review(el.querySelector('#rv-all'), null);
    }
    if (params[1]) tab = params[1];
    if (!active) return renderHome(el);
    renderLang(el);
  }

  function renderHome(el) {
    const all = Object.values(LANGS());
    const due = dueCards().length;
    el.innerHTML = `
      <div class="page-head"><div><h1>Langues</h1><div class="sub">Répétition espacée, rappel actif, lecture et grammaire</div></div><span class="spacer"></span>
        <span class="chip">${App.icon('flame', 14)} ${streak()} j</span><span class="chip">${S.get('xp', 0)} XP</span></div>
      ${due ? `<div class="card row wrap" style="margin-bottom:16px;border-left:3px solid var(--accent)"><div><b>${due} carte(s) à réviser</b><div class="small muted">Les langues sont mélangées : l'entrelacement renforce la mémoire à long terme.</div></div><span class="spacer"></span><a class="btn primary" href="#/lang/review">Réviser tout</a></div>` : ''}
      <div class="lang-pick">${all.map((L) => {
        const lc = langCards(L.id); const pl = plan(L);
        const total = L.units.reduce((s, u) => s + u.lessons.length, 0);
        const done = Object.keys(progress(L.id)).length;
        return `<div class="card lang-card" data-l="${L.id}" style="--mc:${L.color}">
          <div class="row">${badge(L, 46)}<div><h2>${L.name}</h2><div class="muted small">${L.native} · niveau ${esc(levelOf(L))}</div></div></div>
          <div class="progress" style="margin:14px 0 8px"><i style="width:${done / total * 100}%;background:${L.color}"></i></div>
          <div class="row small muted"><span>${done}/${total} leçons</span><span class="spacer"></span><span>${lc.length} mots</span>${pl.due ? `<span class="chip" style="color:${L.color}">${pl.due} à revoir</span>` : ''}</div>
          <div class="small muted" style="margin-top:6px">Aujourd'hui : ${pl.due ? pl.due + ' révision(s)' : 'révisions à jour'}${pl.newLeft ? ' · ' + pl.newLeft + ' mot(s) nouveau(x)' : ''} · ~${Math.max(2, pl.minutes)} min</div>
        </div>`;
      }).join('')}</div>
      <div class="card" style="margin-top:16px"><div class="card-title">Activité (XP par jour)</div>${heatmap()}</div>`;
    el.querySelectorAll('.lang-card').forEach((c) => c.onclick = () => App.go('lang/' + c.dataset.l));
  }

  function heatmap() {
    const d = S.get('days', {}); const cells = [];
    for (let i = 7 * 20 - 1; i >= 0; i--) {
      const k = new Date(); k.setDate(k.getDate() - i); const v = d[App.dateKey(k)] || 0;
      const a = v ? Math.min(1, .25 + v / 60) : 0;
      cells.push(`<i title="${App.dateKey(k)} : ${v} XP" style="${v ? 'background:color-mix(in srgb, var(--accent) ' + Math.round(a * 100) + '%, var(--card2))' : ''}"></i>`);
    }
    return '<div class="heat" style="grid-template-rows:repeat(7,14px);grid-auto-flow:column;grid-template-columns:none;grid-auto-columns:14px">' + cells.join('') + '</div>';
  }

  const TABS = [['path', 'Parcours'], ['review', 'Réviser'], ['read', 'Lire'], ['grammar', 'Grammaire'], ['words', 'Mes mots'], ['memory', 'Mémoire'], ['method', 'Méthode']];
  function renderLang(el) {
    const L = LANGS()[active];
    const d = dueCards(active).length;
    el.innerHTML = `
      <div class="page-head"><button class="icon-btn" id="l-back" aria-label="Retour">${App.icon('left')}</button>
        <div><h1 class="row">${badge(L, 34)}${L.name}</h1><div class="sub">${L.native} · ${(index(), WORDS[L.id] || 0)} mots · ${(L.readings || []).length} textes · ${(L.grammar || []).length} points de grammaire</div></div><span class="spacer"></span>
        ${L.levels ? `<label class="row small muted">Mon niveau <select id="l-level" style="width:auto;padding:6px 10px">${L.levels.map((v) => `<option ${v === levelOf(L) ? 'selected' : ''}>${v}</option>`).join('')}</select></label>` : ''}
        <span class="chip">${App.icon('flame', 14)} ${streak()} j</span></div>
      <div class="tabs">${TABS.map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}${k === 'review' && d ? ' (' + d + ')' : ''}</button>`).join('')}</div>
      <div id="l-body"></div>`;
    el.querySelector('#l-back').onclick = () => App.go('lang');
    const lv = el.querySelector('#l-level');
    if (lv) lv.onchange = () => { const p = prefs(); p.levels[L.id] = lv.value; S.set('prefs', p); renderLang(el); };
    el.querySelector('.tabs').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.t; keyHandler = null; renderLang(el); };
    const body = el.querySelector('#l-body');
    ({ path: renderPath, review: (b) => review(b, active), read: renderReadings, grammar: renderGrammar, words: renderWords, memory: renderMemory, method: renderMethod }[tab] || renderPath)(body, L);
  }

  /* ================= Parcours ================= */
  function planCard(L) {
    const pl = plan(L);
    const steps = [];
    if (pl.due) steps.push(`<b>${pl.due}</b> révision(s)`);
    if (pl.newLeft && pl.next) steps.push(`<b>${pl.newLeft}</b> mot(s) nouveau(x)`);
    if ((L.readings || []).length) steps.push('un texte à lire');
    const note = pl.factor < 1 ? `<div class="small" style="color:var(--warn);margin-top:4px">Retard de révisions : nouveaux mots ${pl.factor === 0 ? 'en pause' : 'réduits'} aujourd'hui pour ne pas surcharger votre mémoire.</div>` : '';
    return `<div class="card plan-card"><div class="row wrap"><div style="flex:1;min-width:220px"><div class="card-title" style="margin-bottom:4px">Séance du jour · ~${Math.max(2, pl.minutes)} min</div>
      <div>${steps.length ? steps.join(' → ') : 'Tout est fait pour aujourd\'hui.'}</div>${note}</div>
      <button class="btn primary" id="l-session" ${!pl.due && !(pl.newLeft && pl.next) ? 'disabled' : ''}>${App.icon('play', 16)}${pl.due ? 'Commencer par les révisions' : 'Leçon suivante'}</button></div></div>`;
  }
  function startSession(body, L) {
    const pl = plan(L);
    if (pl.due) return review(body, L.id, { then: true });
    if (pl.next && pl.newLeft) return openLesson(body, L, pl.next.ui, pl.next.li);
    App.toast('Séance terminée pour aujourd\'hui');
  }
  function openLesson(body, L, ui, li) {
    const idx = index(); const les = L.units[ui].lessons[li];
    lesson(body, L, les.items.map((it) => idx[L.id + ':' + it[0]]), { key: lessonKey(L, ui, li) });
  }

  const openLvl = {}; // niveaux dépliés à la main : 'es:B1' → true/false
  function renderPath(body, L, stay) {
    const prog = progress(L.id);
    const myRank = rank(L, levelOf(L));
    const idx = index();
    const learned = langCards(L.id).length;
    const totalLessons = L.units.reduce((s, u) => s + u.lessons.length, 0);
    const doneLessons = L.units.reduce((s, u, ui) => s + u.lessons.filter((_, li) => prog[lessonKey(L, ui, li)]).length, 0);
    let unlocked = true;
    let html = planCard(L) + `<div class="card row wrap" style="margin:12px 0 6px">
      <div><b>${doneLessons}/${totalLessons} leçons</b> · ${learned} mots en mémoire<div class="small muted">Niveau ${esc(levelOf(L))} : les unités en dessous sont ouvertes en révision, la suite se débloque leçon par leçon. Touchez un niveau ou une unité pour les déplier.</div></div>
      <span class="spacer"></span><button class="btn" id="l-practice" ${learned < 4 ? 'disabled' : ''}>${App.icon('sparkles', 16)}Pratique des mots fragiles</button></div><div class="path">`;
    const zig = [0, 50, 80, 50, 0, -50, -80, -50].map((x) => (window.innerWidth < 560 ? x * 0.6 : x));
    let n = 0;
    const cur = nextLesson(L); let lastLvl = null, shut = false;
    const nodesOf = []; // fabrique le HTML des leçons d'une unité, seulement si elle est ouverte
    const nodesHtml = (u, ui, low, open, at) => u.lessons.map((les, li) => {
      const p = prog[lessonKey(L, ui, li)], isOpen = low || !!p || open, todo = open && !p && !low, x = zig[(at + li) % zig.length];
      if (!p && !low) open = false;
      return `<button class="node ${isOpen ? '' : 'locked'}" ${todo ? 'data-todo="1"' : ''} data-u="${ui}" data-li="${li}" style="background:${L.color};transform:translateX(${x}px)" ${isOpen ? '' : 'aria-disabled="true"'} aria-label="${esc(les.title)}">
          ${p ? App.icon('star', 26) : isOpen ? App.icon('play', 24) : '<span style="font-size:20px">·</span>'}${p ? `<span class="crown">${p.done}</span>` : ''}</button>
          <div class="node-label" style="transform:translateX(${x}px)">${esc(les.title)}</div>`;
    }).join('');
    const lvls = {}; L.units.forEach((u, ui) => { const o = lvls[u.level] = lvls[u.level] || { units: 0, n: 0, done: 0 }; o.units++; o.n += u.lessons.length; o.done += u.lessons.filter((_, li) => prog[lessonKey(L, ui, li)]).length; });
    const curLvl = cur ? L.units[cur.ui].level : levelOf(L);
    L.units.forEach((u, ui) => {
      const low = u.level && rank(L, u.level) < myRank;
      const below = low || !cur || ui !== cur.ui;
      if (u.level !== lastLvl) {
        lastLvl = u.level; const key = L.id + ':' + u.level; const o = lvls[u.level];
        shut = !(openLvl[key] == null ? u.level === curLvl : openLvl[key]);
        html += `<button class="path-lvl" data-lvl="${esc(key)}" aria-expanded="${!shut}"><b>${esc(u.level || 'Bases')}</b><span class="small muted">${o.units} unité${o.units > 1 ? 's' : ''} · ${o.done}/${o.n} leçons</span><span class="spacer"></span><span class="small">${shut ? 'Afficher' : 'Masquer'}</span></button>`;
      }
      const uDone = u.lessons.filter((_, li) => prog[lessonKey(L, ui, li)]).length;
      if (!shut) html += `<div class="unit-banner" style="background:${L.color}${below ? ';opacity:.8' : ''}">
        <div class="small row" style="opacity:.9;font-weight:700;gap:6px">UNITÉ ${ui + 1}${u.level ? ` · ${esc(u.level)}` : ''}${low ? ' · RÉVISION' : ''}<span class="spacer"></span>${uDone}/${u.lessons.length}</div>
        <div class="row"><h3>${esc(u.title)}</h3><span class="spacer"></span>
        ${below ? `<button class="btn sm on-color" data-toggle="${ui}">Afficher</button>` : ''}
        <button class="btn sm on-color" data-guide="${ui}">${App.icon('book', 14)}Guide</button></div></div>
        <div class="path ${below ? 'hidden' : ''}" id="unit-${ui}" style="padding:0;width:100%">`;
      const open = unlocked, at = n;
      nodesOf[ui] = () => nodesHtml(u, ui, low, open, at);
      if (!low && uDone < u.lessons.length) unlocked = false;
      n += u.lessons.length;
      if (!shut) html += (below ? '' : nodesOf[ui]()) + '</div>';
    });
    body.innerHTML = html + '</div>';
    body.querySelector('#l-session').onclick = () => startSession(body, L);
    body.querySelector('#l-practice').onclick = () => practice(body, L);
    body.querySelectorAll('[data-toggle]').forEach((b) => b.onclick = () => {
      const box = body.querySelector('#unit-' + b.dataset.toggle); if (!box.innerHTML.trim()) box.innerHTML = nodesOf[+b.dataset.toggle](); box.classList.toggle('hidden');
      b.textContent = box.classList.contains('hidden') ? 'Afficher' : 'Masquer';
    });
    body.querySelectorAll('[data-guide]').forEach((b) => b.onclick = () => {
      const ui = +b.dataset.guide; const u = L.units[ui];
      const m = App.modal('Guide — ' + u.title, `${u.tip ? `<div class="explain">${u.tip}</div>` : ''}
        <div class="row wrap" style="margin-top:12px"><button class="btn sm" id="g-known">${App.icon('check', 14)}Je connais déjà toute l'unité</button></div>
        <h3 style="margin:16px 0 8px">Vocabulaire de l'unité (${u.lessons.reduce((s, l) => s + l.items.length, 0)} mots)</h3>` +
        u.lessons.map((les) => `<div class="small muted" style="margin-top:10px;font-weight:700">${esc(les.title)}</div>` + les.items.map((it) => wordRow(idx[L.id + ':' + it[0]])).join('')).join(''));
      m.el.querySelector('#g-known').onclick = () => {
        if (!confirm('Marquer les ' + u.lessons.length + ' leçons de « ' + u.title + ' » comme acquises ? Les mots seront ajoutés à vos révisions avec un long intervalle.')) return;
        u.lessons.forEach((les, li) => markKnown(L, ui, li));
        m.close(); renderPath(body, L);
      };
      bindSay(m.el);
    });
    body.querySelectorAll('[data-lvl]').forEach((b) => b.onclick = () => { openLvl[b.dataset.lvl] = b.getAttribute('aria-expanded') !== 'true'; const y = window.scrollY; renderPath(body, L, true); window.scrollTo(0, y); });
    body.querySelector('div.path').onclick = (e) => {
      const b = e.target.closest('.node'); if (!b) return;
      if (b.classList.contains('locked')) return App.toast('Terminez la leçon précédente pour débloquer celle-ci');
      const ui = +b.dataset.u, li = +b.dataset.li; const les = L.units[ui].lessons[li];
      const pl = plan(L);
      const m = App.modal(les.title, `<div class="small muted" style="margin-bottom:8px">${esc(L.units[ui].title)} · ${les.items.length} mots</div>` +
        les.items.map((it) => wordRow(idx[L.id + ':' + it[0]])).join('') +
        (!progress(L.id)[lessonKey(L, ui, li)] && pl.newLeft <= 0 ? `<div class="explain small" style="margin-top:12px">Budget de mots nouveaux atteint pour aujourd'hui (${pl.budget}). Vous pouvez continuer, mais apprendre trop d'un coup augmente la charge de révision des prochains jours.</div>` : '') +
        `<div class="row wrap" style="margin-top:16px"><button class="btn" id="n-known">${App.icon('check', 16)}Je les connais déjà</button><span class="spacer"></span><button class="btn primary" id="n-go">${App.icon('zap', 16)}Commencer</button></div>`);
      bindSay(m.el);
      m.el.querySelector('#n-go').onclick = () => { m.close(); openLesson(body, L, ui, li); };
      m.el.querySelector('#n-known').onclick = () => { markKnown(L, ui, li); m.close(); App.toast('Leçon validée — les mots reviendront en révision dans ~2 semaines'); renderPath(body, L); };
    };
    const target = body.querySelector('.node[data-todo]');
    if (target && !stay) setTimeout(() => target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
  }
  function wordRow(it) {
    if (!it) return '';
    return `<div class="word-row"><div class="row"><button class="icon-btn sm-ic" data-say="${esc(it.id)}" aria-label="Écouter">${App.icon('volume', 14)}</button><b>${esc(it.term)}</b><span class="muted small">${esc(it.roman)}</span><span class="spacer"></span><span style="text-align:right">${esc(it.fr)}</span></div>
      ${it.ex ? `<div class="small muted" style="padding-left:34px">${esc(it.ex)}${it.exFr ? ' — <i>' + esc(it.exFr) + '</i>' : ''}</div>` : ''}</div>`;
  }
  function bindSay(root) { root.querySelectorAll('[data-say]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); const it = index()[b.dataset.say]; if (it) say(it); }); }

  /** « Je connais déjà » : la leçon est validée et ses mots entrent en mémoire comme « Faciles ». */
  function markKnown(L, ui, li) {
    const now = Date.now(); const ret = prefs().retention; const les = L.units[ui].lessons[li];
    const list = [], all = cards(); les.items.forEach((it) => { const id = L.id + ':' + it[0]; if (!all[id]) list.push(FSRS.review(FSRS.newCard(id), 4, now, ret)); });
    saveCards(list);
    S.update('lessons', {}, (all) => { const p = all[L.id] = all[L.id] || {}; const k = lessonKey(L, ui, li); p[k] = { done: Math.max(1, (p[k] && p[k].done) || 0), last: App.dateKey(), known: true }; return all; });
  }

  /** Pratique libre : exercices sur les mots appris les plus fragiles (sans changer leur planning). */
  function practice(body, L) {
    const idx = index();
    const weak = langCards(L.id).map((c) => ({ c, r: FSRS.currentR(c) || 0 })).sort((a, b) => a.r - b.r);
    const pick = App.shuffle(weak.slice(0, 24)).slice(0, 8).map((x) => idx[x.c.id]).filter(Boolean);
    lesson(body, L, pick, { practice: true });
  }

  /* ================= Leçon : découverte + exercices variés ================= */
  function lesson(body, L, items, opts) {
    opts = opts || {};
    const idx = index();
    const pool = Object.values(idx).filter((x) => x.lang === L.id && !x.custom);
    const pools = [pool.filter((x) => !x.letter), pool.filter((x) => x.letter)];
    // Tirage au hasard sans mélanger toute la langue ; aucun choix ne doit pouvoir être une 2e bonne réponse (même sens, même mot, même son à l'écoute)
    const distract = (item, listening) => {
      const src = pools[item.letter ? 1 : 0]; const out = [];
      const clash = (a, b) => a.term === b.term || a.fr === b.fr || (listening && !!a.roman && a.roman === b.roman);
      for (let n = 0; n < 300 && src.length && out.length < 3; n++) {
        const x = src[App.rand(0, src.length - 1)];
        if (!clash(x, item) && !out.some((y) => clash(x, y))) out.push(x);
      }
      return out;
    };
    const romanHint = L.id === 'zh' ? 'en pinyin (tons facultatifs) ou en caractères' : L.id === 'ru' ? 'en cyrillique ou en translittération' : '';

    // File d'exercices : chaque mot est vu sous plusieurs angles (reconnaissance → écoute → contexte → production)
    const queue = [];
    if (!opts.practice) items.forEach((it) => queue.push({ kind: 'intro', it }));
    const ex = [];
    items.forEach((it) => {
      ex.push({ kind: 't2f', it });
      ex.push({ kind: Math.random() < .5 ? 'listen' : 'f2t', it });
      if (it.ex && inSentence(it, 'cloze')) ex.push({ kind: 'cloze', it });
      if (!it.letter) ex.push({ kind: 'type', it });
    });
    // Entrelacement : on mélange, puis on évite que le même mot revienne deux fois de suite
    const mixed = App.shuffle(ex);
    for (let i = 1; i < mixed.length; i++) if (mixed[i].it.id === mixed[i - 1].it.id) { const j = mixed.findIndex((x, k) => k > i && x.it.id !== mixed[i].it.id); if (j > 0) [mixed[i], mixed[j]] = [mixed[j], mixed[i]]; }
    queue.push(...mixed);
    const errors = {};
    const total = queue.length; const exCount = ex.length;
    let doneCount = 0, combo = 0;

    const header = () => `<div class="lesson-top"><button class="icon-btn" id="ls-quit" aria-label="Quitter">${App.icon('x')}</button>
      <div class="progress"><i style="width:${doneCount / total * 100}%;background:${L.color}"></i></div>${combo >= 3 ? `<span class="chip" style="color:var(--warn)">${App.icon('flame', 13)} ${combo}</span>` : ''}</div>`;

    const step = () => {
      keyHandler = null;
      if (!queue.length) return finish();
      const q = queue.shift(); const it = q.it;
      if (q.kind === 'intro') {
        body.innerHTML = header() + `<div class="lesson-box"><div class="ex-prompt" style="text-align:center">Nouveau mot · dites-le à voix haute</div>
          <div class="intro-card"><div class="flash-term">${esc(it.term)}</div>${it.roman ? `<div class="flash-sub">${esc(it.roman)}</div>` : ''}
            <div class="intro-fr">${esc(it.fr)}</div>${exBlock(it)}
            ${notes()[it.id] ? `<div class="small mnemo">${esc(notes()[it.id])}</div>` : ''}</div>
          <div class="row" style="justify-content:center;margin-top:18px"><button class="btn" id="ls-say">${App.icon('volume', 16)}Mot</button>${it.ex ? `<button class="btn" id="ls-say-ex">${App.icon('volume', 16)}Phrase</button>` : ''}<button class="btn primary" id="ls-next">Continuer</button></div></div>`;
        body.querySelector('#ls-say').onclick = () => say(it);
        const se = body.querySelector('#ls-say-ex'); if (se) se.onclick = () => say(it, it.ex);
        if (prefs().autoplay) say(it);
        const next = () => { doneCount++; step(); };
        body.querySelector('#ls-next').onclick = next;
        keyHandler = (e) => { if (e.key === 'Enter') { e.preventDefault(); next(); } };
        bindQuit(); return;
      }
      let prompt, termHtml, options = null, answer = it, isTyping = false;
      if (q.kind === 't2f') {
        prompt = 'Que signifie…'; termHtml = esc(it.term) + (it.roman ? `<div class="flash-sub">${esc(it.roman)}</div>` : '');
        options = App.shuffle([it].concat(distract(it)));
      } else if (q.kind === 'f2t') {
        prompt = 'Comment dit-on…'; termHtml = esc(it.fr);
        options = App.shuffle([it].concat(distract(it)));
      } else if (q.kind === 'listen') {
        prompt = 'Écoutez et choisissez'; termHtml = `<button class="btn lg" id="ls-play">${App.icon('volume', 22)}Réécouter</button>`;
        options = App.shuffle([it].concat(distract(it, true)));
      } else if (q.kind === 'cloze') {
        prompt = 'Complétez la phrase'; termHtml = `<div class="ex-sent big">${inSentence(it, 'cloze')}<div class="small muted ex-fr">${esc(it.exFr)}</div></div>`;
        options = App.shuffle([it].concat(distract(it)));
      } else {
        isTyping = true;
        prompt = 'Écrivez en ' + L.name.toLowerCase() + (romanHint ? ' — ' + romanHint : ''); termHtml = esc(it.fr);
      }
      body.innerHTML = header() + `<div class="lesson-box"><div class="ex-prompt">${prompt}</div><div class="ex-term ${q.kind === 'cloze' ? 'ex-term-sm' : ''}">${termHtml}</div>
        ${isTyping ? typeBox(L) : `<div class="ex-opts">${options.map((o, k) => `<button class="quiz-opt" data-k="${k}" style="margin:0"><span class="kbd">${k + 1}</span>${q.kind === 't2f' ? esc(o.fr) : esc(o.term) + (o.roman && q.kind !== 'listen' ? ' <span class="muted small">' + esc(o.roman) + '</span>' : '')}</button>`).join('')}</div>`}
        <div id="ls-fb"></div></div>`;
      bindQuit();
      if (q.kind === 'listen') { say(it); body.querySelector('#ls-play').onclick = () => say(it); }
      const resolve = (ok, note) => {
        doneCount += ok ? 1 : 0; combo = ok ? combo + 1 : 0;
        if (!ok) { errors[it.id] = (errors[it.id] || 0) + 1; queue.splice(Math.min(queue.length, 3 + App.rand(0, 2)), 0, q); } // l'exercice raté revient quelques écrans plus tard
        body.querySelector('.lesson-top .progress i').style.width = (doneCount / total * 100) + '%';
        const fb = body.querySelector('#ls-fb');
        fb.innerHTML = `<div class="feedback ${ok ? 'ok' : 'ko'}">${ok ? (note || ['Excellent !', 'Bravo !', 'Parfait !', 'Bien joué !'][App.rand(0, 3)]) : 'Bonne réponse :'}
          <div style="color:var(--text);font-weight:500;margin-top:4px"><b>${esc(it.term)}</b> ${it.roman ? '(' + esc(it.roman) + ')' : ''} — ${esc(it.fr)}</div>${q.kind !== 'cloze' ? exBlock(it) : ''}</div>
          <div class="row" style="margin-top:12px"><button class="btn" id="ls-say2">${App.icon('volume', 16)}</button><span class="spacer"></span><button class="btn primary" id="ls-cont">Continuer</button></div>`;
        if (ok && prefs().autoplay && q.kind !== 'listen') say(it);
        fb.querySelector('#ls-say2').onclick = () => say(it);
        const cont = fb.querySelector('#ls-cont'); cont.focus();
        cont.onclick = step;
        setTimeout(() => { keyHandler = (e) => { if (e.key === 'Enter') { e.preventDefault(); step(); } }; }, 50);
      };
      if (isTyping) {
        const inp = body.querySelector('#ls-in'); setTimeout(() => inp.focus(), 30);
        const doCheck = () => {
          if (body.querySelector('.feedback')) return;
          const r = check(it, inp.value); if (r.res === 'empty') return;
          inp.disabled = true;
          resolve(r.res !== 'wrong', r.res === 'accent' ? 'Juste — attention aux accents / tons' : r.res === 'close' ? 'Presque ! Une lettre de différence' : null);
        };
        body.querySelector('#ls-check').onclick = doCheck;
        inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); doCheck(); } };
        body.querySelector('#ls-dunno').onclick = () => { if (!body.querySelector('.feedback')) { inp.disabled = true; resolve(false); } };
        const mic = body.querySelector('#ls-mic'); if (mic) mic.onclick = () => listen(L.id, (alts) => { if (!inp.isConnected) return; const hit = alts.find((a) => check(it, a).res !== 'wrong'); inp.value = hit || alts[0]; doCheck(); });
        bindAccents(body, inp);
      } else {
        const choose = (k) => {
          if (body.querySelector('.feedback')) return;
          const o = options[k]; if (!o) return; const ok = o.id === answer.id;
          body.querySelectorAll('.quiz-opt').forEach((x) => { if (options[+x.dataset.k].id === answer.id) x.classList.add('right'); });
          if (!ok) body.querySelector('.quiz-opt[data-k="' + k + '"]').classList.add('wrong');
          resolve(ok);
        };
        body.querySelectorAll('.quiz-opt').forEach((b) => b.onclick = () => choose(+b.dataset.k));
        keyHandler = (e) => { if (['1', '2', '3', '4'].includes(e.key)) choose(+e.key - 1); };
      }
    };
    const bindQuit = () => { body.querySelector('#ls-quit').onclick = () => { if (confirm('Quitter la leçon ? La progression de cette leçon sera perdue.')) { keyHandler = null; renderLang(elRef); } }; };

    const finish = () => {
      keyHandler = null;
      const now = Date.now(); const ret = prefs().retention; const list = []; let introduced = 0; const all = cards();
      items.forEach((it) => {
        const e = errors[it.id] || 0;
        const grade = e === 0 ? 3 : e === 1 ? 2 : 1;
        const existing = all[it.id];
        let c;
        if (existing && existing.state !== 'new') {
          if (opts.practice) return; // la pratique libre ne fausse pas le planning FSRS
          c = FSRS.review(existing, grade, now, ret);
        } else {
          introduced++;
          c = FSRS.review(FSRS.newCard(it.id), grade, now, ret);
          // La 1re consolidation est la plus fragile : révision dès demain (ou dans 10 min si raté)
          c.state = 'review'; c.due = Math.min(c.due, now + DAY);
          if (grade === 1) c.due = now + 10 * 60000;
        }
        list.push(c);
      });
      saveCards(list);
      if (introduced) bumpIntro(L.id, introduced);
      const errCount = Object.values(errors).reduce((s, x) => s + x, 0);
      const xp = (opts.practice ? 5 : 10) + Math.max(0, 5 - errCount);
      markActive(xp);
      if (opts.key) S.update('lessons', {}, (all) => { const p = all[L.id] = all[L.id] || {}; const k = opts.key; p[k] = { done: ((p[k] && p[k].done) || 0) + 1, last: App.dateKey() }; return all; });
      const pl = plan(L);
      body.innerHTML = `<div class="card lesson-box" style="text-align:center;padding:34px">
        <div class="big-mark">${App.icon('check', 24)}</div><h2>${opts.practice ? 'Pratique terminée' : 'Leçon terminée'}</h2>
        <div class="stats" style="margin:20px 0;justify-content:center"><div class="stat"><b>+${xp}</b><span>XP</span></div><div class="stat"><b>${Math.round(exCount / (exCount + errCount) * 100)} %</b><span>précision</span></div><div class="stat"><b>${items.length}</b><span>mots</span></div></div>
        <p class="muted small">${opts.practice ? 'La pratique libre renforce sans modifier le planning de révision.' : '<b>Première révision demain</b> : c\'est là que la courbe de l\'oubli chute le plus vite. Les cartes de production (écrire le mot) arriveront dès que ces mots seront stables.'}</p>
        <div class="row" style="justify-content:center">${opts.practice ? '<button class="btn" id="ls-more">Encore</button>' : ''}<button class="btn" id="ls-path">Parcours</button>
        ${!opts.practice && pl.next && pl.newLeft > 0 ? '<button class="btn primary" id="ls-nextles">Leçon suivante</button>' : ''}</div></div>`;
      body.querySelector('#ls-path').onclick = () => { tab = 'path'; renderLang(elRef); };
      const nl = body.querySelector('#ls-nextles'); if (nl) nl.onclick = () => openLesson(body, L, pl.next.ui, pl.next.li);
      if (opts.practice) body.querySelector('#ls-more').onclick = () => practice(body, L);
    };
    if (!items.length) { body.innerHTML = '<div class="empty">Rien à pratiquer pour l\'instant.</div>'; return; }
    step();
  }
  const ACCENT_KEYS = { es: ['á', 'é', 'í', 'ó', 'ú', 'ñ', 'ü', '¿', '¡'], ru: [], zh: [] };
  function typeBox(L) {
    const keys = ACCENT_KEYS[L.id] || [];
    return `<input type="text" id="ls-in" lang="${L.tts}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Votre réponse">
      ${keys.length ? `<div class="accent-keys">${keys.map((k) => `<button type="button" class="chip" data-acc="${k}">${k}</button>`).join('')}</div>` : ''}
      <div class="row" style="margin-top:12px"><button class="btn ghost" id="ls-dunno">Je ne sais pas</button>${SR ? `<button class="btn ghost" id="ls-mic" title="Répondre à voix haute">${App.icon('mic', 16)}</button>` : ''}<span class="spacer"></span><button class="btn primary" id="ls-check">Vérifier</button></div>`;
  }
  function bindAccents(root, inp) {
    root.querySelectorAll('[data-acc]').forEach((b) => b.onclick = () => {
      const s = inp.selectionStart ?? inp.value.length; inp.value = inp.value.slice(0, s) + b.dataset.acc + inp.value.slice(inp.selectionEnd ?? s);
      inp.focus(); inp.setSelectionRange(s + 1, s + 1);
    });
  }

  /* ================= Révision (FSRS) : compréhension, production, grammaire ================= */
  function review(body, lang, opts) {
    opts = opts || {};
    const ret = prefs().retention;
    // Entrelacement : on alterne les types de cartes plutôt que de les grouper
    const due = dueCards(lang).slice(0, 250);
    const byKind = { rec: [], prod: [], gram: [] };
    due.forEach((c) => { const i = info(c.id); byKind[i.kind].push(c); });
    const queue = []; while (byKind.rec.length || byKind.prod.length || byKind.gram.length) ['rec', 'prod', 'rec', 'gram'].forEach((k) => { if (byKind[k].length) queue.push(byKind[k].shift()); });
    let doneN = 0; const results = { 1: 0, 2: 0, 3: 0, 4: 0 }; const t0 = Date.now();
    if (!queue.length) {
      const next = Object.values(cards()).filter((c) => { const i = info(c.id); return i && (!lang || i.lang === lang); }).sort((a, b) => a.due - b.due)[0];
      const L = lang && LANGS()[lang]; const pl = L && plan(L);
      body.innerHTML = `<div class="card empty" style="padding:40px"><div class="big-mark">${App.icon('check', 24)}</div><h2>Révisions à jour</h2>
        <p>${next ? 'Prochaine révision : ' + new Date(next.due).toLocaleString('fr-FR', Object.assign({ weekday: 'long', hour: '2-digit', minute: '2-digit' }, next.due - Date.now() > 6 * DAY ? { day: 'numeric', month: 'long' } : {})) : 'Commencez une leçon pour créer vos premières cartes.'}</p>
        <div class="row" style="justify-content:center">${pl && pl.next && pl.newLeft ? '<button class="btn primary" id="rv-new">Apprendre de nouveaux mots</button>' : ''}${lang ? '' : '<a class="btn" href="#/lang">Retour aux langues</a>'}</div></div>`;
      const nb = body.querySelector('#rv-new'); if (nb) nb.onclick = () => openLesson(body, L, pl.next.ui, pl.next.li);
      return;
    }
    const top = (L) => `<div class="lesson-top">${badge(L, 26)}<div class="progress"><i style="width:${Math.min(100, doneN / (doneN + queue.length) * 100)}%;background:${L.color}"></i></div><span class="small muted">${queue.length} restante(s)</span></div>`;
    const gradeBar = (c) => { const pv = FSRS.preview(c, Date.now(), ret); return `<div class="grade-bar hidden" id="rv-grades">
          <button class="g1" data-g="1">Oublié<small>${FSRS.humanInterval(pv[1])}</small></button><button class="g2" data-g="2">Difficile<small>${FSRS.humanInterval(pv[2])}</small></button>
          <button class="g3" data-g="3">Bien<small>${FSRS.humanInterval(pv[3])}</small></button><button class="g4" data-g="4">Facile<small>${FSRS.humanInterval(pv[4])}</small></button></div>`; };
    const leechBox = (c, it) => (c.lapses >= 4 || notes()[it.id]) ? `<div class="mnemo-box">${c.lapses >= 4 ? `<div class="small" style="color:var(--warn);font-weight:600">Mot récalcitrant (oublié ${c.lapses} fois) : créez une image mentale ou un mot-clé.</div>` : ''}
        <textarea id="rv-note" rows="2" placeholder="Moyen mnémotechnique (ex. « rapace » ressemble à « rapaz »…)">${esc(notes()[it.id] || '')}</textarea></div>` : '';
    const saveNote = (it) => { const n = body.querySelector('#rv-note'); if (n) S.update('notes', {}, (x) => { const v = n.value.trim(); if (v) x[it.id] = v; else delete x[it.id]; return x; }); };

    const grade = (c, g, it) => {
      if (it) saveNote(it);
      const upd = FSRS.review(c, g, Date.now(), ret);
      saveCard(upd); logReview(c.id, g, info(c.id).kind); markActive(1); results[g]++; doneN++; queue.shift();
      if (upd.due - Date.now() < 20 * 60000) queue.splice(Math.min(queue.length, 4), 0, upd); // revient quelques cartes plus loin
      show();
    };

    const show = () => {
      keyHandler = null;
      if (!queue.length) return done();
      const c = queue[0]; const inf = info(c.id); const L = LANGS()[inf.lang];
      if (inf.kind === 'rec') return showRec(c, inf.it, L);
      if (inf.kind === 'prod') return showProd(c, inf.it, L);
      return showGram(c, inf.g, L);
    };
    // 1) Compréhension : langue → français, auto-évaluation
    const showRec = (c, it, L) => {
      body.innerHTML = top(L) + `<div class="rv-card" id="fc">
          <div class="rv-front"><div class="small muted rv-kind">Compréhension</div><div class="flash-term">${esc(it.term)}</div>${L.id === 'zh' ? `<div class="flash-sub rv-roman hidden">${esc(it.roman)}</div>` : ''}</div>
          <div class="rv-back hidden"><div class="intro-fr">${esc(it.fr)}</div>${it.roman ? `<div class="flash-sub">${esc(it.roman)}</div>` : ''}${exBlock(it)}${notes()[it.id] ? `<div class="small mnemo">${esc(notes()[it.id])}</div>` : ''}</div></div>
        ${leechBox(c, it) ? '<div id="rv-leech" class="hidden">' + leechBox(c, it) + '</div>' : ''}
        <div class="row" style="justify-content:center;margin-top:12px"><button class="btn sm" id="rv-say">${App.icon('volume', 14)}Écouter</button>${it.ex ? `<button class="btn sm hidden" id="rv-say-ex">${App.icon('volume', 14)}Phrase</button>` : ''}<button class="btn primary" id="rv-show">Afficher la réponse</button></div>
        ${gradeBar(c)}<p class="small muted" style="text-align:center;margin-top:10px">Espace = retourner · 1 2 3 4 = noter</p>`;
      const flip = () => { body.querySelector('.rv-back').classList.remove('hidden'); body.querySelectorAll('.rv-roman,#rv-say-ex,#rv-leech').forEach((x) => x.classList.remove('hidden')); body.querySelector('#rv-grades').classList.remove('hidden'); body.querySelector('#rv-show').classList.add('hidden'); };
      body.querySelector('#fc').onclick = flip; body.querySelector('#rv-show').onclick = flip;
      body.querySelector('#rv-say').onclick = () => say(it);
      const se = body.querySelector('#rv-say-ex'); if (se) se.onclick = () => say(it, it.ex);
      if (prefs().autoplay) say(it);
      body.querySelectorAll('[data-g]').forEach((b) => b.onclick = () => grade(c, +b.dataset.g, it));
      keyHandler = (e) => {
        if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
        if (e.code === 'Space') { e.preventDefault(); flip(); }
        else if (!body.querySelector('#rv-grades').classList.contains('hidden') && ['1', '2', '3', '4'].includes(e.key)) grade(c, +e.key, it);
      };
    };
    // 2) Production : français → langue, réponse tapée, notée automatiquement
    const showProd = (c, it, L) => {
      const ctx = it.ex && inSentence(it, 'cloze');
      const hint = L.id === 'zh' ? 'pinyin (tons facultatifs) ou caractères' : L.id === 'ru' ? 'cyrillique ou translittération' : '';
      body.innerHTML = top(L) + `<div class="lesson-box"><div class="small muted rv-kind">Production · écrivez en ${L.name.toLowerCase()}${hint ? ' — ' + hint : ''}</div>
        <div class="ex-term">${esc(it.fr)}</div>${ctx ? `<div class="ex-sent">${ctx}<div class="small muted ex-fr">${esc(it.exFr)}</div></div>` : ''}
        ${typeBox(L)}<div id="ls-fb"></div></div>`;
      const inp = body.querySelector('#ls-in'); setTimeout(() => inp.focus(), 30); bindAccents(body, inp);
      const answer = (res) => {
        inp.disabled = true;
        const g = res === 'exact' ? 3 : res === 'accent' ? 3 : res === 'close' ? 2 : 1;
        const ok = g > 1;
        const fb = body.querySelector('#ls-fb');
        fb.innerHTML = `<div class="feedback ${ok ? 'ok' : 'ko'}">${res === 'exact' ? 'Exact !' : res === 'accent' ? 'Juste — attention aux accents / tons' : res === 'close' ? 'Presque (une lettre) : compté « Difficile »' : 'La réponse était :'}
          <div style="color:var(--text);font-weight:500;margin-top:4px"><b>${esc(it.term)}</b> ${it.roman ? '(' + esc(it.roman) + ')' : ''} — ${esc(it.fr)}</div>${exBlock(it)}</div>${leechBox(c, it)}
          <div class="row wrap" style="margin-top:12px"><button class="btn" id="ls-say2">${App.icon('volume', 16)}</button>${!ok && inp.value.trim() ? '<button class="btn ghost sm" id="rv-override">J\'avais bon (faute de frappe)</button>' : ''}
          ${ok ? '<button class="btn ghost sm" id="rv-easy">C\'était facile</button>' : ''}<span class="spacer"></span><button class="btn primary" id="ls-cont">Continuer</button></div>`;
        say(it);
        fb.querySelector('#ls-say2').onclick = () => say(it);
        const go = (gg) => grade(c, gg, it);
        fb.querySelector('#ls-cont').onclick = () => go(g);
        const ov = fb.querySelector('#rv-override'); if (ov) ov.onclick = () => go(3);
        const ez = fb.querySelector('#rv-easy'); if (ez) ez.onclick = () => go(4);
        fb.querySelector('#ls-cont').focus();
        setTimeout(() => { keyHandler = (e) => { if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); go(g); } }; }, 50);
      };
      const doCheck = () => { if (body.querySelector('.feedback')) return; const r = check(it, inp.value); if (r.res !== 'empty') answer(r.res); };
      body.querySelector('#ls-check').onclick = doCheck;
      inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); doCheck(); } };
      body.querySelector('#ls-dunno').onclick = () => { if (!body.querySelector('.feedback')) answer('wrong'); };
      const mic = body.querySelector('#ls-mic'); if (mic) mic.onclick = () => listen(L.id, (alts) => { if (!inp.isConnected) return; const hit = alts.find((a) => check(it, a).res !== 'wrong'); inp.value = hit || alts[0]; doCheck(); });
    };
    // 3) Grammaire : phrase à trous
    const showGram = (c, g, L) => {
      const gi = { term: g.a, roman: '', lang: L.id };
      body.innerHTML = top(L) + `<div class="lesson-box"><div class="small muted rv-kind">Grammaire · ${esc(g.topic.title)}</div>
        <div class="ex-term ex-term-sm">${gapHtml(g.q)}</div>${g.hint ? `<div class="small muted">${esc(g.hint)}</div>` : ''}
        ${typeBox(L)}<div id="ls-fb"></div></div>`;
      const inp = body.querySelector('#ls-in'); setTimeout(() => inp.focus(), 30); bindAccents(body, inp);
      const answer = (res) => {
        inp.disabled = true; const gr = res === 'exact' || res === 'accent' ? 3 : res === 'close' ? 2 : 1;
        const fb = body.querySelector('#ls-fb');
        fb.innerHTML = `<div class="feedback ${gr > 1 ? 'ok' : 'ko'}">${gr > 1 ? (res === 'exact' ? 'Exact !' : 'Juste — attention à l\'orthographe') : 'Réponse attendue :'}
          <div style="color:var(--text);font-weight:500;margin-top:4px">${esc(g.q.replace(/_{2,}/, g.a.split('|')[0]))}</div>
          <details style="margin-top:8px"><summary class="small">Revoir la règle</summary><div class="small explain" style="margin-top:6px">${g.topic.explain}</div></details></div>
          <div class="row" style="margin-top:12px"><button class="btn" id="ls-say2">${App.icon('volume', 16)}</button>${gr === 1 && inp.value.trim() ? '<button class="btn ghost sm" id="rv-override">J\'avais bon</button>' : ''}<span class="spacer"></span><button class="btn primary" id="ls-cont">Continuer</button></div>`;
        const full = g.q.replace(/_{2,}/, g.a.split('|')[0]);
        fb.querySelector('#ls-say2').onclick = () => App.speak(full, L.tts, prefs().rate);
        fb.querySelector('#ls-cont').onclick = () => grade(c, gr);
        const ov = fb.querySelector('#rv-override'); if (ov) ov.onclick = () => grade(c, 3);
        fb.querySelector('#ls-cont').focus();
        setTimeout(() => { keyHandler = (e) => { if (e.key === 'Enter') { e.preventDefault(); grade(c, gr); } }; }, 50);
      };
      const doCheck = () => { if (body.querySelector('.feedback')) return; const r = check(Object.assign(gi, { term: g.a.replace(/\|/g, '/') }), inp.value); if (r.res !== 'empty') answer(r.res); };
      body.querySelector('#ls-check').onclick = doCheck;
      inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); doCheck(); } };
      body.querySelector('#ls-dunno').onclick = () => { if (!body.querySelector('.feedback')) answer('wrong'); };
      const mic = body.querySelector('#ls-mic'); if (mic) mic.remove();
    };
    const done = () => {
      keyHandler = null;
      const mins = Math.max(1, Math.round((Date.now() - t0) / 60000));
      const L = lang && LANGS()[lang]; const pl = L && plan(L);
      body.innerHTML = `<div class="card lesson-box" style="text-align:center;padding:34px"><div class="big-mark">${App.icon('sparkles', 24)}</div><h2>Révisions terminées</h2>
        <div class="stats" style="margin:18px 0;justify-content:center"><div class="stat"><b>${doneN}</b><span>révisions</span></div><div class="stat"><b>${Math.round((doneN - results[1]) / Math.max(1, doneN) * 100)} %</b><span>retenus</span></div><div class="stat"><b>${mins} min</b><span>durée</span></div></div>
        <div class="row" style="justify-content:center">${opts.then && pl && pl.next && pl.newLeft ? '<button class="btn primary" id="rv-then">Continuer : mots nouveaux</button>' : ''}<a class="btn ${opts.then && pl && pl.next && pl.newLeft ? '' : 'primary'}" href="#/lang${lang ? '/' + lang : ''}">Terminer</a></div></div>`;
      // « Terminer » vers l'adresse déjà affichée : aucun changement de page, on redessine nous-mêmes
      const end = body.querySelector('a.btn');
      end.onclick = () => { if (lang && location.hash === end.getAttribute('href')) { tab = 'path'; renderLang(elRef); } };
      const th = body.querySelector('#rv-then'); if (th) th.onclick = () => openLesson(body, L, pl.next.ui, pl.next.li);
    };
    show();
  }
  const gapHtml = (q) => esc(q).replace(/_{2,}/, '<span class="cloze-gap">_____</span>');
  let keyHandler = null;
  const onKey = (e) => { if (keyHandler && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && document.querySelector('.lesson-top, .lesson-box, .rd-view')) keyHandler(e); };

  /* ================= Lecture guidée (input compréhensible) ================= */
  function renderReadings(body, L) {
    const R = L.readings || []; const done = S.get('readDone', {});
    const myRank = rank(L, levelOf(L));
    if (!R.length) { body.innerHTML = '<div class="empty">Pas encore de textes pour cette langue.</div>'; return; }
    body.innerHTML = `<p class="muted" style="max-width:720px;margin-top:0">Lire beaucoup de textes <b>presque entièrement compréhensibles</b> est l'un des moteurs les plus puissants de l'acquisition (hypothèse de l'input compréhensible de Krashen ; « extensive reading »). Touchez un mot pour sa traduction, ajoutez-le à vos cartes, écoutez phrase par phrase et répétez (« shadowing »).</p>
      <div class="rd-list">${R.map((r, i) => `<button class="rd-item ${r.level && rank(L, r.level) > myRank + 1 ? 'faded' : ''}" data-r="${i}"><span class="chip">${esc(r.level || '')}</span><span style="flex:1;text-align:left"><b>${esc(r.title)}</b><span class="small muted" style="display:block">${esc(r.text.slice(0, 90))}…</span></span>${done[L.id + ':' + r.id] ? App.icon('check', 18) : ''}</button>`).join('')}</div>`;
    body.querySelectorAll('[data-r]').forEach((b) => b.onclick = () => readView(body, L, R[+b.dataset.r]));
  }
  function readView(body, L, r) {
    const idx = index();
    // Glossaire : celui du texte d'abord, puis ceux des autres textes de la langue
    const gloss = Object.assign({}, L.gloss || {}, ...(L.readings || []).map((x) => x.gloss || {}), r.gloss || {});
    const single = Object.values(idx).filter((x) => x.lang === L.id && !/\s/.test(x.term.replace(/\s*\/.*$/, '')));
    const lookup = (w) => {
      const k = w.toLowerCase();
      if (gloss[w] || gloss[k]) return { fr: gloss[w] || gloss[k], known: idx[L.id + ':' + w] || idx[L.id + ':' + k] };
      const it = idx[L.id + ':' + w] || idx[L.id + ':' + k]; if (it) return { fr: it.fr + (it.roman ? ' · ' + it.roman : ''), known: it };
      // Forme fléchie (дачу → дача, personas → persona) : radical commun le plus long
      if (L.id !== 'zh' && k.length >= 4) {
        let best = null, bl = 0;
        single.forEach((x) => {
          const t = x.term.replace(/\s*\/.*$/, '').toLowerCase(); let i = 0;
          while (i < t.length && i < k.length && t[i] === k[i]) i++;
          if (i >= Math.max(3, Math.min(t.length, k.length) - 2) && i > bl) { bl = i; best = x; }
        });
        if (best) return { fr: '≈ ' + best.term + ' : ' + best.fr, known: null, guess: true };
      }
      return null;
    };
    const sentences = r.text.split(/(?<=[.!?。！？])\s*/).filter((s) => s.trim());
    // chinois : segmentation gourmande sur le glossaire + vocabulaire du cours
    const dict = L.id === 'zh' ? new Set(Object.keys(gloss).concat(Object.values(idx).filter((x) => x.lang === 'zh').map((x) => x.term))) : null;
    const tokenHtml = (s) => {
      if (dict) {
        let out = '', i = 0;
        while (i < s.length) {
          let hit = '';
          for (let len = 4; len >= 1; len--) { const w = s.slice(i, i + len); if (dict.has(w)) { hit = w; break; } }
          if (hit) { out += `<span class="w" data-w="${esc(hit)}">${esc(hit)}</span>`; i += hit.length; } else { out += esc(s[i]); i++; }
        }
        return out;
      }
      return s.split(/(\s+|[.,;:!?¿¡«»"—()])/).map((t) => /^[\p{L}'’-]+$/u.test(t) ? `<span class="w" data-w="${esc(t)}">${esc(t)}</span>` : esc(t)).join('');
    };
    body.innerHTML = `<div class="rd-view"><div class="row"><button class="btn ghost sm" id="rd-back">${App.icon('left', 14)}Textes</button><span class="spacer"></span>
        <button class="btn sm" id="rd-all">${App.icon('volume', 14)}Tout écouter</button><button class="btn sm" id="rd-slow">Lent</button><button class="btn sm" id="rd-tr">Traduction</button></div>
      <h2 style="margin:14px 0 4px">${esc(r.title)}</h2><div class="small muted">${esc(r.level || '')} · touchez un mot · ${App.icon('volume', 12)} = écouter la phrase</div>
      <div class="rd-text" lang="${L.tts}">${sentences.map((s, i) => `<p class="rd-s"><button class="icon-btn sm-ic" data-s="${i}" aria-label="Écouter la phrase">${App.icon('volume', 13)}</button>${tokenHtml(s)}</p>`).join('')}</div>
      ${r.roman ? `<details class="rd-tr-box"><summary>Pinyin</summary><p class="small">${esc(r.roman)}</p></details>` : ''}
      <div class="rd-tr-box hidden" id="rd-trbox"><div class="card-title">Traduction</div><p>${esc(r.fr || '')}</p></div>
      <div id="rd-pop" class="rd-pop hidden"></div>
      ${(r.questions || []).length ? `<div class="card" style="margin-top:18px"><div class="card-title">Compréhension</div><div id="rd-q"></div></div>` : ''}
      <div class="row" style="margin-top:18px"><span class="spacer"></span><button class="btn primary" id="rd-done">J'ai lu ce texte</button></div></div>`;
    const pop = body.querySelector('#rd-pop');
    body.querySelector('#rd-back').onclick = () => renderReadings(body, L);
    body.querySelector('#rd-all').onclick = () => App.speak(r.text, L.tts, prefs().rate);
    body.querySelector('#rd-slow').onclick = () => App.speak(r.text, L.tts, 0.7);
    body.querySelector('#rd-tr').onclick = () => body.querySelector('#rd-trbox').classList.toggle('hidden');
    body.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => App.speak(sentences[+b.dataset.s], L.tts, prefs().rate));
    body.querySelector('.rd-text').onclick = (e) => {
      const w = e.target.closest('.w'); if (!w) { pop.classList.add('hidden'); return; }
      body.querySelectorAll('.w.sel').forEach((x) => x.classList.remove('sel')); w.classList.add('sel');
      const word = w.dataset.w; const g = lookup(word);
      const inCards = g && g.known && cards()[g.known.id];
      pop.innerHTML = `<div class="row"><b style="font-size:18px">${esc(word)}</b><button class="icon-btn sm-ic" id="pp-say">${App.icon('volume', 14)}</button><span class="spacer"></span><button class="icon-btn sm-ic" id="pp-x">${App.icon('x', 14)}</button></div>
        <div style="margin:6px 0 10px">${g ? esc(g.fr) : '<span class="muted">Pas dans le glossaire</span>'}</div>
        ${inCards ? '<span class="small muted">Déjà dans vos cartes</span>' : `<div class="row wrap"><input type="text" id="pp-fr" value="${esc(g && !g.guess ? g.fr.split(' · ')[0] : '')}" placeholder="Traduction" style="flex:1;min-width:120px">${L.id === 'zh' ? `<input type="text" id="pp-rom" value="${esc(g && g.known ? g.known.roman : '')}" placeholder="pinyin" style="width:110px">` : ''}<button class="btn sm primary" id="pp-add">Ajouter à mes cartes</button></div>`}`;
      const rect = w.getBoundingClientRect(), host = body.querySelector('.rd-view').getBoundingClientRect();
      pop.style.top = (rect.bottom - host.top + 6) + 'px'; pop.style.left = Math.max(0, Math.min(host.width - 300, rect.left - host.left - 20)) + 'px';
      pop.classList.remove('hidden');
      pop.querySelector('#pp-say').onclick = () => App.speak(word, L.tts, prefs().rate);
      pop.querySelector('#pp-x').onclick = () => pop.classList.add('hidden');
      const add = pop.querySelector('#pp-add');
      if (add) add.onclick = () => {
        const fr = pop.querySelector('#pp-fr').value.trim(); if (!fr) return App.toast('Indiquez une traduction');
        const rom = pop.querySelector('#pp-rom') ? pop.querySelector('#pp-rom').value.trim() : '';
        const sent = sentences.find((s) => s.includes(word)) || '';
        addCustom(L, [L.id === 'zh' ? word : word.toLowerCase(), fr, rom, sent.trim(), '']);
        pop.classList.add('hidden'); App.toast('« ' + word + ' » ajouté à vos révisions');
      };
    };
    const qBox = body.querySelector('#rd-q');
    if (qBox) {
      qBox.innerHTML = r.questions.map((q, qi) => `<div class="cl-qitem" data-qi="${qi}" style="margin-bottom:14px"><p style="font-weight:600;margin:0 0 4px">${esc(q.q)}</p>${App.shuffle(q.o.map((o, oi) => oi)).map((oi) => `<button class="quiz-opt" data-oi="${oi}">${esc(q.o[oi])}</button>`).join('')}</div>`).join('');
      qBox.querySelectorAll('.cl-qitem').forEach((item) => item.querySelectorAll('[data-oi]').forEach((b) => b.onclick = () => {
        if (item.dataset.ans) return; item.dataset.ans = 1; const q = r.questions[+item.dataset.qi];
        item.querySelectorAll('[data-oi]').forEach((x) => { if (+x.dataset.oi === q.a) x.classList.add('right'); });
        if (+b.dataset.oi !== q.a) b.classList.add('wrong');
      }));
    }
    body.querySelector('#rd-done').onclick = () => {
      S.update('readDone', {}, (x) => { x[L.id + ':' + r.id] = App.dateKey(); return x; });
      markActive(8); App.toast('+8 XP — lecture enregistrée'); renderReadings(body, L);
    };
    keyHandler = null;
  }
  function addCustom(L, w) {
    S.update('custom', {}, (x) => { x[L.id] = (x[L.id] || []).filter((y) => y[0] !== w[0]).concat([w]); return x; });
    reindex();
    const id = L.id + ':' + w[0];
    if (!cards()[id]) { const c = FSRS.review(FSRS.newCard(id), 2, Date.now(), prefs().retention); c.state = 'review'; c.due = Math.min(c.due, Date.now() + DAY); saveCard(c); bumpIntro(L.id, 1); }
  }

  /* ================= Grammaire ================= */
  function renderGrammar(body, L) {
    const G = L.grammar || []; const cs = cards();
    if (!G.length) { body.innerHTML = '<div class="empty">Pas encore de grammaire pour cette langue.</div>'; return; }
    const myRank = rank(L, levelOf(L));
    body.innerHTML = `<p class="muted" style="max-width:720px;margin-top:0">Une règle courte, puis de la pratique active. Quand vous « ajoutez aux révisions », chaque exercice devient une carte espacée : la règle revient jusqu'à devenir automatique.</p>
      <div class="gr-list">${G.map((g, i) => {
        const ids = g.drills.map((_, k) => L.id + ':g:' + g.id + ':' + k); const n = ids.filter((id) => cs[id]).length;
        return `<button class="rd-item ${g.level && rank(L, g.level) > myRank + 1 ? 'faded' : ''}" data-g="${i}"><span class="chip">${esc(g.level || '')}</span><span style="flex:1;text-align:left"><b>${esc(g.title)}</b><span class="small muted" style="display:block">${g.drills.length} exercices${n ? ' · ' + n + ' en révision' : ''}</span></span>${App.icon('right', 16)}</button>`;
      }).join('')}</div>`;
    body.querySelectorAll('[data-g]').forEach((b) => b.onclick = () => grammarView(body, L, G[+b.dataset.g]));
  }
  function grammarView(body, L, g) {
    const ids = g.drills.map((_, k) => L.id + ':g:' + g.id + ':' + k);
    const all = cards(); const inRev = ids.filter((id) => all[id]).length;
    body.innerHTML = `<div class="rd-view"><button class="btn ghost sm" id="gr-back">${App.icon('left', 14)}Grammaire</button>
      <h2 style="margin:14px 0 6px">${esc(g.title)}</h2><div class="explain">${g.explain}</div>
      <div class="row wrap" style="margin-top:16px"><button class="btn primary" id="gr-go">${App.icon('zap', 16)}S'entraîner (${g.drills.length})</button>
      <button class="btn" id="gr-add" ${inRev === ids.length ? 'disabled' : ''}>${App.icon('repeat', 16)}${inRev === ids.length ? 'Dans vos révisions' : 'Ajouter aux révisions'}</button></div>
      <h3 style="margin-top:22px">Exemples</h3>${g.drills.slice(0, 4).map((d) => `<div class="word-row"><span>${esc(d[0].replace(/_{2,}/, d[1].split('|')[0]))}</span>${d[2] ? ` <span class="small muted">— ${esc(d[2])}</span>` : ''}</div>`).join('')}</div>`;
    body.querySelector('#gr-back').onclick = () => renderGrammar(body, L);
    body.querySelector('#gr-add').onclick = () => {
      const now = Date.now(), have = cards(); const list = ids.filter((id) => !have[id]).map((id, k) => Object.assign(FSRS.newCard(id), { due: now + k * 60000 }));
      saveCards(list); App.toast(list.length + ' exercice(s) ajoutés à vos révisions'); grammarView(body, L, g);
    };
    body.querySelector('#gr-go').onclick = () => drill(body, L, g, App.shuffle(g.drills.map((d, i) => i)));
  }
  function drill(body, L, g, order) {
    let i = 0, ok = 0; const misses = [];
    const step = () => {
      keyHandler = null;
      if (i >= order.length) {
        markActive(5 + ok);
        body.innerHTML = `<div class="card lesson-box" style="text-align:center;padding:30px"><div class="big-mark">${App.icon('check', 24)}</div><h2>${ok}/${order.length}</h2>
          <p class="muted">${misses.length ? 'Les exercices ratés reviennent en priorité si vous ajoutez ce point à vos révisions.' : 'Sans faute !'}</p>
          <div class="row" style="justify-content:center"><button class="btn" id="d-again">Recommencer</button><button class="btn primary" id="d-back">Retour</button></div></div>`;
        body.querySelector('#d-again').onclick = () => drill(body, L, g, App.shuffle(order));
        body.querySelector('#d-back').onclick = () => grammarView(body, L, g);
        return;
      }
      const d = g.drills[order[i]];
      body.innerHTML = `<div class="lesson-top"><button class="icon-btn" id="d-quit">${App.icon('x')}</button><div class="progress"><i style="width:${i / order.length * 100}%;background:${L.color}"></i></div></div>
        <div class="lesson-box"><div class="small muted rv-kind">${esc(g.title)}</div><div class="ex-term ex-term-sm">${gapHtml(d[0])}</div>${d[2] ? `<div class="small muted">${esc(d[2])}</div>` : ''}${typeBox(L)}<div id="ls-fb"></div></div>`;
      body.querySelector('#d-quit').onclick = () => grammarView(body, L, g);
      const mic = body.querySelector('#ls-mic'); if (mic) mic.remove();
      const inp = body.querySelector('#ls-in'); setTimeout(() => inp.focus(), 30); bindAccents(body, inp);
      const answer = (res) => {
        inp.disabled = true; const good = res === 'exact' || res === 'accent'; if (good) ok++; else misses.push(order[i]);
        const id = L.id + ':g:' + g.id + ':' + order[i]; const c = cards()[id];
        if (c && c.state !== 'new') { saveCard(FSRS.review(c, good ? 3 : 1, Date.now(), prefs().retention)); logReview(id, good ? 3 : 1, 'gram'); }
        const full = d[0].replace(/_{2,}/, d[1].split('|')[0]);
        body.querySelector('#ls-fb').innerHTML = `<div class="feedback ${good ? 'ok' : 'ko'}">${good ? 'Exact !' : 'Réponse attendue :'}<div style="color:var(--text);font-weight:500;margin-top:4px">${esc(full)}</div></div>
          <div class="row" style="margin-top:12px"><button class="btn" id="ls-say2">${App.icon('volume', 16)}</button><span class="spacer"></span><button class="btn primary" id="ls-cont">Continuer</button></div>`;
        body.querySelector('#ls-say2').onclick = () => App.speak(full, L.tts, prefs().rate);
        const next = () => { i++; step(); };
        body.querySelector('#ls-cont').onclick = next; body.querySelector('#ls-cont').focus();
        setTimeout(() => { keyHandler = (e) => { if (e.key === 'Enter') { e.preventDefault(); next(); } }; }, 50);
      };
      const doCheck = () => { if (body.querySelector('.feedback')) return; const r = check({ term: d[1].replace(/\|/g, '/'), roman: '', lang: L.id }, inp.value); if (r.res !== 'empty') answer(r.res); };
      body.querySelector('#ls-check').onclick = doCheck;
      inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); doCheck(); } };
      body.querySelector('#ls-dunno').onclick = () => { if (!body.querySelector('.feedback')) answer('wrong'); };
    };
    step();
  }

  /* ================= Mes mots : liste, recherche, mots personnels, récalcitrants ================= */
  function renderWords(body, L) {
    const idx = index(); const cs = cards();
    const items = Object.values(idx).filter((x) => x.lang === L.id);
    const learned = items.filter((x) => cs[x.id]);
    const leeches = new Set(learned.filter((x) => (cs[x.id].lapses || 0) + ((cs[x.id + '#p'] || {}).lapses || 0) >= 4));
    let filter = 'all';
    const PAGE = 200; let shown = PAGE;
    const hay = new Map(); // texte de recherche de chaque mot, calculé une seule fois
    const haystack = (x) => { let h = hay.get(x.id); if (h === undefined) hay.set(x.id, h = App.normalize(x.term + ' ' + x.fr + ' ' + x.roman)); return h; };
    body.innerHTML = `<div class="card"><div class="row wrap" style="margin-bottom:10px"><b>${learned.length}</b>&nbsp;mots appris sur ${items.length}<span class="spacer"></span>
        <div class="seg" id="lw-f"><button data-f="all" class="on">Tous</button><button data-f="learned">Appris</button><button data-f="leech">Récalcitrants (${leeches.size})</button><button data-f="custom">Ajoutés</button></div>
        <input type="search" id="lc-q" placeholder="Rechercher…" style="max-width:220px"></div>
      <details style="margin-bottom:12px"><summary class="small" style="font-weight:600">Ajouter un mot à moi</summary>
        <div class="row wrap" style="margin-top:8px"><input type="text" id="cw-t" placeholder="Mot (${L.name.toLowerCase()})" lang="${L.tts}" style="flex:1;min-width:140px"><input type="text" id="cw-f" placeholder="Traduction" style="flex:1;min-width:140px">${L.id !== 'es' ? `<input type="text" id="cw-r" placeholder="${L.id === 'zh' ? 'pinyin' : 'translittération'}" style="width:140px">` : ''}
        <input type="text" id="cw-e" placeholder="Phrase d'exemple (facultatif)" lang="${L.tts}" style="flex:2;min-width:200px"><button class="btn primary" id="cw-add">Ajouter</button></div></details>
      <table class="list"><thead><tr><th>Mot</th><th>Sens</th><th>Rappel</th><th>Prochaine</th><th></th></tr></thead><tbody id="lc-rows"></tbody></table></div>`;
    const draw = () => {
      const q = App.normalize(body.querySelector('#lc-q').value || '');
      const list = items.filter((x) => (filter === 'all' || (filter === 'learned' && cs[x.id]) || (filter === 'leech' && leeches.has(x)) || (filter === 'custom' && x.custom)) && (!q || haystack(x).includes(q)));
      const memo = notes();
      body.querySelector('#lc-rows').innerHTML = list.slice(0, shown).map((x) => {
        const c = cs[x.id]; const r = FSRS.currentR(c); const p = cs[x.id + '#p'];
        return `<tr><td><b>${esc(x.term)}</b> <span class="muted small">${esc(x.roman)}</span> <button class="icon-btn sm-ic" data-say="${esc(x.id)}" aria-label="Écouter">${App.icon('volume', 14)}</button>${memo[x.id] ? `<div class="small mnemo">${esc(memo[x.id])}</div>` : ''}</td><td>${esc(x.fr)}</td>
          <td>${r == null ? '<span class="faint small">non appris</span>' : `<div class="progress" style="width:70px" title="Compréhension ${Math.round(r * 100)} %"><i style="width:${Math.round(r * 100)}%;background:${r > .85 ? 'var(--ok)' : r > .6 ? 'var(--warn)' : 'var(--bad)'}"></i></div>${p ? `<div class="small faint">production ${FSRS.currentR(p) != null ? Math.round(FSRS.currentR(p) * 100) + ' %' : 'nouvelle'}</div>` : ''}`}</td>
          <td class="small muted">${c ? (c.due <= Date.now() ? '<b style="color:var(--accent)">maintenant</b>' : FSRS.humanInterval(c.due - Date.now())) : '—'}</td>
          <td><button class="icon-btn sm-ic" data-note="${esc(x.id)}" title="Moyen mnémotechnique">${App.icon('pen', 14)}</button>${x.custom ? `<button class="icon-btn sm-ic" data-del="${esc(x.term)}" title="Supprimer">${App.icon('trash', 14)}</button>` : ''}</td></tr>`;
      }).join('') + (list.length > shown ? `<tr><td colspan="5"><button class="btn sm" id="lw-more">Afficher plus (${list.length - shown} autres)</button></td></tr>` : '');
      bindSay(body);
      const more = body.querySelector('#lw-more'); if (more) more.onclick = () => { shown += PAGE; draw(); };
      body.querySelectorAll('[data-note]').forEach((b) => b.onclick = () => {
        const id = b.dataset.note; const it = idx[id];
        const m = App.modal('Moyen mnémotechnique', `<p class="small muted" style="margin-top:0"><b>${esc(it.term)}</b> — ${esc(it.fr)}. La <b>méthode des mots-clés</b> (Atkinson, 1975) relie le son du mot à une image mentale frappante : c'est l'une des techniques les plus efficaces pour les mots qui ne « rentrent » pas.</p>
          <textarea id="nt" rows="3" placeholder="Ex. madrugar → « ma drue garde » se lève tôt…">${esc(notes()[id] || '')}</textarea><div class="row" style="margin-top:10px"><span class="spacer"></span><button class="btn primary" id="nt-ok">Enregistrer</button></div>`);
        m.el.querySelector('#nt-ok').onclick = () => { const v = m.el.querySelector('#nt').value.trim(); S.update('notes', {}, (x) => { if (v) x[id] = v; else delete x[id]; return x; }); m.close(); draw(); };
      });
      body.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => {
        if (!confirm('Supprimer ce mot et ses cartes ?')) return;
        const t = b.dataset.del; S.update('custom', {}, (x) => { x[L.id] = (x[L.id] || []).filter((w) => w[0] !== t); return x; });
        S.update('cards', {}, (all) => { delete all[L.id + ':' + t]; delete all[L.id + ':' + t + '#p']; return all; });
        reindex(); renderWords(body, L);
      });
    };
    body.querySelector('#lw-f').onclick = (e) => { const b = e.target.closest('[data-f]'); if (!b) return; filter = b.dataset.f; shown = PAGE; body.querySelectorAll('#lw-f button').forEach((x) => x.classList.toggle('on', x === b)); draw(); };
    body.querySelector('#lc-q').oninput = () => { shown = PAGE; draw(); };
    body.querySelector('#cw-add').onclick = () => {
      const t = body.querySelector('#cw-t').value.trim(), f = body.querySelector('#cw-f').value.trim();
      if (!t || !f) return App.toast('Mot et traduction requis');
      const r = body.querySelector('#cw-r') ? body.querySelector('#cw-r').value.trim() : '';
      addCustom(L, [t, f, r, body.querySelector('#cw-e').value.trim(), '']); App.toast('Ajouté à vos révisions'); renderWords(body, L);
    };
    draw();
  }

  /* ================= Mémoire : courbe de l'oubli, statistiques réelles, réglages ================= */
  function renderMemory(body, L) {
    const lc = allLangCards(L.id).filter((c) => c.state !== 'new');
    const p = prefs(); const now = Date.now();
    const sim = simulate(p.retention);
    const days = 60;
    const decay = Array.from({ length: days + 1 }, (_, d) => lc.length ? lc.reduce((s, c) => s + FSRS.retrievability(Math.max(0, (now - c.last) / DAY + d), c.S), 0) / lc.length : 0);
    const forecast = Array.from({ length: 14 }, (_, d) => lc.filter((c) => { const t = (c.due - now) / DAY; return d === 0 ? t < 1 : t >= d && t < d + 1; }).length);
    const buckets = [0, 0, 0, 0, 0];
    lc.forEach((c) => { const r = FSRS.currentR(c) || 0; buckets[r >= .95 ? 4 : r >= .9 ? 3 : r >= .8 ? 2 : r >= .6 ? 1 : 0]++; });
    // Rétention réelle (30 derniers jours) : part des révisions réussies, par type de carte
    const log = S.get('revlog', []).filter((x) => x[0] > now - 30 * DAY && info(x[1]) && info(x[1]).lang === L.id);
    const rate = (k) => { const l = log.filter((x) => !k || x[3] === k); return l.length ? Math.round(l.filter((x) => x[2] > 1).length / l.length * 100) + ' %' : '—'; };
    const byDay = {}; log.forEach((x) => { const k = App.dateKey(new Date(x[0])); byDay[k] = (byDay[k] || 0) + 1; });
    const perDay = Array.from({ length: 14 }, (_, d) => { const k = new Date(now); k.setDate(k.getDate() - (13 - d)); return byDay[App.dateKey(k)] || 0; });
    const kinds = { rec: 0, prod: 0, gram: 0 }; lc.forEach((c) => { kinds[info(c.id).kind]++; });
    body.innerHTML = `
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))">
        <div class="card"><div class="card-title">Vos cartes</div><div class="stats">
          <div class="stat"><b>${kinds.rec}</b><span>compréhension</span></div><div class="stat"><b>${kinds.prod}</b><span>production</span></div><div class="stat"><b>${kinds.gram}</b><span>grammaire</span></div>
          <div class="stat"><b>${dueCards(L.id).length}</b><span>à réviser</span></div></div>
          <div style="margin-top:16px">${bars(buckets, ['< 60 %', '60–80', '80–90', '90–95', '≥ 95 %'], ['var(--bad)', '#c07a3a', 'var(--warn)', '#8aa04a', 'var(--ok)'])}</div>
          <div class="small muted">Probabilité de rappel actuelle (modèle FSRS)</div></div>
        <div class="card"><div class="card-title">Rétention réelle · 30 jours</div><div class="stats">
          <div class="stat"><b>${rate()}</b><span>toutes cartes</span></div><div class="stat"><b>${rate('rec')}</b><span>compréhension</span></div><div class="stat"><b>${rate('prod')}</b><span>production</span></div></div>
          <p class="small muted">À comparer à votre rétention cible (${Math.round(p.retention * 100)} %). Nettement en dessous : réduisez les mots nouveaux par jour. Nettement au-dessus : vous pouvez en ajouter.</p>
          <div style="margin-top:8px">${bars(perDay, perDay.map((_, i) => i === 13 ? 'auj.' : ''), perDay.map(() => L.color))}</div><div class="small muted">Révisions par jour (14 jours)</div></div>
        <div class="card"><div class="card-title">Révisions prévues (14 jours)</div>${bars(forecast, forecast.map((_, i) => i === 0 ? 'auj.' : '+' + i), forecast.map(() => L.color))}</div>
        <div class="card"><div class="card-title">Si vous arrêtez de réviser…</div>
          <div class="curve-wrap">${lc.length ? curve(decay, days) : '<div class="small muted">Terminez une leçon pour voir votre propre courbe.</div>'}</div>
          <div class="small muted">Rappel moyen prévu de vos cartes sur ${days} jours sans aucune révision.</div></div>
      </div>
      <div class="card stack" style="margin-top:16px"><div class="card-title">Réglages d'apprentissage</div>
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:18px">
          <label class="field"><span>Rétention cible : <b id="rt-v">${Math.round(p.retention * 100)} %</b></span><input type="range" id="rt" min="0.8" max="0.97" step="0.01" value="${p.retention}" style="width:100%">
            <span class="small muted" style="font-weight:400">90 % : le meilleur rapport effort / mémoire pour la plupart des gens.</span></label>
          <label class="field"><span>Mots nouveaux par jour et par langue : <b id="np-v">${p.newPerDay}</b></span><input type="range" id="np" min="3" max="40" step="1" value="${p.newPerDay}" style="width:100%">
            <span class="small muted" style="font-weight:400">Chaque mot nouveau coûte ~5 à 10 révisions le premier mois. 10–15 par jour ≈ 15–25 min de révisions quotidiennes.</span></label>
          <label class="field"><span>Vitesse de la voix : <b id="sp-v">${p.rate}</b></span><input type="range" id="sp" min="0.6" max="1.1" step="0.05" value="${p.rate}" style="width:100%"></label>
        </div>
        <label class="row"><input type="checkbox" id="pr" ${p.production ? 'checked' : ''}> Cartes de production (écrire le mot à partir du français) — fortement recommandé</label>
        <label class="row"><input type="checkbox" id="ap" ${p.autoplay ? 'checked' : ''}> Lecture audio automatique</label></div>
      <div class="card stack" style="margin-top:16px"><h2>Comment fonctionne votre mémoire</h2>
        <p class="muted" style="margin:6px 0 0">Un souvenir s'efface vite après l'apprentissage, puis de plus en plus lentement (courbe de l'oubli, Ebbinghaus 1885). Chaque révision faite <i>juste avant</i> l'oubli rend le souvenir plus <b>stable</b>. La version FSRS-4.5 utilisée ici modélise chaque carte par sa <b>stabilité</b> et sa <b>difficulté</b> avec R(t) = (1 + 19/81 · t/S)<sup>−0,5</sup>, et planifie la révision quand R atteint votre rétention cible.</p>
        <div class="curve-wrap">${sawtooth(sim, p.retention)}</div>
        <div class="small muted">Simulation : un mot révisé à chaque fois que la probabilité de rappel atteint ${Math.round(p.retention * 100)} % — révisions aux jours ${sim.reviews.map((x) => Math.round(x)).join(', ')}.</div></div>`;
    const bind = (id, key, fmt, num) => { const r = body.querySelector('#' + id); r.oninput = () => body.querySelector('#' + id + '-v').textContent = fmt(r.value); r.onchange = () => { const o = {}; o[key] = num ? +r.value : r.value; S.set('prefs', Object.assign(prefs(), o)); }; };
    bind('rt', 'retention', (v) => Math.round(v * 100) + ' %', true);
    bind('np', 'newPerDay', (v) => v, true);
    bind('sp', 'rate', (v) => v, true);
    body.querySelector('#ap').onchange = (e) => S.set('prefs', Object.assign(prefs(), { autoplay: e.target.checked }));
    body.querySelector('#pr').onchange = (e) => S.set('prefs', Object.assign(prefs(), { production: e.target.checked }));
  }
  function simulate(ret) {
    let c = FSRS.review(FSRS.newCard('sim'), 3, 0, ret);
    c.due = DAY;
    const reviews = []; let t = c.due;
    while (t / DAY < 90 && reviews.length < 8) { reviews.push(t / DAY); c = FSRS.review(c, 3, t, ret); t = c.due; }
    const pts = []; let card = FSRS.review(FSRS.newCard('sim'), 3, 0, ret); let last = 0; let ri = 0;
    for (let d = 0; d <= 90; d += 0.25) {
      if (ri < reviews.length && d >= reviews[ri]) { pts.push([reviews[ri], FSRS.retrievability(reviews[ri] - last, card.S)]); card = FSRS.review(card, 3, reviews[ri] * DAY, ret); last = reviews[ri]; pts.push([reviews[ri], 1]); ri++; }
      pts.push([d, FSRS.retrievability(d - last, card.S)]);
    }
    const noReview = []; const c0 = FSRS.review(FSRS.newCard('x'), 3, 0, ret);
    for (let d = 0; d <= 90; d += 0.5) noReview.push([d, FSRS.retrievability(d, c0.S)]);
    return { pts, reviews, noReview };
  }
  function sawtooth(sim, ret) {
    const W = 700, H = 230, P = 34, maxD = 90;
    const x = (d) => P + d / maxD * (W - P - 10), y = (r) => 10 + (1 - r) * (H - P - 10);
    const path = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join(' ');
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Courbe de l'oubli avec et sans révisions">
      ${[1, .75, .5, .25, 0].map((r) => `<line x1="${P}" x2="${W - 10}" y1="${y(r)}" y2="${y(r)}" stroke="var(--line)"/><text x="${P - 6}" y="${y(r) + 4}" text-anchor="end" font-size="11" fill="var(--faint)">${r * 100}%</text>`).join('')}
      <line x1="${P}" x2="${W - 10}" y1="${y(ret)}" y2="${y(ret)}" stroke="var(--accent)" stroke-dasharray="4 4" opacity=".7"/>
      <text x="${W - 12}" y="${y(ret) - 5}" text-anchor="end" font-size="11" fill="var(--accent)">rétention cible</text>
      ${[0, 15, 30, 45, 60, 75, 90].map((d) => `<text x="${x(d)}" y="${H - 12}" text-anchor="middle" font-size="11" fill="var(--faint)">J${d}</text>`).join('')}
      <path d="${path(sim.noReview)}" fill="none" stroke="var(--bad)" stroke-width="2" stroke-dasharray="5 4" opacity=".8"/>
      <path d="${path(sim.pts)}" fill="none" stroke="var(--ok)" stroke-width="2.5" stroke-linejoin="round"/>
      ${sim.reviews.map((d) => `<circle cx="${x(d)}" cy="${y(1)}" r="4" fill="var(--ok)"/>`).join('')}
      <g font-size="12" font-weight="600"><rect x="${W - 250}" y="${H - 72}" width="12" height="3" fill="var(--bad)"/><text x="${W - 232}" y="${H - 67}" fill="var(--muted)">sans révision</text>
      <rect x="${W - 250}" y="${H - 54}" width="12" height="3" fill="var(--ok)"/><text x="${W - 232}" y="${H - 49}" fill="var(--muted)">avec répétition espacée</text></g></svg>`;
  }
  function curve(vals, days) {
    const W = 600, H = 170, P = 30;
    const x = (d) => P + d / days * (W - P - 8), y = (r) => 8 + (1 - r) * (H - P - 8);
    return `<svg viewBox="0 0 ${W} ${H}">${[1, .5, 0].map((r) => `<line x1="${P}" x2="${W - 8}" y1="${y(r)}" y2="${y(r)}" stroke="var(--line)"/><text x="${P - 5}" y="${y(r) + 4}" text-anchor="end" font-size="11" fill="var(--faint)">${r * 100}%</text>`).join('')}
      <path d="M${vals.map((v, i) => x(i) + ' ' + y(v)).join(' L')}" fill="none" stroke="var(--accent)" stroke-width="2.5"/>
      ${[0, 15, 30, 45, 60].map((d) => `<text x="${x(d)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--faint)">+${d} j</text>`).join('')}
      <text x="${x(days)}" y="${y(vals[days]) - 6}" text-anchor="end" font-size="12" font-weight="700" fill="var(--text)">${Math.round(vals[days] * 100)} %</text></svg>`;
  }
  function bars(vals, labels, colors) {
    const max = Math.max(1, ...vals);
    return `<div style="display:flex;align-items:flex-end;gap:4px;height:120px">${vals.map((v, i) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end">
      <span class="small" style="font-weight:700">${v || ''}</span><div style="width:100%;height:${v / max * 80}%;min-height:${v ? 3 : 0}px;background:${colors[i]};border-radius:4px 4px 1px 1px"></div>
      <span class="faint" style="font-size:10.5px;white-space:nowrap">${labels[i]}</span></div>`).join('')}</div>`;
  }

  /* ================= Méthode : ce que dit la science ================= */
  const METHOD = [
    ['Répétition espacée', 'Revoir une information à intervalles croissants est bien plus efficace que de la répéter d\'affilée (effet d\'espacement, Cepeda et al. 2006, méta-analyse de 317 expériences). FSRS calcule pour chaque carte le meilleur moment.', 'Faites vos révisions chaque jour, même 10 minutes : c\'est la régularité qui compte.'],
    ['Rappel actif (effet de test)', 'Se tester renforce davantage la mémoire que relire (Roediger & Karpicke 2006). Produire le mot (le taper) est plus exigeant — donc plus efficace — que le reconnaître parmi des choix.', 'Les cartes de production arrivent automatiquement quand un mot est stable. Répondez toujours avant de regarder.'],
    ['Difficultés désirables', 'Un apprentissage un peu difficile (rappel, génération, entrelacement) ralentit la séance mais améliore la rétention à long terme (Bjork 1994).', 'Une erreur suivie de la correction est utile : ne vous découragez pas, le mot raté revient plus tôt.'],
    ['Entrelacement', 'Mélanger les types de problèmes aide à retrouver la bonne méthode (Rohrer & Taylor 2007, en mathématiques) ; l\'étendre aux langues reste une extrapolation.', '« Réviser tout » mélange vos langues ; les leçons alternent les angles (sens, écoute, contexte, écriture).'],
    ['Contexte et input compréhensible', 'On acquiert une langue en comprenant beaucoup de messages un peu au-dessus de son niveau (Krashen). Les mots appris en phrases se réemploient mieux.', 'Lisez un texte par jour dans l\'onglet « Lire » ; ajoutez-y les mots inconnus d\'un toucher.'],
    ['Double codage et production orale', 'Associer le son, l\'écrit et le sens multiplie les chemins d\'accès (Paivio). Répéter à voix haute (production effect, MacLeod 2010) et imiter l\'audio (shadowing) améliorent mémoire et prononciation.', 'Écoutez chaque phrase et répétez-la ; utilisez le micro pour répondre à voix haute.'],
    ['Mnémotechnique pour les mots récalcitrants', 'La méthode des mots-clés (Atkinson & Raugh 1975) relie le son du mot étranger à une image : très efficace pour le vocabulaire difficile.', 'Après 4 oublis, l\'app vous propose d\'écrire votre image mentale ; elle s\'affiche ensuite au dos de la carte.'],
    ['Sommeil et charge', 'Le sommeil consolide ce qui a été appris (Walker & Stickgold). Trop de mots nouveaux d\'un coup crée une avalanche de révisions et de la fatigue.', 'Révisez plutôt le soir ou le matin, et laissez l\'app limiter les mots nouveaux quand le retard s\'accumule.'],
  ];
  function renderMethod(body) {
    body.innerHTML = `<p class="muted" style="max-width:720px;margin-top:0">Ce module applique les résultats les plus solides de la psychologie cognitive. Voici ce qu'ils disent, et ce que vous pouvez en faire.</p>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))">${METHOD.map(([t, w, h]) => `<div class="card"><h3 style="margin-bottom:6px">${t}</h3><p style="margin:0 0 8px">${w}</p><p class="small" style="margin:0;color:var(--accent)">${h}</p></div>`).join('')}</div>`;
  }

  App.onData(() => { if (INDEX) reindex(); }, 'lang');

  App.registerModule({
    id: 'lang',
    title: 'Langues',
    short: 'Langues',
    icon: 'globe',
    color: '#3d7a5a',
    order: 30,
    widgetSize: 'md',
    render,
    init() { document.addEventListener('keydown', onKey); },
    destroy() { keyHandler = null; },
    widget(el) {
      index();
      const L = Object.values(LANGS());
      const total = dueCards().length;
      el.innerHTML = `<div class="row" style="margin-bottom:12px"><span class="chip">${App.icon('flame', 14)} ${streak()} jours</span><span class="chip">${S.get('xp', 0)} XP</span><span class="spacer"></span>${total ? `<a class="btn primary sm" href="#/lang/review">Réviser (${total})</a>` : '<span class="small muted">Révisions à jour</span>'}</div>
        ${L.map((l) => { const pl = plan(l); const n = langCards(l.id).length; const tot = l.units.reduce((s, u) => s + u.lessons.length, 0); const done = Object.keys(progress(l.id)).length;
          return `<a href="#/lang/${l.id}" class="row" style="text-decoration:none;padding:7px 0">${badge(l, 32)}<div style="flex:1"><div class="row"><b>${l.name}</b><span class="spacer"></span><span class="small muted">${n} mots${pl.due ? ' · <b style="color:' + l.color + '">' + pl.due + ' à revoir</b>' : ''}${pl.newLeft && pl.next ? ' · ' + pl.newLeft + ' nouveaux' : ''}</span></div>
          <div class="progress" style="height:6px;margin-top:4px"><i style="width:${done / tot * 100}%;background:${l.color}"></i></div></div></a>`; }).join('')}`;
    },
    widgetData() {
      index();
      return { dues: Object.values(cards()).filter((c) => !c.suspended && info(c.id)).map((c) => c.due), due: dueCards(null, { noIntro: true }).length, streak: streak(), perLang: Object.values(LANGS()).map((l) => ({ name: l.name, flag: l.flag, due: dueCards(l.id, { noIntro: true }).length })) };
    },
  });
})();
