// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: pink; icon-glyph: book;
/* =====================================================================
   WIDGET iPHONE — Mot anglais du jour (app gratuite « Scriptable »)
   Tailles : petite, moyenne, grande + écran verrouillé (rectangulaire / en ligne)
   Le mot est calculé à partir de la date : c'est exactement le même que
   dans le dashboard, sans aucune synchronisation.
   ===================================================================== */
try {

// ⚙️ À MODIFIER : l'adresse où vous avez publié l'application (avec / final)
const APP_URL = "https://kayummi-jpg.github.io/ecosysteme/";

const ACCENT = new Color("#9a3f5a");
const BG_TOP = Color.dynamic(new Color("#fbf9f4"), new Color("#222120"));
const BG_BOTTOM = Color.dynamic(new Color("#f4f1ea"), new Color("#181715"));
const TEXT = Color.dynamic(new Color("#22201c"), new Color("#ebe6dc"));
const MUTED = Color.dynamic(new Color("#6b655b"), new Color("#a39d91"));

const fm = FileManager.local();
const cachePath = fm.joinPath(fm.documentsDirectory(), "eco-words-v7.json");

// words.js puis words-2.js : la même liste que l'app. Gardée 7 jours, puis utilisable hors connexion.
async function loadWords() {
  const box = {};
  try {
    if (fm.fileExists(cachePath) && Date.now() - fm.modificationDate(cachePath).getTime() < 7 * 86400000) return JSON.parse(fm.readString(cachePath));
    for (const f of ["words.js", "words-2.js"]) {
      const req = new Request(APP_URL + "data/" + f); req.timeoutInterval = 15;
      const txt = await req.loadString();
      if (req.response.statusCode !== 200) throw new Error(f + " introuvable");
      new Function("window", txt)(box);
    }
    fm.writeString(cachePath, JSON.stringify(box.ECO_WORDS));
    return box.ECO_WORDS;
  } catch (e) {
    if (fm.fileExists(cachePath)) return JSON.parse(fm.readString(cachePath));
    return [{ w: "serendipity", t: "nom", fr: "l'heureux hasard", ex: "Configure APP_URL in the script.", exfr: "Configurez APP_URL dans le script." }];
  }
}

// Même formule que App.dayNumber() dans le dashboard
function dayNumber(d) {
  return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2024, 0, 1)) / 86400000);
}

const words = await loadWords();
const now = new Date();
const n = dayNumber(now);
const WORD_OFFSET = 1036; // identique à word.js dans l'app
const word = words[(((n - WORD_OFFSET) % words.length) + words.length) % words.length];
const family = config.widgetFamily || "medium";

const w = new ListWidget();
w.url = APP_URL + "index.html#/word";
const tomorrow = new Date(now); tomorrow.setHours(24, 0, 5, 0);
w.refreshAfterDate = tomorrow;

if (family === "accessoryInline") {
  w.addText("📖 " + word.w + " · " + word.fr);
} else if (family === "accessoryRectangular" || family === "accessoryCircular") {
  const t = w.addText(word.w); t.font = Font.boldSystemFont(15); t.minimumScaleFactor = 0.6; t.lineLimit = 1;
  const f = w.addText(word.fr); f.font = Font.systemFont(12); f.lineLimit = 2; f.minimumScaleFactor = 0.7;
} else {
  const g = new LinearGradient(); g.colors = [BG_TOP, BG_BOTTOM]; g.locations = [0, 1];
  w.backgroundGradient = g;
  w.setPadding(14, 16, 14, 16);

  const head = w.addStack(); head.centerAlignContent();
  const dot = head.addText("●"); dot.font = Font.systemFont(9); dot.textColor = ACCENT;
  head.addSpacer(5);
  const lbl = head.addText(family === "small" ? "MOT DU JOUR" : "MOT ANGLAIS DU JOUR");
  lbl.font = Font.semiboldSystemFont(10); lbl.textColor = MUTED;
  head.addSpacer();
  if (family !== "small") {
    const df = new DateFormatter(); df.locale = "fr_FR"; df.dateFormat = "EEEE d MMM";
    const d = head.addText(df.string(now)); d.font = Font.systemFont(10); d.textColor = MUTED;
  }
  w.addSpacer(family === "large" ? 14 : 6);

  // Le mot, en GRAS
  const title = w.addText(word.w);
  title.font = new Font("Georgia-Bold", family === "small" ? 22 : family === "large" ? 36 : 26);
  title.textColor = TEXT; title.minimumScaleFactor = 0.5; title.lineLimit = 1;
  const type = w.addText(word.t + (word.ipa && family !== "small" ? "  " + word.ipa : ""));
  type.font = Font.italicSystemFont(11); type.textColor = MUTED;
  w.addSpacer(4);

  // Traduction française
  const fr = w.addText(word.fr);
  fr.font = Font.mediumSystemFont(family === "large" ? 18 : 14); fr.textColor = ACCENT;
  fr.lineLimit = family === "small" ? 3 : 2; fr.minimumScaleFactor = 0.7;

  // Exemple, en style normal
  if (family !== "small") {
    w.addSpacer(family === "large" ? 14 : 6);
    const ex = w.addText(word.ex);
    ex.font = Font.systemFont(family === "large" ? 15 : 12); ex.textColor = TEXT;
    ex.lineLimit = family === "large" ? 4 : 2; ex.minimumScaleFactor = 0.75;
    if (family === "large") {
      w.addSpacer(6);
      const exfr = w.addText(word.exfr); exfr.font = Font.systemFont(13); exfr.textColor = MUTED; exfr.lineLimit = 3;
    }
  }
  w.addSpacer();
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