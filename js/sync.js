/* =====================================================================
   SYNCHRONISATION automatique entre appareils (Surface ⇄ iPhone)
   ---------------------------------------------------------------------
   Les données sont rangées dans un dépôt GitHub PRIVÉ de l'utilisateur
   (fichier data.json + dossier files/ pour les photos), via l'API GitHub
   et un jeton d'accès limité à ce seul dépôt. Gratuit, sans serveur.

   Fusion « à trois voies » : on garde la dernière version synchronisée
   (base). Pour chaque donnée, si un seul appareil l'a modifiée depuis,
   c'est sa version qui gagne ; si les deux l'ont modifiée, les objets
   sont fusionnés champ par champ, les listes élément par élément
   (par id quand il existe), et pour un vrai conflit la modification la
   plus récente l'emporte. Les suppressions sont propagées.

   Les modules n'ont rien à faire : tout ce qui passe par App.store()
   est synchronisé. Un module qui garde des fichiers ailleurs (photos)
   peut fournir syncBlobs: { ids(), get(id), put(id, texte), has(id) }.
   L'historique complet reste dans le dépôt (chaque synchro = un commit).
   ===================================================================== */
(function () {
  'use strict';
  const CFG = 'ecosync:cfg', MT = 'ecosync:mtime', API = 'https://api.github.com';
  const PREFIX = 'eco:';
  // Données propres à chaque appareil : jamais synchronisées
  const EXCLUDE = new Set(['eco:core:lastBackup', 'eco:core:backupSnooze']);
  const NONE = Symbol('absent');

  /* ---------- Configuration (jeton, dépôt, état) : hors du préfixe eco: ---------- */
  const readJSON = (k, fb) => { try { return JSON.parse(localStorage.getItem(k)) || fb; } catch (e) { return fb; } };
  const cfg = () => readJSON(CFG, {});
  const setCfg = (patch) => { const c = Object.assign(cfg(), patch); localStorage.setItem(CFG, JSON.stringify(c)); return c; };
  const connected = () => { const c = cfg(); return !!(c.token && c.repo); };

  /* ---------- Date de modification de chaque clé (pour départager les conflits) ---------- */
  const mtimes = () => readJSON(MT, {}); // relu à chaque fois : juste même avec plusieurs onglets
  const saveMt = (m) => { localStorage.setItem(MT, JSON.stringify(m)); };
  function touch(key) {
    if (!key.startsWith(PREFIX) || EXCLUDE.has(key)) return;
    const m = mtimes(); m[key] = Date.now(); saveMt(m);
    dirty = true; schedule();
  }

  /* ---------- Petite base IndexedDB pour la « base » de fusion ---------- */
  const idb = (() => {
    let p = null;
    const open = () => p || (p = new Promise((res, rej) => {
      const r = indexedDB.open('eco-sync', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => { const db = r.result; db.onversionchange = () => { db.close(); p = null; }; res(db); };
      r.onerror = () => rej(r.error);
    }));
    const run = (mode, fn) => open().then((db) => new Promise((res, rej) => {
      const t = db.transaction('kv', mode); const q = fn(t.objectStore('kv'));
      t.oncomplete = () => res(q ? q.result : undefined); t.onerror = () => rej(t.error);
    }));
    return { get: (k) => run('readonly', (s) => s.get(k)), set: (k, v) => run('readwrite', (s) => s.put(v, k)), del: (k) => run('readwrite', (s) => s.delete(k)) };
  })();

  /* ---------- Fusion à trois voies ---------- */
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  function eq(a, b) {
    if (a === b) return true;
    if (a === NONE || b === NONE || a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a)) { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (!eq(a[i], b[i])) return false; return true; }
    const ka = Object.keys(a); if (ka.length !== Object.keys(b).length) return false;
    for (const k of ka) if (!Object.prototype.hasOwnProperty.call(b, k) || !eq(a[k], b[k])) return false;
    return true;
  }
  const get = (o, k) => (isObj(o) && Object.prototype.hasOwnProperty.call(o, k)) ? o[k] : NONE;
  /** localWins : qui gagne en cas de vrai conflit (même valeur modifiée des deux côtés). */
  function merge3(base, local, remote, localWins) {
    if (eq(local, remote)) return local;
    if (eq(base, local)) return remote;
    if (eq(base, remote)) return local;
    if (isObj(local) && isObj(remote)) return mergeObj(isObj(base) ? base : {}, local, remote, localWins);
    if (Array.isArray(local) && Array.isArray(remote)) return mergeArr(Array.isArray(base) ? base : [], local, remote, localWins);
    return localWins ? local : remote;
  }
  function mergeObj(base, local, remote, lw) {
    const out = {}; const keys = new Set([...Object.keys(remote), ...Object.keys(local)]);
    for (const k of keys) { const v = merge3(get(base, k), get(local, k), get(remote, k), lw); if (v !== NONE) out[k] = v; }
    return out;
  }
  // Clé d'un élément de liste : son id s'il en a un, sinon sa valeur (+ n° d'occurrence)
  function keyed(arr) {
    const seen = {}; const m = new Map();
    arr.forEach((it) => {
      let k = isObj(it) && (typeof it.id === 'string' || typeof it.id === 'number') ? 'i:' + it.id : 'v:' + JSON.stringify(it);
      seen[k] = (seen[k] || 0) + 1; m.set(k + '#' + seen[k], it);
    });
    return m;
  }
  function mergeArr(base, local, remote, lw) {
    const B = keyed(base), L = keyed(local), R = keyed(remote); const out = [];
    const pick = (k) => merge3(B.has(k) ? B.get(k) : NONE, L.has(k) ? L.get(k) : NONE, R.has(k) ? R.get(k) : NONE, lw);
    for (const k of R.keys()) { const v = pick(k); if (v !== NONE) out.push(v); }
    for (const k of L.keys()) { if (R.has(k)) continue; const v = pick(k); if (v !== NONE) out.push(v); }
    return out;
  }

  /* ---------- Accès à GitHub ---------- */
  const enc = (p) => p.split('/').map(encodeURIComponent).join('/');
  function b64(s) {
    const bytes = new TextEncoder().encode(s); let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  const unb64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
  async function gh(path, opts) {
    opts = opts || {}; const c = opts.cfg || cfg();
    const headers = { Authorization: 'Bearer ' + c.token, Accept: opts.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
    if (opts.body) headers['Content-Type'] = 'application/json';
    let r;
    try { r = await fetch(API + '/repos/' + c.repo + path, { method: opts.method || 'GET', headers, body: opts.body ? JSON.stringify(opts.body) : undefined, cache: 'no-store' }); }
    catch (e) { const err = new Error('Pas de connexion internet'); err.offline = true; throw err; }
    return r;
  }
  function httpErr(r) {
    const msg = { 401: 'Jeton refusé (expiré ou révoqué) : créez-en un nouveau', 403: 'Ce jeton n\'a pas le droit d\'écrire (permission « Contents : Read and write »)', 404: 'Dépôt introuvable, ou jeton sans accès à ce dépôt' }[r.status];
    const e = new Error(msg || ('Erreur GitHub ' + r.status)); e.status = r.status; return e;
  }
  async function getFile(path) {
    const r = await gh('/contents/' + enc(path));
    if (r.status === 404) return null;
    if (!r.ok) throw httpErr(r);
    const j = await r.json();
    if (j.encoding === 'base64' && j.content) return { sha: j.sha, text: unb64(j.content) };
    const r2 = await gh('/contents/' + enc(path), { raw: true }); // fichiers de plus de 1 Mo
    if (!r2.ok) throw httpErr(r2);
    return { sha: j.sha, text: await r2.text() };
  }
  const putFile = (path, text, sha, message) => gh('/contents/' + enc(path), { method: 'PUT', body: Object.assign({ message, content: b64(text) }, sha ? { sha } : {}) });

  /* ---------- Données locales ---------- */
  function snapshot() {
    const d = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k.startsWith(PREFIX) || EXCLUDE.has(k)) continue;
      const raw = localStorage.getItem(k);
      try { d[k] = JSON.parse(raw); } catch (e) { d[k] = raw; }
    }
    return d;
  }
  const device = () => /iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad/.test(navigator.userAgent) ? 'iPad' : /Windows/.test(navigator.userAgent) ? 'Surface' : /Mac/.test(navigator.userAgent) ? 'Mac' : 'appareil';

  /* ---------- Synchronisation ---------- */
  let running = null, again = false, dirty = false, timer = null;
  const listeners = [];
  const notify = () => listeners.forEach((f) => { try { f(status()); } catch (e) { /* ignoré */ } });
  function status() { const c = cfg(); return { connected: connected(), repo: c.repo, last: c.last || 0, error: c.lastError || null, running: !!running, device: device() }; }

  function sync(opts) {
    opts = opts || {};
    if (!connected()) return Promise.resolve({ skipped: true });
    if (running) { again = true; return running; }
    running = (async () => {
      notify();
      try {
        const res = await syncOnce(opts);
        setCfg({ last: Date.now(), lastError: null });
        if (res.changedLocal || res.downloaded) afterRemoteChange(res);
        return res;
      } catch (e) {
        setCfg({ lastError: e.message });
        if (opts.manual || !e.offline) console.warn('Synchro :', e.message);
        if (opts.manual) App.toast('Synchro impossible : ' + e.message, 4000);
        throw e;
      } finally {
        running = null; notify();
        if (again) { again = false; setTimeout(() => sync().catch(() => {}), 300); }
      }
    })();
    return running;
  }

  async function syncOnce(opts) {
    let changedLocal = 0, pushed = false;
    for (let attempt = 0; attempt < 4; attempt++) {
      dirty = false;
      const file = await getFile('data.json');
      const remote = file ? JSON.parse(file.text) : null;
      if (remote && remote.app !== 'ecosysteme-sync') throw new Error('Le fichier data.json du dépôt n\'est pas reconnu');
      const base = (await idb.get('base')) || null;
      const local = snapshot(), lm = Object.assign({}, mtimes());
      const rdata = remote ? remote.data || {} : {}, rm = remote ? remote.mtime || {} : {};
      const bdata = base && base.repo === cfg().repo ? base.data : {};

      const merged = {}, mt = {};
      const keys = new Set([...Object.keys(rdata), ...Object.keys(local), ...Object.keys(bdata)]);
      for (const k of keys) {
        if (EXCLUDE.has(k)) continue;
        const v = merge3(get(bdata, k), get(local, k), get(rdata, k), (lm[k] || 0) >= (rm[k] || 0));
        if (v !== NONE) { merged[k] = v; mt[k] = Math.max(lm[k] || 0, rm[k] || 0); }
      }

      // Garde-fou : une synchro ne doit jamais vider massivement un appareil
      const lost = (side) => Object.keys(side).filter((k) => !(k in merged)).length;
      const lostL = lost(local), lostR = lost(rdata);
      if (!opts.force && (lostL > Math.max(5, Object.keys(local).length * 0.3) || lostR > Math.max(5, Object.keys(rdata).length * 0.3))) {
        const e = new Error('Synchro bloquée par sécurité : elle aurait supprimé ' + Math.max(lostL, lostR) + ' éléments. Ouvrez Réglages → Synchronisation.');
        e.blocked = true; throw e;
      }

      // Appliquer sur cet appareil
      for (const k of Object.keys(merged)) if (!eq(local[k] === undefined ? NONE : local[k], merged[k])) { localStorage.setItem(k, JSON.stringify(merged[k])); changedLocal++; }
      for (const k of Object.keys(local)) if (!(k in merged)) { localStorage.removeItem(k); changedLocal++; }
      const m2 = mtimes(); Object.keys(mt).forEach((k) => { m2[k] = Math.max(m2[k] || 0, mt[k]); }); Object.keys(m2).forEach((k) => { if (!(k in merged) && !localStorage.getItem(k)) delete m2[k]; }); saveMt(m2);

      // Envoyer si le dépôt n'est pas à jour
      if (!remote || !eq(rdata, merged)) {
        const body = { app: 'ecosysteme-sync', v: 1, at: new Date().toISOString(), device: device(), data: merged, mtime: mt };
        const r = await putFile('data.json', JSON.stringify(body), file && file.sha, 'Synchro depuis ' + device());
        if (r.status === 409 || r.status === 422) { await new Promise((ok) => setTimeout(ok, 600 + attempt * 800)); continue; } // l'autre appareil vient d'écrire : on recommence
        if (!r.ok) throw httpErr(r);
        pushed = true;
      }
      await idb.set('base', { repo: cfg().repo, data: merged });
      const blobs = await syncBlobs(opts.full);
      return { changedLocal, pushed, downloaded: blobs.downloaded, uploaded: blobs.uploaded };
    }
    throw new Error('L\'autre appareil écrit en même temps : réessayez dans un instant');
  }

  /* Fichiers (photos des flashcards) : un fichier par photo, envoyés / reçus une seule fois */
  async function syncBlobs(full) {
    const owners = new Map();
    for (const m of App.modules) if (m.syncBlobs) { try { (await m.syncBlobs.ids()).forEach((id) => owners.set(String(id), m.syncBlobs)); } catch (e) { console.warn(e); } }
    const sig = [...owners.keys()].sort().join(',');
    if (!owners.size || (!full && sig === cfg().blobSig)) return { uploaded: 0, downloaded: 0 };
    const r = await gh('/contents/files');
    if (!r.ok && r.status !== 404) throw httpErr(r);
    const remoteNames = new Set(r.ok ? (await r.json()).map((f) => f.name) : []);
    let uploaded = 0, downloaded = 0, failed = 0;
    for (const [id, h] of owners) {
      const name = id.replace(/[^\w.-]/g, '_') + '.txt';
      try {
        if (!remoteNames.has(name)) {
          const v = await h.get(id);
          if (v) { const p = await putFile('files/' + name, v, null, 'Photo ' + id); if (p.ok || p.status === 422) uploaded++; else failed++; }
        } else if (!(await h.has(id))) {
          const g = await gh('/contents/files/' + enc(name), { raw: true });
          if (g.ok) { await h.put(id, await g.text()); downloaded++; } else failed++;
        }
      } catch (e) { if (e.offline) throw e; failed++; }
    }
    if (!failed) setCfg({ blobSig: sig });
    return { uploaded, downloaded };
  }

  function afterRemoteChange(res) {
    App.applyTheme();
    App.renderNav();
    const a = document.activeElement;
    const typing = a && /INPUT|TEXTAREA|SELECT/.test(a.tagName);
    if (!typing && !document.querySelector('.modal-wrap')) App.route();
    App.toast('Mis à jour depuis votre autre appareil');
  }

  /* ---------- Déclencheurs ---------- */
  function schedule() {
    if (!connected()) return;
    clearTimeout(timer);
    timer = setTimeout(() => sync().catch(() => {}), 4000);
  }
  function startAuto() {
    document.addEventListener('visibilitychange', () => {
      if (!connected()) return;
      if (document.visibilityState === 'visible') sync().catch(() => {});
      else if (dirty) { clearTimeout(timer); sync().catch(() => {}); } // on envoie avant que l'app passe en arrière-plan
    });
    window.addEventListener('online', () => sync().catch(() => {}));
    setInterval(() => { if (document.visibilityState === 'visible') sync().catch(() => {}); }, 90000);
    setTimeout(() => sync({ full: true }).catch(() => {}), 800);
  }

  /* ---------- Connexion / déconnexion ---------- */
  async function connect(token, repo) {
    token = String(token || '').trim(); repo = String(repo || '').trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/+$/, '');
    if (!token) throw new Error('Collez le jeton');
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Dépôt attendu sous la forme « nom/depot »');
    const c = { token, repo };
    const r = await gh('', { cfg: c });
    if (!r.ok) throw httpErr(r);
    const j = await r.json();
    if (!j.private) throw new Error('Ce dépôt est public : vos données seraient visibles par tous. Utilisez un dépôt privé.');
    const t = await gh('/contents/data.json', { cfg: c });
    if (!t.ok && t.status !== 404) throw httpErr(t);
    if (cfg().repo !== repo) await idb.del('base'); // nouveau dépôt : première synchro = réunion des données
    setCfg({ token, repo, lastError: null, blobSig: null });
    return sync({ full: true, manual: true });
  }
  async function disconnect() {
    const c = cfg(); delete c.token; delete c.last; delete c.lastError; delete c.blobSig;
    localStorage.setItem(CFG, JSON.stringify(c));
    await idb.del('base').catch(() => {});
    notify();
  }
  /** Efface tout ce qui concerne la synchro sur cet appareil (utilisé par « Tout effacer »). */
  async function forget() {
    localStorage.removeItem(CFG); localStorage.removeItem(MT);
    await new Promise((res) => { try { const q = indexedDB.deleteDatabase('eco-sync'); q.onsuccess = q.onerror = q.onblocked = res; } catch (e) { res(); } });
  }

  window.EcoSync = {
    touch, sync, connect, disconnect, forget, status, connected, startAuto,
    onChange(f) { listeners.push(f); return () => listeners.splice(listeners.indexOf(f), 1); },
    _merge3: merge3, _NONE: NONE, _idb: idb,
  };
})();
