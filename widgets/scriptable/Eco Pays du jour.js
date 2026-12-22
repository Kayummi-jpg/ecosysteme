// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: green; icon-glyph: globe;
/* WIDGET iPHONE — Le pays du jour : drapeau, capitale, population. Le même que dans l'app (aucune synchro). */
try {
const APP_URL = "https://kayummi-jpg.github.io/ecosysteme/";
const ACCENT = new Color("#3d7a5a");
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

await load("countries.js"); await load("geo-data.js");
const LIST = box.ECO_COUNTRIES;
const c = LIST[mod(dayNumber(now) * 37, LIST.length)]; // même formule que geo.js dans l'app
const info = box.ECO_GEO.info[c[0]];
const nf = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, "\u202f");
let flag = null;
try {
  const p = fm.joinPath(dir, "eco-flag-" + c[0] + ".png");
  if (!fm.fileExists(p)) fm.writeImage(p, await new Request("https://flagcdn.com/w320/" + c[0] + ".png").loadImage());
  flag = fm.readImage(p);
} catch (e) { /* hors connexion : le widget s'affiche sans drapeau */ }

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
w.url = APP_URL + "index.html#/geo";
const tomorrow = new Date(now); tomorrow.setHours(24, 0, 5, 0); w.refreshAfterDate = tomorrow;

if (family === "accessoryInline") w.addText(c[2] + " · " + c[3]);
else if (lock) {
  const a = w.addText(c[2]); a.font = Font.boldSystemFont(14); a.lineLimit = 1; a.minimumScaleFactor = 0.6;
  const b = w.addText("Capitale : " + c[3]); b.font = Font.systemFont(12); b.lineLimit = 2; b.minimumScaleFactor = 0.6;
} else {
  header(family === "small" ? "PAYS DU JOUR" : "PAYS DU JOUR · " + c[4].toUpperCase());
  w.addSpacer(8);
  const big = family === "large";
  const row = w.addStack(); row.centerAlignContent(); if (family === "small") row.layoutVertically();
  if (flag) { const im = row.addImage(flag); im.imageSize = big ? new Size(110, 74) : family === "small" ? new Size(54, 36) : new Size(78, 52); im.cornerRadius = 4; im.applyFittingContentMode(); row.addSpacer(family === "small" ? 6 : 14); }
  const col = row.addStack(); col.layoutVertically();
  const nm = col.addText(c[2]); nm.font = new Font("Georgia-Bold", big ? 26 : family === "small" ? 17 : 21); nm.textColor = TEXT; nm.lineLimit = family === "small" ? 1 : 2; nm.minimumScaleFactor = 0.5;
  const cp = col.addText(c[3]); cp.font = Font.mediumSystemFont(big ? 16 : 13); cp.textColor = ACCENT; cp.lineLimit = 1; cp.minimumScaleFactor = 0.6;
  if (info && family !== "small") {
    w.addSpacer(8);
    const lines = [nf(info[0]) + " habitants · " + nf(info[1]) + " km²", "Langue : " + info[3]];
    if (big) {
      const names = {}; LIST.forEach((x) => { names[x[0]] = x[2]; });
      lines.push("Monnaie : " + info[2], "Voisins : " + (info[4].map((i) => names[i]).filter(Boolean).join(", ") || "aucun"));
      const une = box.ECO_GEO.places.filter((p) => p[0] === "une" && p[2].includes(c[0])).slice(0, 3).map((p) => p[1]).join(", ");
      if (une) lines.push("À voir : " + une);
      if (c[5]) lines.push(c[5]);
    }
    lines.forEach((l) => { const t = w.addText(l); t.font = Font.systemFont(big ? 13 : 12); t.textColor = MUTED; t.lineLimit = big ? 3 : 1; t.minimumScaleFactor = 0.7; if (big) w.addSpacer(5); });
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
