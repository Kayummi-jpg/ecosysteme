/* Module : Dashboard
   Affiche la carte (widget) de chaque module qui en fournit une.
   L'ordre et la visibilité se règlent dans Réglages. */
App.registerModule({
  id: 'dashboard',
  title: 'Accueil',
  short: 'Accueil',
  icon: 'home',
  color: 'var(--accent)',
  order: 0,
  render(el) {
    const now = new Date();
    const h = now.getHours();
    const hello = h < 5 ? 'Bonne nuit' : h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir';
    const name = App.settings.get('name', '');
    const dateStr = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    el.innerHTML =
      '<div class="page-head"><div><div class="dash-hello">' + hello + (name ? ', ' + App.esc(name) : '') + '</div>' +
      '<div class="sub" style="text-transform:capitalize">' + dateStr + '</div></div>' +
      '<div class="spacer"></div><a class="btn sm ghost" href="#/settings">' + App.icon('settings', 16) + 'Personnaliser</a></div>' +
      '<div class="dash-grid" id="dash-grid"></div>';

    const grid = el.querySelector('#dash-grid');
    const order = App.settings.get('dashOrder', []);
    const hidden = App.settings.get('dashHidden', []);
    const withWidget = App.modules.filter((m) => typeof m.widget === 'function' && !hidden.includes(m.id));
    withWidget.sort((a, b) => {
      const ia = order.indexOf(a.id), ib = order.indexOf(b.id);
      return (ia < 0 ? 999 + a.order : ia) - (ib < 0 ? 999 + b.order : ib);
    });
    if (!withWidget.length) grid.innerHTML = '<div class="card w-xl empty">Aucune carte affichée. Activez-en dans Réglages.</div>';
    withWidget.forEach((m) => {
      const card = document.createElement('section');
      card.className = 'card tile w-' + (m.widgetSize || 'sm');
      card.style.setProperty('--mc', m.color || 'var(--accent)');
      card.innerHTML = '<div class="card-title">' + App.icon(m.icon, 15) + App.esc(m.title) + '</div>' +
        '<a class="icon-btn tile-link" href="#/' + m.id + '" aria-label="Ouvrir ' + App.esc(m.title) + '">' + App.icon('right', 18) + '</a><div class="tile-body"></div>';
      grid.appendChild(card);
      try { m.widget(card.querySelector('.tile-body')); } catch (e) { console.error(e); card.querySelector('.tile-body').textContent = 'Erreur : ' + e.message; }
    });
  },
});
