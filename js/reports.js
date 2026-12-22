/* Signaler une erreur — utilisable par tous les modules.
   HTML : App.reportBtn('Anecdote', 'facts:12', 'texte affiché') renvoie un petit bouton drapeau.
   Les signalements sont gardés dans eco:reports:items ({id: {...}}), synchronisés entre appareils,
   et se relisent dans Réglages → « Erreurs signalées », d'où on les copie pour les donner à Claude. */
(function () {
  const S = App.store('reports');
  const REASONS = ['Information fausse', 'Mauvaise traduction', 'Exemple inadapté ou choquant', 'Faute de français', 'Information dépassée', 'Autre'];
  const items = () => S.get('items', {});
  App.reportBtn = (kind, ref, text) =>
    `<button type="button" class="rep-btn" data-report="${App.esc(ref)}" data-kind="${App.esc(kind)}" data-text="${App.esc(String(text || '').slice(0, 400))}" title="Signaler une erreur" aria-label="Signaler une erreur">${App.icon('flag', 13)}<span>Signaler</span></button>`;
  /** Sources d'un contenu (data/sources.js) : titres d'articles de Wikipédia ou adresses complètes. */
  App.sourcesHtml = (key) => {
    const l = (window.ECO_SOURCES || {})[key] || []; if (!l.length) return '';
    const url = (s) => /^https?:/.test(s) ? s : 'https://fr.wikipedia.org/wiki/' + encodeURIComponent(s.replace(/ /g, '_'));
    const name = (s) => /^https?:/.test(s) ? s.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') : 'Wikipédia : ' + s;
    return `<div class="src">Vérifié avec : ${l.map((s) => `<a href="${App.esc(url(s))}" target="_blank" rel="noopener">${App.esc(name(s))}</a>`).join(' · ')}</div>`;
  };
  App.reports = {
    all: () => Object.values(items()).sort((a, b) => b.at - a.at),
    remove: (id) => S.update('items', {}, (o) => { delete o[id]; return o; }),
    clear: () => S.set('items', {}),
    asText: () => 'Voici des erreurs que j\'ai signalées dans mon application Écosystème. Vérifie chacune avec une source, corrige le fichier de données concerné, et dis-moi celles qui étaient en fait justes.\n\n' +
      App.reports.all().map((r, i) => `${i + 1}. [${r.kind}] ${r.ref}\n   Texte : ${r.text}\n   Problème : ${r.reason}${r.note ? '\n   Commentaire : ' + r.note : ''}`).join('\n'),
  };
  function open(b) {
    const { report: ref, kind, text } = b.dataset;
    const m = App.modal('Signaler une erreur', `<div class="rep-quote"><div class="small faint">${App.esc(kind)}</div>${App.esc(text)}</div>
      <div class="rep-reasons">${REASONS.map((r, i) => `<label><input type="radio" name="rep-r" value="${i}" ${i ? '' : 'checked'}> ${r}</label>`).join('')}</div>
      <label class="field"><span>Précision (facultatif)</span><textarea id="rep-note" rows="2" placeholder="Ce qui devrait être écrit, une source…"></textarea></label>
      <div class="row" style="margin-top:12px"><span class="small muted">Retrouvez vos signalements dans Réglages.</span><span class="spacer"></span><button class="btn primary" id="rep-ok">Enregistrer</button></div>`);
    m.el.querySelector('#rep-ok').onclick = (e) => {
      e.currentTarget.disabled = true; // double clic pendant la fermeture : un seul signalement
      const id = App.uid(); const reason = REASONS[+(m.el.querySelector('[name=rep-r]:checked') || { value: 0 }).value]; const note = m.el.querySelector('#rep-note').value.trim();
      S.update('items', {}, (o) => { o[id] = { id, kind, ref, text, reason, note, at: Date.now() }; return o; });
      m.close(); App.toast('Erreur signalée, merci');
    };
  }
  // Capture : le bouton marche même dans une carte cliquable, sans déclencher la carte
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-report]'); if (!b) return;
    e.preventDefault(); e.stopPropagation(); open(b);
  }, true);
})();
