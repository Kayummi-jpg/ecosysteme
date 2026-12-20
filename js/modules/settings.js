/* Module : Réglages
   Thème, couleur, modules affichés, sauvegarde, synchronisation des widgets iPhone. */
App.registerModule({
  id: 'settings',
  title: 'Réglages',
  short: 'Réglages',
  icon: 'settings',
  color: '#8a857b',
  order: 99,
  render(el) {
    const S = App.settings;
    const theme = S.get('theme', 'dark');
    const accent = S.get('accent', App.ACCENTS[0]);
    const navHidden = S.get('hiddenModules', []);
    const dashHidden = S.get('dashHidden', []);
    const order = S.get('dashOrder', []);
    const mods = App.modules.filter((m) => m.id !== 'dashboard' && m.id !== 'settings');
    const dashMods = App.modules.filter((m) => typeof m.widget === 'function').sort((a, b) => {
      const ia = order.indexOf(a.id), ib = order.indexOf(b.id);
      return (ia < 0 ? 999 + a.order : ia) - (ib < 0 ? 999 + b.order : ib);
    });

    el.innerHTML = `
      <div class="page-head"><div><h1>Réglages</h1><div class="sub">Personnalisez votre écosystème</div></div></div>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr))">
        <section class="card stack">
          <h2>Apparence</h2>
          <label class="field"><span>Votre prénom (accueil)</span><input type="text" id="s-name" value="${App.esc(S.get('name', ''))}" placeholder="Facultatif"></label>
          <div><div class="small muted" style="margin-bottom:6px">Thème</div>
            <div class="seg" id="s-theme">${[['dark', 'Sombre'], ['light', 'Clair'], ['auto', 'Auto']].map(([v, l]) => `<button data-v="${v}" class="${v === theme ? 'on' : ''}">${l}</button>`).join('')}</div></div>
          <div><div class="small muted" style="margin-bottom:6px">Couleur d'accent</div>
            <div class="swatches" id="s-accent">${App.ACCENTS.map((c) => `<button class="swatch ${c === accent ? 'on' : ''}" data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}
            <input type="color" id="s-accent-custom" value="${accent}" title="Couleur personnalisée" style="width:28px;height:28px;border:0;padding:0;background:none"></div></div>
        </section>

        <section class="card">
          <h2>Cartes du dashboard</h2>
          <p class="small muted">Cochez pour afficher, flèches pour réordonner.</p>
          <div id="s-dash">${dashMods.map((m, i) => `
            <div class="row" style="padding:6px 0;border-bottom:1px solid var(--line)">
              <input type="checkbox" data-dash="${m.id}" ${dashHidden.includes(m.id) ? '' : 'checked'}>
              <span style="color:${m.color}">${App.icon(m.icon, 18)}</span><span>${App.esc(m.title)}</span><span class="spacer"></span>
              <button class="icon-btn" data-up="${i}" aria-label="Monter" ${i === 0 ? 'disabled' : ''}>▲</button>
              <button class="icon-btn" data-down="${i}" aria-label="Descendre" ${i === dashMods.length - 1 ? 'disabled' : ''}>▼</button>
            </div>`).join('')}</div>
          <h2 style="margin-top:20px">Modules dans le menu</h2>
          <div>${mods.map((m) => `<label class="row" style="padding:6px 0"><input type="checkbox" data-nav="${m.id}" ${navHidden.includes(m.id) ? '' : 'checked'}><span style="color:${m.color}">${App.icon(m.icon, 18)}</span>${App.esc(m.title)}</label>`).join('')}</div>
        </section>

        <section class="card stack">
          <h2>Widgets iPhone</h2>
          <p class="small muted">Les widgets (app gratuite <b>Scriptable</b>) affichent le mot du jour automatiquement.
          Pour qu'ils affichent aussi <b>vos évènements</b> et vos <b>révisions</b>, appuyez ci-dessous puis lancez le script
          « Eco Sync » dans Scriptable (ou via un raccourci automatique).</p>
          <div class="row wrap"><button class="btn primary" id="s-sync">${App.icon('sparkles', 16)}Copier les données pour les widgets</button>
          <a class="btn" href="widgets/" target="_blank" rel="noopener">${App.icon('download', 16)}Installer les widgets</a></div>
        </section>

        <section class="card stack">
          <h2>Sauvegarde & transfert</h2>
          <p class="small muted">Vos données restent sur l'appareil (aucun serveur, aucun frais). Pour passer de la Surface à l'iPhone :
          exportez ici, envoyez-vous le fichier (iCloud Drive, OneDrive, AirDrop, e-mail), puis importez-le sur l'autre appareil.
          Le fichier contient tout, y compris les photos des flashcards. L'import <b>remplace</b> les données de l'appareil qui le reçoit.</p>
          <div class="bk-status" id="s-storage"><span class="muted small">Vérification du stockage…</span></div>
          <div class="row wrap">
            <button class="btn primary" id="s-export">${App.icon('download', 16)}Sauvegarder (.json)</button>
            <label class="btn">${App.icon('upload', 16)}Restaurer<input type="file" id="s-import" accept="application/json,.json" hidden></label>
          </div>
          <label class="field"><span>Me rappeler de sauvegarder</span><select id="s-every">${[[0, 'Jamais'], [3, 'Tous les 3 jours'], [7, 'Chaque semaine'], [14, 'Toutes les 2 semaines'], [30, 'Chaque mois']].map(([v, l]) => `<option value="${v}" ${v === S.get('backupEvery', 7) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <div class="row wrap">
            <button class="btn sm" id="s-copy">Copier dans le presse-papiers (sans photos)</button>
            <button class="btn sm" id="s-paste">Coller depuis le presse-papiers</button>
          </div>
          <button class="btn danger ghost sm" id="s-reset">Tout effacer…</button>
        </section>
      </div>`;

    el.querySelector('#s-name').addEventListener('change', (e) => S.set('name', e.target.value.trim()));
    el.querySelector('#s-theme').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      S.set('theme', b.dataset.v); App.applyTheme(); this.render(el);
    });
    el.querySelector('#s-accent').addEventListener('click', (e) => {
      const b = e.target.closest('.swatch'); if (!b) return;
      S.set('accent', b.dataset.c); App.applyTheme(); this.render(el);
    });
    el.querySelector('#s-accent-custom').addEventListener('change', (e) => { S.set('accent', e.target.value); App.applyTheme(); this.render(el); });

    el.querySelectorAll('[data-dash]').forEach((cb) => cb.addEventListener('change', () => {
      S.update('dashHidden', [], (h) => cb.checked ? h.filter((x) => x !== cb.dataset.dash) : h.concat(cb.dataset.dash));
    }));
    const move = (i, d) => {
      const ids = dashMods.map((m) => m.id);
      [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
      S.set('dashOrder', ids); this.render(el);
    };
    el.querySelectorAll('[data-up]').forEach((b) => b.addEventListener('click', () => move(+b.dataset.up, -1)));
    el.querySelectorAll('[data-down]').forEach((b) => b.addEventListener('click', () => move(+b.dataset.down, 1)));
    el.querySelectorAll('[data-nav]').forEach((cb) => cb.addEventListener('change', () => {
      S.update('hiddenModules', [], (h) => cb.checked ? h.filter((x) => x !== cb.dataset.nav) : h.concat(cb.dataset.nav));
      App.renderNav();
      document.querySelectorAll('#nav-links a').forEach((a) => a.classList.toggle('active', a.dataset.id === 'settings'));
    }));

    // --- Widgets iPhone : chaque module peut fournir widgetData() ---
    el.querySelector('#s-sync').addEventListener('click', async () => {
      const payload = { app: 'ecosysteme-widgets', generatedAt: new Date().toISOString(), modules: {} };
      App.modules.forEach((m) => { if (typeof m.widgetData === 'function') { try { payload.modules[m.id] = m.widgetData(); } catch (e) { console.error(e); } } });
      await copyText(JSON.stringify(payload));
      App.toast('Copié ! Lancez « Eco Sync » dans Scriptable');
    });

    // --- Sauvegarde ---
    const drawStorage = async () => {
      const box = el.querySelector('#s-storage'); if (!box) return;
      const info = await App.storageInfo();
      const last = S.get('lastBackup', 0);
      const days = last ? Math.floor((Date.now() - last) / 86400000) : null;
      const mo = (b) => b == null ? '?' : b < 1e6 ? Math.round(b / 1e3) + ' Ko' : (b / 1e6).toFixed(1).replace('.', ',') + ' Mo';
      const prot = info.persisted
        ? `<span class="bk-ok">${App.icon('check', 15)}Stockage protégé</span><span class="small muted">le navigateur n'effacera pas vos données de lui-même</span>`
        : `<span class="bk-warn">Stockage non protégé</span><span class="small muted">${info.supported ? (info.standalone ? 'le navigateur a refusé pour l\'instant ; il accepte souvent après quelques jours d\'utilisation' : 'installez l\'app (écran d\'accueil / « Installer l\'application ») puis réessayez') : 'ce navigateur ne propose pas cette protection'}</span>${info.supported ? '<button class="btn sm" id="s-persist">Protéger</button>' : ''}`;
      box.innerHTML = `<div class="row wrap">${prot}</div>
        <div class="row wrap small muted" style="margin-top:6px"><span>Dernière sauvegarde : <b style="color:var(--text)">${days == null ? 'jamais' : days === 0 ? 'aujourd\'hui' : 'il y a ' + days + ' jour' + (days > 1 ? 's' : '')}</b></span>
        ${info.usage != null ? `<span>· Espace utilisé : ${mo(info.usage)}</span>` : ''}</div>`;
      const p = box.querySelector('#s-persist');
      if (p) p.onclick = async () => { const ok = await App.persist(); App.toast(ok ? 'Stockage protégé ✓' : 'Le navigateur a refusé pour le moment', 3000); drawStorage(); };
    };
    drawStorage();
    el.querySelector('#s-every').addEventListener('change', (e) => { S.set('backupEvery', +e.target.value); S.remove('backupSnooze'); App.toast('Rappel enregistré'); });
    el.querySelector('#s-export').addEventListener('click', async () => {
      const r = await App.saveBackupFile();
      if (r !== 'cancel') App.toast('Sauvegarde créée ✓');
      drawStorage();
    });
    const doImport = async (text) => {
      try {
        const obj = JSON.parse(text);
        if (!confirm('Restaurer cette sauvegarde ? Les données actuelles de cet appareil seront remplacées.')) return;
        await App.restore(obj); App.toast('Données restaurées'); setTimeout(() => location.reload(), 600);
      } catch (e) { App.toast('Import impossible : ' + e.message, 3500); }
    };
    el.querySelector('#s-import').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      f.text().then(doImport);
    });
    el.querySelector('#s-copy').addEventListener('click', async () => { await copyText(JSON.stringify(App.exportAll())); App.toast('Sauvegarde copiée'); });
    el.querySelector('#s-paste').addEventListener('click', async () => {
      try { doImport(await navigator.clipboard.readText()); }
      catch (e) {
        const m = App.modal('Coller la sauvegarde', '<textarea id="paste-area" rows="6" placeholder="Collez ici"></textarea><div class="row" style="margin-top:12px"><span class="spacer"></span><button class="btn primary" id="paste-ok">Importer</button></div>');
        m.el.querySelector('#paste-ok').onclick = () => { doImport(m.el.querySelector('#paste-area').value); m.close(); };
      }
    });
    el.querySelector('#s-reset').addEventListener('click', () => {
      if (!confirm('Effacer toutes les données de l\'écosystème sur cet appareil ? (Exportez d\'abord si besoin.)')) return;
      Object.keys(localStorage).filter((k) => k.startsWith('eco:')).forEach((k) => localStorage.removeItem(k));
      try { const q = indexedDB.deleteDatabase('eco-flash'); q.onsuccess = q.onerror = q.onblocked = () => location.reload(); }
      catch (e) { location.reload(); }
    });

    async function copyText(t) {
      try { await navigator.clipboard.writeText(t); }
      catch (e) {
        const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
        document.execCommand('copy'); ta.remove();
      }
    }
  },
});
