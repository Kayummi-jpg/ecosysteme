# Widgets iPhone (gratuits, avec Scriptable)

iOS ne permet pas aux applications web de créer des widgets. L'app gratuite **Scriptable** (App Store, par Simon B. Støvring) le permet : elle exécute de petits scripts JavaScript qui dessinent de vrais widgets iOS.

| Script | Rôle | Tailles |
|---|---|---|
| `Eco Installer.js` | Installe et met à jour les 7 scripts ci-dessous | — |
| `Eco Mot du jour.js` | Mot **en gras**, traduction, exemple | petite, moyenne, grande, écran verrouillé |
| `Eco Fait du jour.js` | L'anecdote du jour, la même que dans l'app | petite, moyenne, grande, écran verrouillé |
| `Eco Pays du jour.js` | Drapeau, capitale, population, langue, monnaie, voisins | petite, moyenne, grande, écran verrouillé |
| `Eco Révisions.js` | Nombre de cartes à réviser, module par module | petite, moyenne, grande, écran verrouillé |
| `Eco Calendrier.js` | Date, mini-calendrier, prochains évènements (dashboard + Calendrier iOS) | petite, moyenne, grande, écran verrouillé |
| `Eco Résumé.js` | Mot du jour + agenda + total des révisions + record de calcul | moyenne, grande |
| `Eco Sync.js` | (pas un widget) transfère vos données du dashboard vers les widgets | — |

## Installation (une fois, 2 minutes)

Le plus simple : ouvrez **https://kayummi-jpg.github.io/ecosysteme/widgets/** dans Safari sur l'iPhone (ou, dans l'app, Réglages → « Installer les widgets ») et suivez la page :

1. Installez **Scriptable** depuis l'App Store.
2. Touchez « Copier l'installateur ».
3. Dans Scriptable : **+** → collez → renommez le script « Eco Installer ».
4. Touchez **▶** : les 7 scripts s'installent tout seuls.

Pour mettre les widgets à jour plus tard, relancez « Eco Installer ». Si votre installateur date d'avant les widgets Fait, Pays et Révisions, recopiez-le d'abord depuis la page.

*Pas besoin d'importer de fichier .js* : l'installateur télécharge lui-même les scripts depuis le site.

## Ajouter un widget sur l'écran d'accueil

Appui long sur l'écran d'accueil → **Modifier** → **Ajouter un widget** → **Scriptable** → choisissez la taille → touchez le widget → **Script** : choisissez « Eco Mot du jour » (ou autre). Le widget ouvre déjà la bonne page de l'app quand on le touche.

**Écran verrouillé** : appui long sur l'écran verrouillé → Personnaliser → Écran verrouillé → zone de widgets → Scriptable → choisissez le script.

## Synchroniser vos évènements et statistiques

Le mot, le fait et le pays du jour n'ont besoin d'aucune synchro. Pour vos évènements, révisions et scores :

1. Dans l'app sur l'iPhone : **Réglages → « Copier les données pour les widgets »**.
2. Ouvrez Scriptable et lancez **Eco Sync**.

**Automatiser** (facultatif) : app **Raccourcis** → créez un raccourci « Exécuter le script Eco Sync » et placez-le sur l'écran d'accueil.

`Eco Révisions` reçoit aussi les échéances des 7 prochains jours : son compteur augmente donc tout seul. Il ne peut pas savoir ce que vous avez révisé après la dernière copie.

## En cas de problème

- Si un script rencontre une erreur, le widget affiche « Erreur du widget » et le message exact : faites une capture d'écran et donnez-la à Claude.
- Les widgets se rafraîchissent selon le rythme décidé par iOS (en général toutes les 15 à 30 minutes ; le mot du jour change juste après minuit).
- Sans connexion, le widget du mot utilise la dernière liste de mots téléchargée.
- L'adresse de l'app est écrite en haut de chaque script (`const APP_URL`) : à changer seulement si le site change d'adresse.
- Pour afficher un nouveau module dans « Eco Résumé », voir `docs/AJOUTER-UN-MODULE.md`.
