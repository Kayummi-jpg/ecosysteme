// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: orange; icon-glyph: lightbulb;
/* WIDGET iPHONE — Le fait du jour. Le même que dans l'app, calculé à partir de la date (aucune synchro). */
try {
const APP_URL = "https://kayummi-jpg.github.io/ecosysteme/";
const ACCENT = new Color("#b07a1c");
const BG_TOP = Color.dynamic(new Color("#fbf9f4"), new Color("#222120"));
const BG_BOTTOM = Color.dynamic(new Color("#f4f1ea"), new Color("#181715"));
const TEXT = Color.dynamic(new Color("#22201c"), new Color("#ebe6dc"));
const MUTED = Color.dynamic(new Color("#6b655b"), new Color("#a39d91"));
const fm = FileManager.local();
const dir = fm.documentsDirectory();
const family = config.widgetFamily || "medium";
const now = new Date();

// Télécharge un fichier de données de l'app et le garde 7 jours (utilisable hors connexion ensuite)
async function dataFile(name) {
  const p = fm.joinPath(dir, "eco-data-" + name);
  const fresh = fm.fileExists(p) && Date.now() - fm.modificationDate(p).getTime() < 7 * 86400000;
  if (fresh) return fm.readString(p);
  try {
    const req = new Request(APP_URL + "data/" + name); req.timeoutInterval = 15;
    const txt = await req.loadString();
    if (req.response.statusCode !== 200 || txt.indexOf("window.ECO_") < 0) throw new Error("réponse inattendue");
    fm.writeString(p, txt);
    return txt;
  } catch (e) {
    if (fm.fileExists(p)) return fm.readString(p);
    throw new Error("Données indisponibles : ouvrez le script une fois avec Internet (" + name + ")");
  }
}
// Les fichiers de données remplissent un objet « window » : on leur en donne un vide
const box = {};
async function load(name) { new Function("window", await dataFile(name))(box); }
// Même formule que App.dayNumber() dans l'app
const dayNumber = (d) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2024, 0, 1)) / 86400000);
const mod = (a, n) => ((a % n) + n) % n;

for (const f of ["facts-1.js", "facts-2.js", "facts-3.js", "facts-4.js", "facts-wiki-1.js", "facts-wiki-2.js", "facts-wiki-3.js"]) await load(f);
const FACTS = box.ECO_FACTS;
const CATS = { espace: "Espace", animaux: "Animaux", corps: "Corps humain", science: "Sciences", histoire: "Histoire", langues: "Langues", "géo": "Géographie", geo: "Géographie", tech: "Techniques", art: "Arts", cuisine: "Cuisine", maths: "Maths", nature: "Nature", sport: "Sport", divers: "Divers" };
const OFFSET = 1085; // identique à facts.js dans l'app
const fact = FACTS[mod(dayNumber(now) - OFFSET, FACTS.length)];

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
w.url = APP_URL + "index.html#/facts";
const tomorrow = new Date(now); tomorrow.setHours(24, 0, 5, 0); w.refreshAfterDate = tomorrow;

if (family === "accessoryInline") w.addText(fact[1]);
else if (lock) { const t = w.addText(fact[1]); t.font = Font.systemFont(12); t.minimumScaleFactor = 0.6; }
else {
  header((family === "small" ? "" : "FAIT DU JOUR · ") + (CATS[fact[0]] || "Divers").toUpperCase());
  w.addSpacer(8);
  const t = w.addText(fact[1]);
  t.font = new Font("Georgia", family === "large" ? 22 : family === "small" ? 14 : 16); t.textColor = TEXT; t.minimumScaleFactor = 0.55;
  if (family === "large" && fact[2]) { w.addSpacer(10); const m = w.addText(fact[2]); m.font = Font.systemFont(14); m.textColor = MUTED; m.minimumScaleFactor = 0.7; }
  w.addSpacer();
  if (family !== "small" && fact[3]) { const s = w.addText("Wikipédia : " + fact[3].trim()); s.font = Font.systemFont(9); s.textColor = MUTED; s.lineLimit = 1; }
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
