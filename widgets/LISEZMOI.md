# Widgets iPhone (gratuits, avec Scriptable)

iOS ne permet pas aux applications web de créer des widgets. L'app gratuite **Scriptable** (App Store, par Simon B. Støvring) le permet : elle exécute de petits scripts JavaScript qui dessinent de vrais widgets iOS.

| Script | Rôle | Tailles |
|---|---|---|
| `Eco Installer.js` | Installe et met à jour les 4 scripts ci-dessous | — |
| `Eco Mot du jour.js` | Mot **en gras**, traduction, exemple | petite, moyenne, grande, écran verrouillé |
| `Eco Calendrier.js` | Date, mini-calendrier, prochains évènements (dashboard + Calendrier iOS) | petite, moyenne, grande, écran verrouillé |
| `Eco Résumé.js` | Mot du jour + agenda + révisions de langues + record de calcul | moyenne, grande |
| `Eco Sync.js` | (pas un widget) transfère vos données du dashboard vers les widgets | — |

## Installation (une fois, 2 minutes)

Le plus simple : ouvrez **https://kayummi-jpg.github.io/ecosysteme/widgets/** dans Safari sur l'iPhone (ou, dans l'app, Réglages → « Installer les widgets ») et suivez la page :

1. Installez **Scriptable** depuis l'App Store.
2. Touchez « Copier l'installateur ».
3. Dans Scriptable : **+** → collez → renommez le script « Eco Installer ».
4. Touchez **▶** : les 4 scripts s'installent tout seuls.

Pour mettre les widgets à jour plus tard, relancez « Eco Installer ».

*Pas besoin d'importer de fichier .js* : l'installateur télécharge lui-même les scripts depuis le site.

## Ajouter un widget sur l'écran d'accueil

Appui long sur l'écran d'accueil → **Modifier** → **Ajouter un widget** → **Scriptable** → choisissez la taille → touchez le widget → **Script** : choisissez « Eco Mot du jour » (ou autre). Le widget ouvre déjà la bonne page de l'app quand on le touche.

**Écran verrouillé** : appui long sur l'écran verrouillé → Personnaliser → Écran verrouillé → zone de widgets → Scriptable → choisissez le script.

## Synchroniser vos évènements et statistiques

Le mot du jour n'a besoin d'aucune synchro. Pour vos évènements, révisions et scores :

1. Dans l'app sur l'iPhone : **Réglages → « Copier les données pour les widgets »**.
2. Ouvrez Scriptable et lancez **Eco Sync**.

**Automatiser** (facultatif) : app **Raccourcis** → créez un raccourci « Exécuter le script Eco Sync » et placez-le sur l'écran d'accueil.

## En cas de problème

- Si un script rencontre une erreur, le widget affiche « Erreur du widget » et le message exact : faites une capture d'écran et donnez-la à Claude.
- Les widgets se rafraîchissent selon le rythme décidé par iOS (en général toutes les 15 à 30 minutes ; le mot du jour change juste après minuit).
- Sans connexion, le widget du mot utilise la dernière liste de mots téléchargée.
- L'adresse de l'app est écrite en haut de chaque script (`const APP_URL`) : à changer seulement si le site change d'adresse.
- Pour afficher un nouveau module dans « Eco Résumé », voir `docs/AJOUTER-UN-MODULE.md`.
