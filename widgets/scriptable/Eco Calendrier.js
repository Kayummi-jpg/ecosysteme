// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: blue; icon-glyph: calendar-alt;
/* =====================================================================
   WIDGET iPHONE — Calendrier (app gratuite « Scriptable »)
   Affiche les évènements à venir en fusionnant :
     1. les évènements de votre dashboard (synchronisés via « Eco Sync »)
     2. (option) ceux du Calendrier iOS natif
   Tailles : petite, moyenne, grande + écran verrouillé.
   ===================================================================== */
try {

// ⚙️ RÉGLAGES
const APP_URL = "https://kayummi-jpg.github.io/ecosysteme/";
const INCLURE_CALENDRIER_IOS = true;   // false = seulement le dashboard
const JOURS_A_AFFICHER = 7;
const ACCENT = new Color("#2f5d8a");

const BG = Color.dynamic(new Color("#fbf9f4"), new Color("#222120"));
const TEXT = Color.dynamic(new Color("#22201c"), new Color("#ebe6dc"));
const MUTED = Color.dynamic(new Color("#6b655b"), new Color("#a39d91"));
const FAINT = Color.dynamic(new Color("#c9c1b2"), new Color("#4a4744"));

const fm = FileManager.local();
const syncPath = fm.joinPath(fm.documentsDirectory(), "eco-sync.json");
const pad = (x) => String(x).padStart(2, "0");
const key = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const now = new Date();
const today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());

// ---- 1. Évènements du dashboard ----
let events = [];
let syncedAt = null;
if (fm.fileExists(syncPath)) {
  try {
    const data = JSON.parse(fm.readString(syncPath));
    syncedAt = data.generatedAt;
    (data.modules.calendar || []).forEach((e) => {
      const [y, m, d] = e.date.split("-").map(Number);
      const start = new Date(y, m - 1, d);
      const end = new Date(y, m - 1, d);
      if (e.start) { const [h, mi] = e.start.split(":").map(Number); start.setHours(h, mi); }
      if (e.end) { const [h, mi] = e.end.split(":").map(Number); end.setHours(h, mi); } else if (e.start) { end.setTime(start.getTime() + 3600000); } else { end.setHours(23, 59); }
      if (end < start) end.setDate(end.getDate() + 1); // évènement qui passe minuit
      events.push({ title: e.title, start, end, allDay: !e.start, color: new Color(e.color) });
    });
  } catch (err) { console.log("Sync illisible : " + err); }
}

// ---- 2. Calendrier iOS ----
if (INCLURE_CALENDRIER_IOS) {
  try {
    const until = new Date(today0); until.setDate(until.getDate() + JOURS_A_AFFICHER);
    const native = await CalendarEvent.between(today0, until, []);
    native.forEach((e) => events.push({ title: e.title, start: e.startDate, end: e.endDate, allDay: e.isAllDay, color: e.calendar.color }));
  } catch (err) { console.log("Calendrier iOS : " + err); }
}

// Évènements pas encore terminés, triés
events = events.filter((e) => e.end >= now).sort((a, b) => a.start - b.start);

// ---- Rendu ----
const family = config.widgetFamily || "large";
const w = new ListWidget();
w.url = APP_URL + "index.html#/calendar";
w.backgroundColor = BG;
w.refreshAfterDate = new Date(Date.now() + 15 * 60000);

const df = new DateFormatter(); df.locale = "fr_FR";
const fmtTime = (d) => pad(d.getHours()) + ":" + pad(d.getMinutes());
const dayLabel = (d) => {
  const diff = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - today0) / 86400000);
  if (diff === 0) return "Aujourd'hui"; if (diff === 1) return "Demain";
  df.dateFormat = "EEEE d"; return df.string(d);
};

function addEvent(stack, e, compact) {
  const row = stack.addStack(); row.centerAlignContent(); row.spacing = 7;
  const bar = row.addStack(); bar.size = new Size(4, compact ? 26 : 30); bar.cornerRadius = 2; bar.backgroundColor = e.color;
  const col = row.addStack(); col.layoutVertically();
  const t = col.addText(e.title); t.font = Font.semiboldSystemFont(compact ? 12 : 13); t.textColor = TEXT; t.lineLimit = 1;
  const s = col.addText(e.allDay ? "Toute la journée" : fmtTime(e.start) + " – " + fmtTime(e.end));
  s.font = Font.systemFont(10.5); s.textColor = MUTED;
}

