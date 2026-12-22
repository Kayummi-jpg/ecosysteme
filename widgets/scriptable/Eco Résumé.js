// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-purple; icon-glyph: th-large;
/* =====================================================================
   WIDGET iPHONE — Résumé de l'écosystème (taille moyenne ou grande)
   Mot du jour + prochain évènement + total des révisions + record de calcul.
   Les infos « langues » et « calcul » viennent de la dernière synchro (Eco Sync).
   Pour un NOUVEAU module : ajoutez widgetData() dans le module, puis une ligne ici.
   ===================================================================== */
try {
const APP_URL = "https://kayummi-jpg.github.io/ecosysteme/";
const ACCENT = new Color("#b4532a");
const BG = Color.dynamic(new Color("#f4f1ea"), new Color("#181715"));
const CARD = Color.dynamic(new Color("#fbf9f4"), new Color("#222120"));
const TEXT = Color.dynamic(new Color("#22201c"), new Color("#ebe6dc"));
const MUTED = Color.dynamic(new Color("#6b655b"), new Color("#a39d91"));

const fm = FileManager.local();
const dir = fm.documentsDirectory();
const read = (f) => { const p = fm.joinPath(dir, f); return fm.fileExists(p) ? JSON.parse(fm.readString(p)) : null; };

// Mot du jour (même calcul que l'app)
const cachePath = fm.joinPath(dir, "eco-words-v7.json");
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
    return fm.fileExists(cachePath) ? JSON.parse(fm.readString(cachePath)) : null;
  }
}
const words = await loadWords();
const d = new Date();
const n = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2024, 0, 1)) / 86400000);
const WORD_OFFSET = 1036; // identique à word.js dans l'app
const word = words ? words[(((n - WORD_OFFSET) % words.length) + words.length) % words.length] : { w: "—", fr: "Configurez APP_URL" };

const sync = read("eco-sync.json");
const mods = (sync && sync.modules) || {};

const w = new ListWidget();
w.backgroundColor = BG; w.setPadding(12, 12, 12, 12); w.url = APP_URL;
w.refreshAfterDate = new Date(Date.now() + 30 * 60000);
const family = config.widgetFamily || "large";

function tile(parent, label, value, sub, color) {
  const s = parent.addStack(); s.layoutVertically(); s.backgroundColor = CARD; s.cornerRadius = 14; s.setPadding(8, 10, 8, 10);
  const l = s.addText(label.toUpperCase()); l.font = Font.semiboldSystemFont(9); l.textColor = color || MUTED;
  const v = s.addText(value); v.font = Font.boldSystemFont(17); v.textColor = TEXT; v.lineLimit = 1; v.minimumScaleFactor = 0.5;
  if (sub) { const t = s.addText(sub); t.font = Font.systemFont(10); t.textColor = MUTED; t.lineLimit = 2; }
  s.addSpacer();
  return s;
}

// Ligne 1 : mot du jour
const top = w.addStack(); top.layoutVertically(); top.backgroundColor = CARD; top.cornerRadius = 16; top.setPadding(10, 12, 10, 12);
const lb = top.addText("MOT DU JOUR"); lb.font = Font.semiboldSystemFont(9); lb.textColor = new Color("#9a3f5a");
const ww = top.addText(word.w); ww.font = new Font("Georgia-Bold", 22); ww.textColor = TEXT;
const wf = top.addText(word.fr); wf.font = Font.systemFont(12); wf.textColor = MUTED; wf.lineLimit = 1;
if (family === "large" && word.ex) { top.addSpacer(4); const ex = top.addText(word.ex); ex.font = Font.systemFont(12); ex.textColor = TEXT; ex.lineLimit = 2; }
top.addSpacer(0);
w.addSpacer(8);

// Ligne 2 : tuiles
const row = w.addStack(); row.spacing = 8;
const todayKey = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const hm = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
// comme dans l'app : on saute les évènements du jour déjà terminés
const ev = (mods.calendar || []).filter((e) => e.date > todayKey || (e.date === todayKey && (!e.start || (e.end && e.end < e.start) || (e.end || e.start) >= hm)))[0];
tile(row, "Agenda", ev ? ev.title : "Libre", ev ? (ev.date.slice(8) + "/" + ev.date.slice(5, 7) + (ev.start ? " · " + ev.start : "")) : "rien de prévu", new Color("#2f5d8a"));
const lang = mods.lang;
const minute = Date.now() / 60000;
const dueOf = (k) => { const m = mods[k]; return m ? ((k === "word" ? m.toReview : m.due) || 0) + (m.dues || []).filter((x) => x <= minute).length : 0; };
const totalDue = ["lang", "flash", "word", "geo", "history", "trading", "claude"].reduce((s, k) => s + dueOf(k), 0);
tile(row, "À réviser", sync ? totalDue + " cartes" : "—", lang ? "langues : " + dueOf("lang") + " · série " + lang.streak + " j" : "lancez Eco Sync", new Color("#3d7a5a"));
if (family === "large") {
  w.addSpacer(8);
  const row2 = w.addStack(); row2.spacing = 8;
  const m = mods.math;
  tile(row2, "Calcul mental", m && m.best ? String(m.best) : "—", "record 2 min", new Color("#b07a1c"));
  const wd = mods.word;
  tile(row2, "Quiz anglais", wd ? dueOf("word") + " mot(s)" : "—", "à réviser", new Color("#9a3f5a"));
  // ➕ Nouveau module ? Ajoutez une tuile ici avec mods.<idDuModule>
}
w.addSpacer();
if (sync) {
  const df = new DateFormatter(); df.locale = "fr_FR"; df.dateFormat = "d MMM HH:mm";
  const t = w.addText("Synchro : " + df.string(new Date(sync.generatedAt))); t.font = Font.systemFont(8); t.textColor = MUTED;
}

if (config.runsInWidget) Script.setWidget(w);
else await w.presentLarge();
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