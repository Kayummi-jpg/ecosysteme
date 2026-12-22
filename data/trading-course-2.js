/* Bot de trading — compléments : 6 chapitres et 80 termes (ajoutés EN FIN : cartes et questions sont numérotées).
   Contenu pédagogique, sans recommandation d'investissement. */
(function () {
  const T = window.ECO_TRADING; if (!T) return;
  T.chapters.push(
  { id: 'stats', part: 'Approfondir', title: 'Les statistiques utiles', min: 12,
    body: `<p>Un backtest produit des nombres. Encore faut-il savoir s'ils veulent dire quelque chose.</p>
      <p><b>Moyenne et écart-type.</b> Le rendement moyen quotidien d'un actif est minuscule à côté de sa volatilité. Exemple : +0,05 % par jour en moyenne, avec un écart-type de 2 %. Le bruit est 40 fois plus grand que le signal : il faut beaucoup de données pour distinguer l'un de l'autre.</p>
      <p><b>Annualiser.</b> Si les rendements sont indépendants, la moyenne se multiplie par le temps, l'écart-type par sa <b>racine carrée</b>. 2 % par jour donnent 2 % × √365 ≈ 38 % par an pour un actif coté tous les jours, et 2 % × √252 ≈ 32 % en Bourse.</p>
      <p><b>Queues épaisses.</b> Les rendements réels ne suivent pas une loi normale : les chocs extrêmes sont bien plus fréquents. Le 19 octobre 1987, l'indice Dow Jones a perdu 22,6 % en une séance, un évènement pratiquement impossible sous une loi normale.</p>
      <p><b>Taille d'échantillon.</b> L'erreur sur une moyenne diminue comme 1/√n. Avec 20 trades, 60 % de réussite peut être pure chance : en jouant à pile ou face, on obtient au moins 12 succès sur 20 environ une fois sur quatre. Avec 1 000 trades, 60 % serait très improbable par hasard.</p>
      <p><b>Corrélation.</b> Elle va de −1 à +1 et mesure si deux actifs bougent ensemble. Elle n'est pas stable : en période de crise, beaucoup d'actifs chutent en même temps.</p>`,
    keys: ['Sur un jour, le bruit écrase le signal', 'La volatilité s\'annualise avec la racine du temps', 'Les chocs extrêmes sont plus fréquents que sous une loi normale', '20 trades ne prouvent rien'],
    quiz: [
      { q: 'Volatilité quotidienne de 1 % sur 252 jours de Bourse : combien par an, environ ?', o: ['2,5 %', '16 %', '100 %', '252 %'], a: 1, why: '1 % × √252 ≈ 15,9 %.' },
      { q: 'Une stratégie gagne 12 trades sur 20. Que conclure ?', o: ['Elle est rentable', 'Presque rien : le hasard suffit souvent à l\'expliquer', 'Elle gagnera 60 % du temps', 'Il faut doubler la mise'], a: 1, why: 'Au moins 12 sur 20 à pile ou face arrive environ une fois sur quatre.' },
      { q: 'Que signifie « queues épaisses » ?', o: ['Des frais élevés', 'Des évènements extrêmes plus fréquents que prévu', 'Un carnet d\'ordres rempli', 'Une tendance longue'], a: 1, why: 'Un modèle gaussien sous-estime les krachs.' },
      { q: 'Pour diviser par 2 l\'erreur sur une moyenne, il faut…', o: ['2 fois plus de données', '4 fois plus de données', '10 fois plus', 'Moins de données'], a: 1, why: 'L\'erreur décroît comme 1/√n.' },
    ] },
  { id: 'donnees', part: 'Approfondir', title: 'Des données propres', min: 10,
    body: `<p>« Garbage in, garbage out » : une stratégie testée sur des données fausses donne un résultat faux, souvent flatteur.</p>
      <p><b>Les pièges classiques</b> :</p>
      <ul><li><b>Trous</b> : une plateforme en panne, des bougies absentes. Il faut les repérer, pas les combler en silence.</li>
      <li><b>Doublons et bougie en cours</b> : la dernière bougie renvoyée par une API n'est en général <b>pas terminée</b>. L'utiliser revient à décider sur un prix provisoire.</li>
      <li><b>Fuseaux horaires</b> : stockez tout en <b>UTC</b>. Une heure de décalage crée un biais d'anticipation invisible.</li>
      <li><b>Divisions d'actions et dividendes</b> : sans <b>prix ajustés</b>, une division par 4 ressemble à une chute de 75 %.</li>
      <li><b>Biais du survivant</b> : tester sur les actions qui composent l'indice <i>aujourd'hui</i> exclut celles qui ont fait faillite.</li></ul>
      <pre><code>df = df[~df.index.duplicated()].sort_index()
df = df.iloc[:-1]                       # retire la bougie en cours
trous = df.index.to_series().diff().gt("1h")
print(trous.sum(), "trous dans les données")
assert (df["high"] &gt;= df["low"]).all()</code></pre>
      <p><b>Conservez les données brutes</b> telles que reçues, dans un dossier à part, et refaites le nettoyage par un script : vous pourrez toujours tout recalculer.</p>`,
    keys: ['Retirer la bougie non terminée', 'Tout stocker en UTC', 'Prix ajustés pour les actions', 'Garder les données brutes intactes'],
    quiz: [
      { q: 'Pourquoi supprimer la dernière bougie reçue ?', o: ['Elle est toujours fausse', 'Elle n\'est généralement pas terminée', 'Elle coûte cher', 'Pour gagner de la place'], a: 1, why: 'Son prix de clôture change encore.' },
      { q: 'Une action passe de 400 à 100 du jour au lendemain, sans nouvelle. Première hypothèse ?', o: ['Un krach', 'Une division d\'actions non ajustée', 'Un piratage', 'Un dividende'], a: 1, why: 'Une division par 4 multiplie le nombre d\'actions par 4, sans perte de valeur.' },
      { q: 'Qu\'est-ce que le biais du survivant ?', o: ['Ne tester que ce qui existe encore', 'Garder ses positions trop longtemps', 'Éviter les pertes', 'Trader trop souvent'], a: 0, why: 'Les entreprises disparues manquent, et les résultats sont embellis.' },
    ] },
  { id: 'portefeuille', part: 'Approfondir', title: 'Diversification et taille optimale', min: 10,
    body: `<p><b>Diversifier</b>, c'est réunir des actifs qui ne bougent pas exactement ensemble. Avec deux actifs de volatilité 20 % à parts égales : corrélation 1, le portefeuille reste à 20 % ; corrélation 0, il tombe à environ <b>14 %</b> ; corrélation −1, à 0 %.</p>
      <p><b>Attention à la fausse diversification</b> : dix cryptomonnaies très corrélées se comportent presque comme une seule. Dix stratégies de suivi de tendance aussi.</p>
      <p><b>Ajuster à la volatilité</b> : pour que chaque position pèse le même risque, on prend une taille <i>inversement proportionnelle</i> à la volatilité. Un actif deux fois plus agité reçoit deux fois moins de capital.</p>
      <p><b>Le critère de Kelly</b> donne la fraction du capital qui maximise la croissance à long terme quand on connaît <i>exactement</i> ses probabilités :</p>
      <div class="tr-formula">f = p − (1 − p) / b</div>
      <p>où <i>p</i> est la probabilité de gain et <i>b</i> le rapport gain/perte. Avec p = 55 % et b = 1, f = 10 %. En pratique, <i>p</i> et <i>b</i> sont estimés, donc faux : miser plus que Kelly réduit la croissance et peut ruiner. Beaucoup utilisent une petite fraction de Kelly, ou une règle simple comme 1 % de risque par trade.</p>
      <p><b>Rééquilibrer</b>, c'est revenir périodiquement aux proportions prévues. Cela contrôle le risque, mais chaque ajustement coûte des frais.</p>`,
    keys: ['La diversification marche si les actifs sont peu corrélés', 'Taille inversement proportionnelle à la volatilité', 'Kelly : f = p − (1−p)/b, un plafond théorique', 'Des probabilités estimées imposent la prudence'],
    quiz: [
      { q: 'Kelly avec p = 60 % et b = 1 ?', o: ['60 %', '20 %', '40 %', '6 %'], a: 1, why: '0,60 − 0,40 / 1 = 0,20.' },
      { q: 'Dix actifs corrélés à 0,95 : la diversification est…', o: ['Excellente', 'Faible', 'Parfaite', 'Impossible à mesurer'], a: 1, why: 'Ils montent et chutent presque ensemble.' },
      { q: 'Pourquoi éviter le plein Kelly en pratique ?', o: ['C\'est interdit', 'Les probabilités estimées sont incertaines', 'C\'est trop lent', 'Les frais sont nuls'], a: 1, why: 'Surestimer p conduit à miser trop, avec des pertes sévères.' },
    ] },
  { id: 'montecarlo', part: 'Approfondir', title: 'Tester la solidité d\'un résultat', min: 10,
    body: `<p>Un backtest montre <b>un seul</b> chemin : l'histoire telle qu'elle s'est produite. Pour juger de la solidité, on l'agite.</p>
      <p><b>1. Mélanger les trades (Monte-Carlo).</b> On tire au hasard l'ordre des trades un millier de fois. Le gain total change peu, mais le <b>drawdown</b> varie beaucoup. Si 5 % des tirages dépassent −45 % alors que le backtest affichait −20 %, préparez-vous à −45 %.</p>
      <pre><code>import numpy as np
rng = np.random.default_rng(0)
pires = []
for _ in range(1000):
    t = rng.choice(rendements, size=len(rendements), replace=True)
    capital = np.cumprod(1 + t)
    pires.append((capital / np.maximum.accumulate(capital) - 1).min())
print("Drawdown dépassé dans 5 % des cas :", np.quantile(pires, 0.05))</code></pre>
      <p><b>2. Bouger les paramètres.</b> Si SMA 20/50 gagne mais que 19/50 et 21/50 perdent, vous avez trouvé un accident. Cherchez un <b>plateau</b>, pas un pic.</p>
      <p><b>3. Dégrader les conditions.</b> Doublez les frais, exécutez une bougie plus tard. Une stratégie saine s'affaiblit ; une stratégie fragile s'effondre.</p>
      <p><b>4. Compter ses essais.</b> En testant 100 stratégies sans aucune valeur au seuil de 5 %, on en trouve environ <b>5</b> « significatives » par hasard. Notez combien de variantes vous avez essayées.</p>`,
    keys: ['Un backtest n\'est qu\'un scénario parmi d\'autres', 'Monte-Carlo révèle les drawdowns possibles', 'Un plateau de paramètres vaut mieux qu\'un pic', 'Plus on teste, plus on trouve de faux positifs'],
    quiz: [
      { q: '200 stratégies sans valeur testées au seuil de 5 % : combien semblent gagnantes ?', o: ['0', 'Environ 10', 'Environ 100', '200'], a: 1, why: '200 × 5 % = 10 faux positifs attendus.' },
      { q: 'Quel signe montre une stratégie robuste ?', o: ['Un seul réglage gagne', 'Les réglages voisins donnent des résultats proches', 'Aucun trade perdant', 'Un gain énorme en 2021'], a: 1, why: 'Un plateau suggère un phénomène réel plutôt qu\'un accident.' },
      { q: 'Que fait surtout varier le mélange des trades ?', o: ['Les frais', 'Le drawdown maximal', 'Le nombre de trades', 'Le prix d\'achat'], a: 1, why: 'L\'ordre des pertes change la profondeur du creux.' },
    ] },
  { id: 'exploitation', part: 'Approfondir', title: 'Faire tourner un bot sans surprise', min: 11,
    body: `<p>Un script qui marche une fois n'est pas un service qui tourne des mois. Les ennuis viennent rarement de la stratégie, et souvent de l'exploitation.</p>
      <ul><li><b>Redémarrage</b> : au lancement, le bot relit ses positions et ordres ouverts <b>sur la plateforme</b>, qui fait foi, et les compare à son propre état.</li>
      <li><b>Idempotence</b> : si la réponse à un ordre se perd, le renvoyer peut acheter deux fois. On joint un <b>identifiant client unique</b> à chaque ordre, et on vérifie avant de réessayer.</li>
      <li><b>Nouvelles tentatives</b> : attente croissante (1 s, 2 s, 4 s…) et nombre d'essais limité.</li>
      <li><b>Battement de cœur</b> : un message régulier « je suis vivant ». C'est son <b>absence</b> qui doit alerter.</li>
      <li><b>Arrêt d'urgence</b> : perte journalière maximale, nombre d'ordres maximal par heure, commande manuelle.</li></ul>
      <p><b>Où l'héberger ?</b> Un PC portable se met en veille et perd le Wi-Fi. Pour débuter en papier, c'est suffisant. Ensuite : petit serveur ou mini-ordinateur dédié, horloge synchronisée, clés API <b>sans droit de retrait</b> et restreintes à l'adresse IP si possible.</p>
      <p><b>Un exemple célèbre</b> : en août 2012, un déploiement raté chez <b>Knight Capital</b> a envoyé des ordres erronés pendant environ 45 minutes, pour une perte d'environ 440 millions de dollars. Un arrêt d'urgence efficace aurait changé l'histoire.</p>`,
    keys: ['La plateforme fait foi sur les positions', 'Identifiant unique par ordre contre les doublons', 'Alerter sur l\'absence de signal', 'Limites et arrêt d\'urgence indépendants de la stratégie'],
    quiz: [
      { q: 'Un ordre part, la connexion coupe avant la réponse. Que faire ?', o: ['Renvoyer aussitôt', 'Vérifier l\'état de l\'ordre avec son identifiant', 'Supprimer le journal', 'Doubler la taille'], a: 1, why: 'L\'ordre a peut-être été accepté : le renvoyer ferait un doublon.' },
      { q: 'Quel droit ne jamais donner à la clé API d\'un bot ?', o: ['Lecture', 'Retrait', 'Trading', 'Historique'], a: 1, why: 'Une clé volée ne doit pas permettre de vider le compte.' },
      { q: 'Qu\'est-ce qu\'un heartbeat ?', o: ['Un indicateur technique', 'Un signal régulier prouvant que le bot tourne', 'Un ordre au marché', 'Une moyenne mobile'], a: 1, why: 'Son absence déclenche l\'alerte.' },
    ] },
  { id: 'histoire-krachs', part: 'Approfondir', title: 'Ce que les krachs enseignent', min: 9,
    body: `<p>L'histoire ne se répète pas à l'identique, mais elle montre ce qu'un backtest trop court ignore.</p>
      <ul><li><b>Tulipes (1637)</b> : effondrement des contrats sur les bulbes aux Pays-Bas, souvent cité comme première bulle spéculative ; les historiens nuancent aujourd'hui son impact économique.</li>
      <li><b>1929</b> : le Dow Jones perd près de 90 % entre son sommet de 1929 et son creux de 1932. Il ne retrouve son niveau qu'en 1954. Le <b>levier</b> des particuliers a aggravé la chute.</li>
      <li><b>1987</b> : −22,6 % en un jour. Des ventes automatiques d'« assurance de portefeuille » ont amplifié la baisse : les programmes peuvent se nourrir les uns les autres.</li>
      <li><b>LTCM (1998)</b> : un fonds conseillé par deux lauréats du prix d'économie s'effondre, avec un levier énorme et des modèles qui supposaient des écarts « normaux ».</li>
      <li><b>2008</b> : des actifs réputés indépendants chutent ensemble ; la liquidité disparaît.</li>
      <li><b>Flash crash (6 mai 2010)</b> : le Dow Jones plonge d'environ 9 % puis se redresse en quelques dizaines de minutes.</li>
      <li><b>FTX (novembre 2022)</b> : une grande plateforme crypto fait faillite. Le risque n'était pas le marché, mais <b>l'intermédiaire</b>.</li></ul>
      <p><b>Leçons pour un bot</b> : tester sur des périodes de crise ; éviter le levier ; supposer qu'un stop peut s'exécuter bien plus bas que prévu ; ne pas laisser tout son capital sur une seule plateforme.</p>`,
    keys: ['Le levier transforme une baisse en ruine', 'En crise, les corrélations montent et la liquidité disparaît', 'Les algorithmes peuvent amplifier une chute', 'La plateforme elle-même est un risque'],
    quiz: [
      { q: 'Quel risque illustre surtout la faillite de FTX ?', o: ['Le risque de change', 'Le risque de contrepartie (la plateforme)', 'Le slippage', 'Le surapprentissage'], a: 1, why: 'Les fonds déposés chez un intermédiaire dépendent de sa solidité.' },
      { q: 'Une perte de 90 % exige quel gain pour revenir au départ ?', o: ['90 %', '190 %', '900 %', '100 %'], a: 2, why: '1 / (1 − 0,9) − 1 = 9, soit +900 %.' },
      { q: 'Que se passe-t-il souvent avec les corrélations en crise ?', o: ['Elles tombent à zéro', 'Elles augmentent', 'Elles s\'inversent toujours', 'Rien'], a: 1, why: 'La diversification protège moins au pire moment.' },
    ] },
  );
  T.glossary.push(
    ['Alpha', 'Part de la performance qui ne s\'explique pas par le marché.'], ['Arbitrage', 'Exploiter un écart de prix d\'un même actif entre deux marchés.'], ['ATH', 'All-Time High : plus haut historique.'], ['Autocorrélation', 'Lien entre un rendement et ceux qui le précèdent.'], ['Backoff exponentiel', 'Attendre de plus en plus longtemps entre deux tentatives.'],
    ['Bandes de Bollinger', 'Moyenne mobile encadrée de deux bandes à quelques écarts-types (souvent 2).'], ['Benchmark', 'Référence à battre, par exemple le buy and hold.'], ['Beta', 'Sensibilité d\'un actif aux mouvements du marché.'], ['Biais du survivant', 'Ne tester que les actifs qui existent encore.'], ['Biais de confirmation', 'Ne retenir que ce qui confirme ce que l\'on croit.'],
    ['Blockchain', 'Registre partagé et chaîné où sont inscrites les transactions.'], ['Bootstrap', 'Rééchantillonner ses données au hasard pour estimer l\'incertitude.'], ['Breakout', 'Sortie du prix hors d\'une zone de support ou de résistance.'], ['Bull / bear market', 'Marché durablement haussier / baissier.'], ['Calmar (ratio)', 'Rendement annualisé divisé par le drawdown maximal.'],
    ['Capitalisation', 'Prix d\'un actif multiplié par la quantité en circulation.'], ['CFD', 'Contrat sur la différence : dérivé à effet de levier, très risqué pour les particuliers.'], ['Cointégration', 'Deux prix dont l\'écart reste stable dans le temps.'], ['Contrepartie (risque de)', 'Risque que l\'intermédiaire ou l\'autre partie fasse défaut.'], ['Corrélation', 'Mesure, de −1 à +1, du mouvement commun de deux séries.'],
    ['Cron', 'Outil qui lance une tâche à heure fixe.'], ['Day trading', 'Ouvrir et fermer ses positions dans la même journée.'], ['Dérivé', 'Produit dont la valeur dépend d\'un autre actif.'], ['Dividende', 'Part du bénéfice versée aux actionnaires.'], ['Écart-type', 'Mesure de dispersion autour de la moyenne ; base de la volatilité.'],
    ['ETF', 'Fonds coté en Bourse, qui suit le plus souvent un indice.'], ['Exposition', 'Part du capital réellement investie.'], ['Facteur de Kelly', 'Fraction théorique du capital à miser : p − (1 − p) / b.'], ['Faux positif', 'Stratégie sans valeur qui semble gagner par hasard.'], ['Fill', 'Exécution (totale ou partielle) d\'un ordre.'],
    ['Flash crash', 'Chute brutale puis rebond en quelques minutes.'], ['FOMO', 'Peur de rater une hausse, qui pousse à acheter trop tard.'], ['Funding rate', 'Paiement périodique entre acheteurs et vendeurs de contrats perpétuels.'], ['Futures', 'Contrat d\'achat ou de vente à une date et un prix fixés.'], ['Heartbeat', 'Signal régulier qui prouve que le bot fonctionne.'],
    ['Idempotence', 'Répéter une opération sans en doubler l\'effet.'], ['Iceberg (ordre)', 'Gros ordre dont une petite partie seulement est visible.'], ['Indice', 'Panier d\'actifs mesurant un marché (CAC 40, S&P 500).'], ['Intérêts composés', 'Gains qui produisent à leur tour des gains.'], ['JSON', 'Format de texte structuré utilisé par la plupart des API.'],
    ['Latence', 'Délai entre la décision et l\'exécution.'], ['Lot', 'Quantité minimale ou standard d\'un ordre.'], ['Marge', 'Dépôt de garantie exigé pour une position à levier.'], ['Market maker', 'Acteur qui propose en continu un prix d\'achat et de vente.'], ['Martingale', 'Doubler la mise après chaque perte : mène tôt ou tard à la ruine.'],
    ['Médiane', 'Valeur qui partage les données en deux moitiés égales.'], ['Momentum', 'Tendance des actifs récemment gagnants à continuer quelque temps.'], ['Monte-Carlo', 'Simuler des milliers de scénarios aléatoires.'], ['Notionnel', 'Valeur totale d\'une position, levier compris.'], ['OCO', 'One Cancels the Other : deux ordres liés, l\'un annule l\'autre.'],
    ['Option', 'Droit, sans obligation, d\'acheter ou de vendre à un prix fixé.'], ['Pairs trading', 'Parier sur le retour à la normale de l\'écart entre deux actifs liés.'], ['Perpétuel', 'Contrat à terme sans échéance, courant en crypto.'], ['Pip', 'Plus petite variation usuelle d\'un taux de change (souvent 0,0001).'], ['Point de base', 'Un centième de pour cent (0,01 %).'],
    ['Portefeuille (wallet)', 'Outil qui garde les clés donnant accès à des cryptomonnaies.'], ['p-value', 'Probabilité d\'observer un résultat au moins aussi marqué si seul le hasard joue.'], ['Quantile', 'Seuil sous lequel se trouve une proportion donnée des valeurs.'], ['Range', 'Marché qui oscille sans tendance entre deux niveaux.'], ['Rééquilibrage', 'Revenir périodiquement aux proportions prévues.'],
    ['Régime de marché', 'Période au comportement homogène : calme, agitée, en tendance…'], ['Rendement logarithmique', 'ln(prix du jour / prix de la veille) : il s\'additionne dans le temps.'], ['Résistance', 'Zone de prix où les vendeurs ont souvent repris la main.'], ['Retour à la moyenne', 'Hypothèse qu\'un prix écarté revient vers son niveau habituel.'], ['Ruine (risque de)', 'Probabilité de perdre assez pour ne plus pouvoir continuer.'],
    ['Scalping', 'Très nombreux trades visant de minuscules gains, très sensibles aux frais.'], ['Stockage à froid (cold storage)', 'Conservation de clés crypto hors ligne.'], ['Sortino (ratio)', 'Variante du Sharpe qui ne pénalise que la volatilité à la baisse.'], ['Spot', 'Achat ou vente immédiat de l\'actif lui-même.'], ['Stablecoin', 'Jeton visant une valeur stable, souvent un dollar ; le risque n\'est pas nul.'],
    ['Support', 'Zone de prix où les acheteurs ont souvent repris la main.'], ['Swing trading', 'Positions gardées de quelques jours à quelques semaines.'], ['Tick', 'Plus petit pas de prix possible sur un marché.'], ['Trailing stop', 'Stop qui suit le prix quand il évolue favorablement.'], ['UTC', 'Heure de référence mondiale, à utiliser pour toutes les données.'],
    ['VaR', 'Value at Risk : perte qui ne devrait être dépassée que dans un faible pourcentage des cas.'], ['VWAP', 'Prix moyen pondéré par les volumes.'], ['Webhook', 'Appel automatique envoyé à votre programme lorsqu\'un évènement survient.'], ['WebSocket', 'Connexion permanente qui reçoit les prix en direct.'], ['Z-score', 'Écart à la moyenne, exprimé en nombre d\'écarts-types.'],
  );
})();
