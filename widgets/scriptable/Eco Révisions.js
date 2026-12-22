// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: red; icon-glyph: brain;
/* WIDGET iPHONE — Combien de cartes à réviser, module par module.
   Les échéances viennent de la dernière copie faite avec « Eco Sync ». Le nombre augmente ensuite tout seul
   quand des cartes arrivent à échéance ; il ne peut pas savoir ce que vous révisez APRÈS cette copie. */
try {
const APP_URL = "https://kayummi-jpg.github.io/ecosysteme/";
const ACCENT = new Color("#b4532a");
const BG_TOP = Color.dynamic(new Color("#fbf9f4"), new Color("#222120"));
const BG_BOTTOM = Color.dynamic(new Color("#f4f1ea"), new Color("#181715"));
const TEXT = Color.dynamic(new Color("#22201c"), new Color("#ebe6dc"));
const MUTED = Color.dynamic(new Color("#6b655b"), new Color("#a39d91"));
const fm = FileManager.local();
const dir = fm.documentsDirectory();
const family = config.widgetFamily || "medium";
const now = new Date();

const p = fm.joinPath(dir, "eco-sync.json");
const sync = fm.fileExists(p) ? JSON.parse(fm.readString(p)) : null;
const NAMES = { lang: "Langues", flash: "Flashcards", word: "Mots anglais", geo: "Géographie", history: "Histoire", trading: "Trading", claude: "Claude" };
const mods = (sync && sync.modules) || {};
const minute = Date.now() / 60000;
const rows = Object.keys(NAMES).map((k) => {
  const m = mods[k]; if (!m) return null;
  const base = k === "word" ? m.toReview : m.due;
  return { k, name: NAMES[k], n: (base || 0) + (m.dues || []).filter((d) => d <= minute).length }; // dues : prochaines échéances, en minutes
}).filter((r) => r && r.n > 0).sort((a, b) => b.n - a.n);
const total = rows.reduce((s, r) => s + r.n, 0);
const days = sync ? Math.floor((Date.now() - new Date(sync.generatedAt).getTime()) / 86400000) : 0;
const age = !sync ? "" : days < 1 ? "à jour aujourd'hui" : "données d'il y a " + days + " j";

const w = new ListWidget();
const lock = family.startsWith("accessory");
if (!lock) {
  const g = new LinearGradient(); g.colors = [BG_TOP, BG_BOTTOM]; g.locations = [0, 1];
  w.backgroundGradient = g; w.setPadding(14, 16, 14, 16);
}
function header(label) {
  const h = w.addStack(); h.centerAlignContent();
  const dot = h.addText("●"); dot.font = Font.systemFont(9); dot.textColor = ACCENT; h.addSpacer(5);
  const l = h.addText(label); l.font = Font.semiboldSystemFont(10); l.textColor = MUTED; l.lineLimit = 1; h.addSpacer();
}
w.url = APP_URL + "index.html#/" + (rows.length ? rows[0].k : "dashboard");
w.refreshAfterDate = new Date(Date.now() + 30 * 60000);

if (!sync) {
  if (!lock) header("RÉVISIONS");
  const t = w.addText(family === "accessoryInline" ? "Révisions : lancez Eco Sync" : "Dans l'app : Réglages → Copier les données pour les widgets. Puis lancez « Eco Sync »."); t.font = Font.systemFont(12); t.minimumScaleFactor = 0.6;
  if (!lock) t.textColor = TEXT;
} else if (family === "accessoryInline") w.addText(total ? total + " cartes à réviser" : "Révisions à jour");
else if (family === "accessoryCircular") {
  w.addAccessoryWidgetBackground = true; // fond rond de l'écran verrouillé
  const t = w.addText(String(total)); t.font = Font.boldSystemFont(20); t.centerAlignText(); t.minimumScaleFactor = 0.5; t.lineLimit = 1;
  const s = w.addText("cartes"); s.font = Font.systemFont(9); s.centerAlignText();
} else if (lock) {
  const t = w.addText(total ? total + " à réviser" : "Tout est à jour"); t.font = Font.boldSystemFont(15);
  const s = w.addText(rows.slice(0, 2).map((r) => r.name + " " + r.n).join(" · ") || age); s.font = Font.systemFont(11); s.lineLimit = 2; s.minimumScaleFactor = 0.7;
} else {
  header("À RÉVISER");
  w.addSpacer(4);
  const line = w.addStack(); line.topAlignContent();
  const left = line.addStack(); left.layoutVertically();
  const t = left.addText(String(total)); t.font = new Font("Georgia-Bold", family === "large" ? 60 : 46); t.textColor = total ? ACCENT : TEXT; t.minimumScaleFactor = 0.5; t.lineLimit = 1;
  const s = left.addText(total ? (total > 1 ? "cartes" : "carte") : "tout est à jour"); s.font = Font.systemFont(12); s.textColor = MUTED;
  if (family !== "small" && rows.length) {
    line.addSpacer();
    const right = line.addStack(); right.layoutVertically(); right.spacing = family === "large" ? 9 : 4;
    rows.slice(0, family === "large" ? 7 : 4).forEach((r) => {
      const x = right.addStack(); x.size = new Size(150, 0); x.url = APP_URL + "index.html#/" + r.k;
      const a = x.addText(r.name); a.font = Font.systemFont(13); a.textColor = TEXT; a.lineLimit = 1; x.addSpacer();
      const b = x.addText(String(r.n)); b.font = Font.semiboldSystemFont(13); b.textColor = ACCENT;
    });
  }
  w.addSpacer();
  const f = w.addText(age); f.font = Font.systemFont(9); f.textColor = MUTED;
}

if (config.runsInWidget) Script.setWidget(w);
else await w.presentMedium();
Script.complete();
} catch (err) {
  // En cas de problème, le widget affiche l'erreur au lieu de rester vide
  const ew = new ListWidget();
  const t1 = ew.addText("Erreur du widget"); t1.font = Font.boldSystemFont(13);
  const t2 = ew.addText(String(err)); t2.font = Font.systemFont(10); t2.minimumScaleFactor = 0.5;
  if (config.runsInWidget) Script.setWidget(ew);
  else { const a = new Alert(); a.title = "Erreur"; a.message = String(err); a.addAction("OK"); await a.present(); }
  Script.complete();
}
