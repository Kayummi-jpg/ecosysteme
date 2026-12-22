// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: brown; icon-glyph: download;
/* =====================================================================
   Eco Installer — installe (ou met à jour) tous les widgets de l'Écosystème
   dans Scriptable, en les téléchargeant depuis votre site.
   Collez ce script une seule fois dans Scriptable, puis lancez-le (▶).
   Relancez-le après chaque mise à jour des widgets.
   ===================================================================== */
const BASE = "https://kayummi-jpg.github.io/ecosysteme/widgets/scriptable/";
const NAMES = ["Eco Mot du jour", "Eco Calendrier", "Eco Résumé", "Eco Fait du jour", "Eco Pays du jour", "Eco Révisions", "Eco Sync"];

// Les scripts sont enregistrés dans le même dossier que ce script (iCloud ou local)
let fm = FileManager.local();
try { const ic = FileManager.iCloud(); if (ic.isFileStoredIniCloud(module.filename)) fm = ic; } catch (e) {}
const dir = module.filename.substring(0, module.filename.lastIndexOf("/"));

const ok = [], ko = [];
for (const name of NAMES) {
  try {
    const req = new Request(BASE + encodeURIComponent(name) + ".js?t=" + Date.now());
    const code = await req.loadString();
    if (!req.response || req.response.statusCode !== 200 || code.indexOf("Scriptable") < 0) throw new Error("fichier introuvable (" + (req.response ? req.response.statusCode : "?") + ")");
    fm.writeString(fm.joinPath(dir, name + ".js"), code);
    ok.push(name);
  } catch (e) { ko.push(name + " : " + e.message); }
}

const a = new Alert();
a.title = ko.length ? "Installation incomplète" : "Widgets installés";
a.message = (ok.length ? "Installés : " + ok.join(", ") + "." : "") + (ko.length ? "\n\nÉchecs :\n" + ko.join("\n") + "\n\nVérifiez la connexion internet, puis relancez." : "\n\nAjoutez maintenant un widget Scriptable sur l'écran d'accueil et choisissez l'un de ces scripts.");
a.addAction("OK");
await a.present();
Script.complete();
