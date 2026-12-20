/* =====================================================================
   MODÈLE DE MODULE — copiez ce fichier pour créer un nouveau module.
   1. Copiez-le en js/modules/mon-module.js et changez l'id.
   2. Ajoutez dans index.html :  <script src="js/modules/mon-module.js"></script>
   C'est tout : le module apparaît dans le menu, sur le dashboard,
   dans Réglages (afficher/masquer, ordre) et dans les sauvegardes.
   (Ce fichier-ci n'est pas chargé par index.html.)
   ===================================================================== */
(function () {
  const S = App.store('habitudes');          // stockage isolé : S.get(clé, défaut) / S.set(clé, valeur)

  App.registerModule({
    id: 'habitudes',                         // identifiant unique → URL #/habitudes
    title: 'Habitudes',                      // titre complet
    short: 'Habitudes',                      // libellé court (barre du bas sur iPhone)
    icon: 'check',                           // une icône de App.icon (home, calendar, book, globe, zap, check, flame, clock, chart…)
    color: '#06b6d4',                        // couleur du module
    order: 45,                               // position dans le menu (0 = premier)
    widgetSize: 'sm',                        // taille de la carte du dashboard : sm | md | lg | xl

    // Page complète du module. params = morceaux de l'URL après #/habitudes/
    render(el, params) {
      const count = S.get('count', 0);
      el.innerHTML = `
        <div class="page-head"><div><h1>Habitudes</h1><div class="sub">Exemple de module</div></div></div>
        <div class="card"><div class="stat"><b>${count}</b><span>fois aujourd'hui</span></div>
        <button class="btn primary" id="plus" style="margin-top:12px">${App.icon('plus', 16)}Ajouter</button></div>`;
      el.querySelector('#plus').onclick = () => { S.set('count', count + 1); this.render(el, params); };
    },

    // (Facultatif) carte affichée sur le dashboard
    widget(el) {
      el.innerHTML = `<div class="stat"><b>${S.get('count', 0)}</b><span>fois aujourd'hui</span></div>`;
    },

    // (Facultatif) données envoyées aux widgets iPhone via « Eco Sync »
    widgetData() {
      return { count: S.get('count', 0) };
    },

    // (Facultatif) init() au démarrage, destroy() quand on quitte la page (arrêter les minuteurs…)
  });
})();
