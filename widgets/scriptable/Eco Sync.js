// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: purple; icon-glyph: sync-alt;
/* =====================================================================
   Eco Sync — transfère les données du dashboard vers les widgets.
   1. Dans le dashboard : Réglages → « Copier les données pour les widgets »
   2. Lancez ce script (dans Scriptable, ou via un raccourci / automatisation)
   Les widgets « Eco Calendrier » et « Eco Résumé » liront ces données.
   ===================================================================== */
try {
const fm = FileManager.local();
const path = fm.joinPath(fm.documentsDirectory(), "eco-sync.json");
const raw = Pasteboard.paste();

let data = null;
try { data = JSON.parse(raw); } catch (e) {}

const a = new Alert();
if (data && data.app === "ecosysteme-widgets") {
  fm.writeString(path, JSON.stringify(data));
  const n = (data.modules.calendar || []).length;
  a.title = "Widgets synchronisés";
  a.message = n + " évènement(s) à venir importé(s).\nLes widgets se mettront à jour dans quelques minutes.";
} else {
  a.title = "Rien à synchroniser";
  a.message = "Le presse-papiers ne contient pas de données du dashboard.\nOuvrez l'app → Réglages → « Copier les données pour les widgets », puis relancez ce script.";
}
a.addAction("OK");
if (!config.runsInWidget) await a.present();
Script.complete();
} catch (err) {
  // En cas de problÃ¨me, le widget affiche l'erreur au lieu de rester vide
  const ew = new ListWidget();
  const t1 = ew.addText("Erreur du widget"); t1.font = Font.boldSystemFont(13);
  const t2 = ew.addText(String(err)); t2.font = Font.systemFont(10); t2.minimumScaleFactor = 0.5;
  if (config.runsInWidget) Script.setWidget(ew);
  else { const a = new Alert(); a.title = "Erreur"; a.message = String(err); a.addAction("OK"); await a.present(); }
  Script.complete();
}