if (family === "accessoryInline") {
  const e = events[0];
  w.addText(e ? "📅 " + (e.allDay ? "" : fmtTime(e.start) + " ") + e.title : "📅 Rien de prévu");
} else if (family === "accessoryRectangular" || family === "accessoryCircular") {
  const e = events[0];
  const t = w.addText(e ? e.title : "Rien de prévu"); t.font = Font.boldSystemFont(14); t.lineLimit = 1;
  if (e) { const s = w.addText(dayLabel(e.start) + (e.allDay ? "" : " · " + fmtTime(e.start))); s.font = Font.systemFont(12); }
  if (events[1]) { const s2 = w.addText(events[1].title); s2.font = Font.systemFont(11); s2.lineLimit = 1; }
} else {
  w.setPadding(14, 14, 14, 14);
  const main = w.addStack();
  main.spacing = 14;

  // Bloc date
  const dateBlock = main.addStack(); dateBlock.layoutVertically();
  df.dateFormat = "EEEE"; const dn = dateBlock.addText(df.string(now).toUpperCase()); dn.font = Font.semiboldSystemFont(11); dn.textColor = ACCENT;
  const big = dateBlock.addText(String(now.getDate())); big.font = new Font("Georgia-Bold", family === "small" ? 34 : 42); big.textColor = TEXT;
  df.dateFormat = "MMMM yyyy"; const mo = dateBlock.addText(df.string(now)); mo.font = Font.systemFont(11); mo.textColor = MUTED;

  if (family === "large") {
    // Mini-calendrier du mois
    dateBlock.addSpacer(10);
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7; // semaine commençant le lundi
    const daysIn = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const busy = new Set(events.map((e) => key(e.start)));
    const hdr = dateBlock.addStack(); hdr.spacing = 2;
    ["L", "M", "M", "J", "V", "S", "D"].forEach((l) => { const c = hdr.addStack(); c.size = new Size(17, 14); const t = c.addText(l); t.font = Font.boldSystemFont(8); t.textColor = MUTED; });
    let day = 1 - offset;
    for (let r = 0; r < 6 && day <= daysIn; r++) {
      const row = dateBlock.addStack(); row.spacing = 2;
      for (let c = 0; c < 7; c++, day++) {
        const cell = row.addStack(); cell.size = new Size(17, 17); cell.cornerRadius = 8.5; cell.centerAlignContent();
        if (day >= 1 && day <= daysIn) {
          const isToday = day === now.getDate();
          if (isToday) cell.backgroundColor = ACCENT;
          const t = cell.addText(String(day)); t.font = isToday ? Font.boldSystemFont(8.5) : Font.systemFont(8.5);
          t.textColor = isToday ? Color.white() : busy.has(key(new Date(now.getFullYear(), now.getMonth(), day))) ? ACCENT : TEXT;
        }
      }
    }
  }

  if (family !== "small") main.addSpacer(2);
  const list = family === "small" ? w : main.addStack();
  if (family !== "small") { list.layoutVertically(); list.spacing = 6; } else w.addSpacer(6);

  const max = family === "small" ? 2 : family === "medium" ? 3 : 8;
  if (!events.length) {
    const t = list.addText("Rien de prévu"); t.font = Font.mediumSystemFont(13); t.textColor = MUTED;
  } else {
    let lastDay = null;
    events.slice(0, max).forEach((e) => {
      const dl = dayLabel(e.start);
      if (family !== "small" && dl !== lastDay) {
        const h = list.addText(dl.charAt(0).toUpperCase() + dl.slice(1)); h.font = Font.boldSystemFont(10); h.textColor = MUTED; lastDay = dl;
      }
      addEvent(list, e, family === "small");
      if (family === "small") w.addSpacer(4);
    });
  }
  w.addSpacer();
  if (family === "large" && !syncedAt) { const t = w.addText("Astuce : lancez « Eco Sync » pour ajouter les évènements du dashboard"); t.font = Font.systemFont(9); t.textColor = FAINT; }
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