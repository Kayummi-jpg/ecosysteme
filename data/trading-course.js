/* Parcours « Bot de trading » pour débutant complet — contenu pédagogique uniquement, pas de conseil en investissement.
   Format : chapitres { id (fixe), title, part, min, body (HTML), keys[], quiz[{q,o[],a,why}] }
   Ajouter les nouveaux chapitres en FIN de liste (la progression est suivie par id). */
window.ECO_TRADING = window.ECO_TRADING || {};
window.ECO_TRADING.chapters = [
  { id: 'bases', part: 'Comprendre', title: 'Un bot de trading, c\'est quoi ?', min: 8,
    body: `<p>Un <b>bot de trading</b> est un programme qui applique <b>automatiquement</b> des règles d'achat et de vente que <i>vous</i> avez définies. Il ne « devine » rien : il exécute une stratégie, sans fatigue ni émotion, 24 h/24 si besoin.</p>
      <p>Un bot se compose toujours des mêmes briques :</p>
      <ol><li><b>Données</b> : il récupère les prix (en direct ou historiques).</li>
      <li><b>Stratégie</b> : il calcule un signal (« acheter », « vendre », « ne rien faire »).</li>
      <li><b>Gestion du risque</b> : il décide <i>combien</i> engager et où couper les pertes.</li>
      <li><b>Exécution</b> : il envoie les ordres à une plateforme via son <b>API</b>.</li>
      <li><b>Suivi</b> : il enregistre tout (journal, positions, résultats) et vous alerte.</li></ol>
      <p><b>Ce qu'un bot n'est pas</b> : une machine à argent. Il automatise une stratégie ; si la stratégie perd de l'argent, il perd de l'argent… plus vite et plus régulièrement. Les régulateurs européens imposent d'ailleurs aux courtiers d'afficher la proportion de clients particuliers qui perdent de l'argent sur les CFD : elle se situe le plus souvent entre <b>70 et 90 %</b>.</p>
      <p><b>Objectif réaliste pour ce projet</b> : comprendre les marchés, apprendre à programmer et à tester rigoureusement une idée, puis la faire tourner en « papier » (argent fictif) avant d'engager, éventuellement, une petite somme que vous acceptez de perdre. Le vrai gain, au début, c'est la compétence.</p>
      <div class="tr-note"><b>Règle d'or du parcours :</b> on ne met jamais d'argent réel dans un bot qui n'a pas été backtesté, puis testé en paper trading pendant plusieurs semaines.</div>`,
    keys: ['Un bot exécute des règles : données → signal → risque → ordre → suivi', 'Il automatise une stratégie, il ne crée pas d\'avantage par lui-même', 'Toujours : backtest, puis paper trading, puis petites sommes'],
    quiz: [
      { q: 'Que fait fondamentalement un bot de trading ?', o: ['Il prédit l\'avenir grâce à l\'IA', 'Il applique automatiquement des règles définies', 'Il garantit un rendement', 'Il copie les meilleurs traders'], a: 1, why: 'Un bot ne fait qu\'exécuter une stratégie ; sa qualité dépend entièrement de cette stratégie.' },
      { q: 'Quelle est la bonne séquence avant de risquer de l\'argent réel ?', o: ['Paper trading puis backtest', 'Backtest puis paper trading', 'Directement en réel avec peu d\'argent', 'Aucune, le bot apprend tout seul'], a: 1, why: 'Le backtest élimine les mauvaises idées à moindre coût, le paper trading vérifie le comportement en conditions réelles.' },
      { q: 'Quelle brique décide de la taille d\'une position ?', o: ['Les données', 'La stratégie', 'La gestion du risque', 'Le journal'], a: 2, why: 'La stratégie dit quoi faire, la gestion du risque dit combien.' },
    ] },
  { id: 'marches', part: 'Comprendre', title: 'Marchés, plateformes et carnet d\'ordres', min: 10,
    body: `<p><b>Ce qu'on peut trader</b> : des <b>actions</b> (parts d'entreprises), des <b>ETF</b> (paniers d'actifs cotés), des <b>cryptomonnaies</b>, des <b>devises</b> (forex, par paires comme EUR/USD), des <b>matières premières</b> et des <b>produits dérivés</b> (futures, options, CFD), dont la valeur dépend d'un autre actif.</p>
      <p><b>Où</b> : une <b>bourse</b> (ou <i>exchange</i> pour la crypto) organise la rencontre des acheteurs et des vendeurs ; un <b>courtier</b> (<i>broker</i>) vous donne accès aux marchés. Pour un bot, la question clé est : la plateforme propose-t-elle une <b>API</b> documentée, un <b>environnement de test</b> et des frais raisonnables ? Les plateformes crypto sont souvent choisies pour débuter : marché ouvert en continu, API simples, petites sommes possibles.</p>
      <p><b>Le carnet d'ordres</b> (<i>order book</i>) liste les offres en attente :</p>
      <ul><li>le <b>bid</b> : le meilleur prix auquel quelqu'un veut acheter ;</li>
      <li>l'<b>ask</b> : le meilleur prix auquel quelqu'un veut vendre ;</li>
      <li>le <b>spread</b> : l'écart entre les deux. Acheter puis revendre immédiatement fait perdre ce spread.</li></ul>
      <p>La <b>liquidité</b> mesure la facilité d'échanger sans faire bouger le prix. Sur un actif peu liquide, un gros ordre « mange » plusieurs niveaux du carnet et obtient un prix moyen moins bon : c'est un coût caché. Un bon réflexe de débutant : ne trader que des actifs très liquides (BTC/USDT, grands indices, grandes actions).</p>
      <p><b>Long et short</b> : être <b>long</b>, c'est acheter en espérant une hausse ; être <b>short</b>, c'est parier sur une baisse (vendre un actif emprunté pour le racheter moins cher). Le short et l'<b>effet de levier</b> peuvent faire perdre plus que la mise : on les laisse de côté pour un premier bot.</p>`,
    keys: ['Bid = meilleur acheteur, ask = meilleur vendeur, spread = écart', 'Liquidité forte = coûts cachés faibles', 'Pour un premier bot : actif liquide, plateforme avec API et testnet, ni levier ni short'],
    quiz: [
      { q: 'Le bid est à 100,00 et l\'ask à 100,10. Quel est le spread ?', o: ['0,10', '100,05', '200,10', '0,01 %'], a: 0, why: 'Spread = ask − bid = 0,10 (soit 0,1 % du prix).' },
      { q: 'Que signifie « être short » ?', o: ['Avoir peu d\'argent', 'Parier sur une baisse', 'Faire un trade très court', 'Vendre ses gains'], a: 1, why: 'On vend un actif emprunté en espérant le racheter moins cher.' },
      { q: 'Pourquoi préférer un actif liquide ?', o: ['Il monte plus souvent', 'Les coûts d\'exécution sont plus faibles', 'Il n\'a pas de frais', 'Il est moins taxé'], a: 1, why: 'Spread étroit et carnet profond : vos ordres font peu bouger le prix.' },
    ] },
  { id: 'ordres', part: 'Comprendre', title: 'Les types d\'ordres et les frais', min: 9,
    body: `<p><b>Ordre au marché</b> (<i>market</i>) : « achète tout de suite, au prix disponible ». Exécution garantie, prix non garanti.</p>
      <p><b>Ordre à cours limité</b> (<i>limit</i>) : « achète seulement à 100 ou moins ». Prix garanti, exécution non garantie (l'ordre peut ne jamais être rempli, ou seulement en partie).</p>
      <p><b>Ordre stop</b> (<i>stop-loss</i>) : se déclenche quand le prix franchit un seuil, en général pour couper une perte. Attention : un stop « market » peut être exécuté bien plus bas que prévu lors d'un krach (<i>gap</i>). Le <b>stop-limit</b> fixe un prix limite, au risque de ne pas être exécuté du tout.</p>
      <p><b>Take-profit</b> : ordre qui encaisse le gain à un niveau fixé à l'avance.</p>
      <p><b>Frais maker / taker</b> : un ordre limite qui attend dans le carnet <i>apporte</i> de la liquidité (maker, frais plus bas) ; un ordre au marché en <i>retire</i> (taker, frais plus élevés). Sur une plateforme crypto, pour un petit compte, comptez d'environ <b>0,1 %</b> à <b>0,8 %</b> par ordre selon la plateforme.</p>
      <p><b>Glissement</b> (<i>slippage</i>) : différence entre le prix attendu et le prix obtenu. Il vient du spread, de la vitesse du marché et de la taille de votre ordre.</p>
      <div class="tr-note"><b>Le calcul qui change tout :</b> avec 0,1 % de frais par ordre et 0,05 % de slippage, un aller-retour coûte environ 0,3 %. Une stratégie qui fait 200 allers-retours par an paie ~60 % de son capital en coûts ! Moins un bot trade, plus il a de chances de survivre aux frais.</div>`,
    keys: ['Market = exécution garantie ; limit = prix garanti', 'Stop-loss pour couper les pertes (attention aux gaps)', 'Frais + slippage : au moins 0,2 % par aller-retour, parfois plus de 1 % : la fréquence de trading coûte cher'],
    quiz: [
      { q: 'Quel ordre garantit le prix mais pas l\'exécution ?', o: ['Market', 'Limit', 'Stop market', 'Aucun'], a: 1, why: 'Un ordre limite ne s\'exécute qu\'au prix demandé ou mieux.' },
      { q: 'Pourquoi les frais « maker » sont-ils souvent plus bas ?', o: ['Parce que l\'ordre est plus petit', 'Parce que l\'ordre apporte de la liquidité au carnet', 'Parce que c\'est la nuit', 'Parce que l\'ordre est au marché'], a: 1, why: 'La plateforme récompense ceux qui alimentent le carnet d\'ordres.' },
      { q: '200 allers-retours à 0,3 % de coût chacun coûtent environ…', o: ['0,6 % du capital', '6 %', '60 %', '600 %'], a: 2, why: '200 × 0,3 % = 60 % : les coûts peuvent à eux seuls ruiner une stratégie.' },
    ] },
  { id: 'bougies', part: 'Comprendre', title: 'Lire un graphique : bougies et rendements', min: 8,
    body: `<p>Les prix sont résumés en <b>bougies</b> (<i>candles</i>) sur une période fixe, le <b>timeframe</b> : 1 minute, 1 heure, 1 jour… Chaque bougie contient cinq valeurs, notées <b>OHLCV</b> :</p>
      <ul><li><b>O</b>pen : prix d'ouverture de la période ;</li><li><b>H</b>igh : plus haut ;</li><li><b>L</b>ow : plus bas ;</li><li><b>C</b>lose : prix de clôture ;</li><li><b>V</b>olume : quantité échangée.</li></ul>
      <p>Une bougie est verte (ou blanche) si la clôture est au-dessus de l'ouverture, rouge sinon. Les « mèches » montrent jusqu'où le prix est allé.</p>
      <p><b>Rendement</b> : pour comparer des actifs, on regarde les variations en pourcentage, pas les prix. Rendement d'un jour = (C<sub>aujourd'hui</sub> / C<sub>hier</sub>) − 1. Les pourcentages ne s'additionnent pas : +10 % puis −10 % donne 1,1 × 0,9 = 0,99, soit <b>−1 %</b>.</p>
      <p><b>Volatilité</b> : l'amplitude habituelle des variations, mesurée par l'écart-type des rendements. Le bitcoin a souvent une volatilité annuelle de 50 à 80 %, un grand indice d'actions plutôt 15 à 20 %. Plus c'est volatil, plus les gains <i>et</i> les pertes sont grands, et plus les positions doivent être petites.</p>
      <p><b>Choisir un timeframe</b> : plus il est court, plus il y a de bruit, de trades et de frais. Pour un premier bot, des bougies de 4 h ou 1 jour sont bien plus raisonnables que la minute.</p>`,
    keys: ['OHLCV : open, high, low, close, volume', '+10 % puis −10 % = −1 % : les rendements se composent', 'Volatilité = amplitude typique des variations', 'Débuter avec des bougies 4 h ou 1 jour'],
    quiz: [
      { q: 'Que signifie le « C » de OHLCV ?', o: ['Change', 'Close', 'Cost', 'Candle'], a: 1, why: 'Le prix de clôture de la période.' },
      { q: 'Un actif fait +50 % puis −50 %. Résultat ?', o: ['0 %', '−25 %', '+25 %', '−50 %'], a: 1, why: '1,5 × 0,5 = 0,75, soit −25 %.' },
      { q: 'Pourquoi éviter les bougies d\'une minute au début ?', o: ['Elles sont payantes', 'Trop de bruit, de trades et de frais', 'Elles n\'existent pas en crypto', 'Elles sont interdites aux particuliers'], a: 1, why: 'Plus le timeframe est court, plus le hasard domine et plus les coûts s\'accumulent.' },
    ] },
  { id: 'indicateurs', part: 'Stratégie', title: 'Les indicateurs techniques', min: 12,
    body: `<p>Un <b>indicateur</b> est un calcul fait à partir des prix passés. Il ne contient aucune information nouvelle : il résume. Les plus courants :</p>
      <ul>
      <li><b>Moyenne mobile simple (SMA)</b> : moyenne des N dernières clôtures. Elle lisse le bruit mais réagit avec retard. SMA(20) = somme des 20 dernières clôtures / 20.</li>
      <li><b>Moyenne mobile exponentielle (EMA)</b> : donne plus de poids aux prix récents, donc réagit plus vite.</li>
      <li><b>RSI</b> (indice de force relative, 0 à 100) : compare l'ampleur des hausses et des baisses récentes. Au-dessus de 70, on parle de « surachat » ; sous 30, de « survente ». Dans une forte tendance, il peut rester extrême longtemps.</li>
      <li><b>MACD</b> : différence entre deux EMA (souvent 12 et 26), comparée à sa propre moyenne (9). Sert à repérer les changements de dynamique.</li>
      <li><b>Bandes de Bollinger</b> : une SMA(20) entourée de deux bandes à ± 2 écarts-types. Les bandes s'écartent quand la volatilité augmente.</li>
      <li><b>ATR</b> (<i>Average True Range</i>) : l'amplitude moyenne d'une bougie. Très utile pour placer un stop proportionnel à la volatilité (par ex. 2 × ATR sous le prix d'entrée).</li>
      </ul>
      <p><b>Le piège</b> : il existe des centaines d'indicateurs, et combiner beaucoup d'entre eux donne presque toujours un excellent backtest… et de mauvais résultats réels (voir le chapitre sur le surapprentissage). Un bon bot utilise peu d'indicateurs, bien compris.</p>
      <pre><code>import pandas as pd
df["sma_fast"] = df["close"].rolling(20).mean()
df["sma_slow"] = df["close"].rolling(50).mean()
df["ema_20"]   = df["close"].ewm(span=20, adjust=False).mean()</code></pre>`,
    keys: ['Un indicateur résume le passé, il ne prédit rien', 'SMA lente et lisse, EMA plus réactive', 'RSI : 70 surachat / 30 survente', 'ATR pour dimensionner stops et positions', 'Peu d\'indicateurs, bien compris'],
    quiz: [
      { q: 'Quel est le principal défaut d\'une moyenne mobile ?', o: ['Elle est trop volatile', 'Elle réagit avec retard', 'Elle ne marche pas en crypto', 'Elle est imprévisible'], a: 1, why: 'Elle moyenne le passé : plus N est grand, plus le retard est important.' },
      { q: 'Un RSI à 80 indique classiquement…', o: ['Une survente', 'Un surachat', 'Une faible volatilité', 'Un volume nul'], a: 1, why: 'Au-dessus de 70, on parle de surachat — ce qui n\'implique pas forcément une baisse.' },
      { q: 'Quel indicateur mesure l\'amplitude moyenne des bougies ?', o: ['RSI', 'MACD', 'ATR', 'SMA'], a: 2, why: 'L\'Average True Range sert à adapter les stops à la volatilité.' },
    ] },
  { id: 'strategies', part: 'Stratégie', title: 'Familles de stratégies et notion d\'avantage', min: 12,
    body: `<p>Une stratégie n'a de sens que si elle a un <b>avantage</b> (<i>edge</i>) : une raison de gagner plus qu'elle ne perd, <b>après frais</b>. Les grandes familles :</p>
      <ul>
      <li><b>Suivi de tendance</b> (<i>trend following</i>) : acheter ce qui monte, en pariant que la tendance continue. Exemple : croisement de moyennes mobiles (SMA 20 passe au-dessus de SMA 50 → achat). Peu de trades gagnants, mais de gros gains quand une tendance dure.</li>
      <li><b>Retour à la moyenne</b> (<i>mean reversion</i>) : acheter après une baisse excessive en pariant sur un rebond (RSI &lt; 30, prix sous la bande de Bollinger basse). Beaucoup de petits gains, quelques grosses pertes quand la baisse continue.</li>
      <li><b>Cassure</b> (<i>breakout</i>) : entrer quand le prix sort d'une zone (plus haut des 20 derniers jours, par ex.).</li>
      <li><b>DCA et grid</b> : acheter régulièrement une somme fixe (DCA), ou placer une grille d'ordres d'achat et de vente à intervalles réguliers (grid). Simples à automatiser ; le grid souffre beaucoup des fortes tendances baissières.</li>
      <li><b>Arbitrage et market making</b> : exploiter des écarts de prix entre plateformes ou fournir de la liquidité. Domaine des professionnels équipés : hors de portée d'un débutant.</li>
      </ul>
      <p><b>L'espérance mathématique</b> d'un trade résume tout :</p>
      <div class="tr-formula">E = p × G − (1 − p) × P − coûts</div>
      <p>où p est la probabilité de gagner, G le gain moyen, P la perte moyenne. Une stratégie qui gagne 35 % du temps avec un gain moyen de 3 % et une perte moyenne de 1 % a une espérance de 0,35 × 3 − 0,65 × 1 = <b>+0,40 %</b> par trade (avant coûts). Un taux de réussite élevé ne veut rien dire tout seul !</p>`,
    keys: ['Tendance, retour à la moyenne, cassure, DCA/grid', 'Sans avantage après frais, aucune stratégie ne gagne durablement', 'Espérance = p × G − (1 − p) × P − coûts', 'Le taux de réussite seul ne veut rien dire'],
    quiz: [
      { q: 'Une stratégie gagne 80 % du temps (+1 % en moyenne) et perd 20 % du temps (−5 %). Espérance ?', o: ['+0,8 %', '−0,2 %', '+0,2 %', '+4 %'], a: 1, why: '0,8 × 1 − 0,2 × 5 = 0,8 − 1 = −0,2 % : elle perd de l\'argent malgré 80 % de réussite.' },
      { q: 'Un croisement de moyennes mobiles est typiquement une stratégie…', o: ['De retour à la moyenne', 'De suivi de tendance', 'D\'arbitrage', 'De market making'], a: 1, why: 'Elle achète quand la tendance de court terme passe au-dessus de celle de long terme.' },
      { q: 'Quand une stratégie de grid souffre-t-elle le plus ?', o: ['Marché qui oscille', 'Forte tendance baissière', 'Volume élevé', 'Week-end'], a: 1, why: 'Elle achète à chaque palier de baisse et accumule des pertes latentes.' },
    ] },
  { id: 'backtest', part: 'Tester', title: 'Backtester correctement', min: 14,
    body: `<p>Un <b>backtest</b> rejoue une stratégie sur des données historiques pour estimer ce qu'elle aurait donné. C'est indispensable… et terriblement facile à truquer sans le vouloir. Les pièges classiques :</p>
      <ul>
      <li><b>Biais d'anticipation</b> (<i>look-ahead bias</i>) : utiliser une information qui n'était pas disponible au moment de la décision. Exemple : décider d'acheter au prix d'ouverture en utilisant la clôture du même jour. En pandas, on décale toujours le signal d'une bougie : <code>position = signal.shift(1)</code>.</li>
      <li><b>Biais du survivant</b> : tester uniquement des actifs qui existent encore aujourd'hui (les cryptos ou sociétés disparues ont été oubliées).</li>
      <li><b>Oublier les coûts</b> : frais, spread, slippage, et pour certains produits les frais de financement.</li>
      <li><b>Trop peu de trades</b> : 15 trades ne prouvent rien ; il en faut idéalement des centaines, sur plusieurs régimes de marché (hausse, baisse, range).</li>
      </ul>
      <p><b>La méthode saine</b> :</p>
      <ol><li>Découper les données : <b>in-sample</b> (pour concevoir et régler la stratégie) et <b>out-of-sample</b> (gardé « sous scellé » pour le test final, consulté une seule fois).</li>
      <li>Comparer à une référence simple : <b>acheter et conserver</b> (<i>buy and hold</i>). Battre une référence qui ne fait rien n'est pas évident.</li>
      <li>Faire du <b>walk-forward</b> : optimiser sur une fenêtre, tester sur la suivante, décaler, recommencer.</li>
      <li>Tester la robustesse : la stratégie doit rester correcte si on modifie un peu les paramètres (20/50 → 18/45, 22/55…).</li></ol>
      <pre><code>df["signal"]   = (df["sma_fast"] > df["sma_slow"]).astype(int)
df["position"] = df["signal"].shift(1).fillna(0)   # on agit à la bougie suivante
df["ret"]      = df["close"].pct_change().fillna(0)
cost           = df["position"].diff().abs().fillna(0) * 0.001  # 0,1 % par changement
df["strat"]    = df["position"] * df["ret"] - cost
equity         = (1 + df["strat"]).cumprod()</code></pre>
      <p>Utilisez l'onglet <b>Simulateur</b> pour voir tout ça en action.</p>`,
    keys: ['Look-ahead bias : décaler le signal d\'une bougie', 'Toujours inclure frais et slippage', 'In-sample pour concevoir, out-of-sample pour valider une seule fois', 'Comparer au buy and hold ; tester la robustesse des paramètres'],
    quiz: [
      { q: 'Pourquoi écrit-on signal.shift(1) ?', o: ['Pour accélérer le calcul', 'Pour éviter d\'utiliser une information future', 'Pour réduire les frais', 'Pour supprimer les données manquantes'], a: 1, why: 'Le signal calculé sur la clôture ne peut être exécuté qu\'à la bougie suivante.' },
      { q: 'À quoi sert l\'échantillon out-of-sample ?', o: ['À optimiser les paramètres', 'À valider la stratégie sur des données jamais vues', 'À calculer les frais', 'À rien'], a: 1, why: 'Si on l\'utilise pour régler la stratégie, il ne sert plus de test honnête.' },
      { q: 'Qu\'est-ce que le biais du survivant ?', o: ['Ne tester que des actifs encore existants', 'Garder ses positions trop longtemps', 'Oublier les frais', 'Utiliser des données futures'], a: 0, why: 'Les actifs disparus (souvent les pires) sont absents des données.' },
    ] },
  { id: 'overfit', part: 'Tester', title: 'Le surapprentissage, ennemi n° 1', min: 10,
    body: `<p>Le <b>surapprentissage</b> (<i>overfitting</i>) consiste à ajuster une stratégie si finement aux données passées qu'elle « apprend » le bruit au lieu d'un vrai phénomène. Résultat : un backtest magnifique, puis des pertes dès qu'elle rencontre des données nouvelles.</p>
      <p><b>Pourquoi c'est si facile</b> : si vous testez 1 000 combinaisons de paramètres, l'une d'elles aura forcément l'air excellente <i>par pur hasard</i>. C'est le problème des <b>tests multiples</b>. Même sur des prix générés aléatoirement (donc sans aucune tendance exploitable), une optimisation trouve toujours une « stratégie gagnante ».</p>
      <p><b>Signes d'alerte</b> :</p>
      <ul><li>beaucoup de paramètres et de règles (« acheter si RSI &lt; 31,5 et le mardi et… ») ;</li>
      <li>performance qui s'effondre quand un paramètre change un peu ;</li>
      <li>courbe de capital presque parfaitement lisse ;</li>
      <li>out-of-sample bien moins bon que l'in-sample.</li></ul>
      <p><b>Remèdes</b> : peu de paramètres ; une idée simple, avec une <i>raison économique</i> d'exister ; tester sur plusieurs actifs et plusieurs périodes ; garder un vrai out-of-sample ; noter le nombre d'essais effectués ; se méfier de tout résultat trop beau.</p>
      <div class="tr-note"><b>Expérience à faire :</b> dans le Simulateur, cliquez sur « Optimiser » puis sur « Nouvelles données ». Les prix y sont générés au hasard : aucun réglage ne peut y avoir de véritable avantage. Pourtant l'optimisation trouve toujours un réglage qui « bat » le marché sur l'échantillon testé.</div>`,
    keys: ['Surapprentissage = la stratégie apprend le bruit', '1 000 essais → un faux champion par hasard', 'Peu de paramètres, une raison économique, plusieurs marchés', 'Un résultat trop beau est suspect'],
    quiz: [
      { q: 'Quel signe suggère un surapprentissage ?', o: ['Résultats stables quand on change un peu les paramètres', 'Out-of-sample bien moins bon que l\'in-sample', 'Peu de règles', 'Beaucoup de trades'], a: 1, why: 'La stratégie a appris les particularités de l\'échantillon de conception.' },
      { q: 'Sur des prix purement aléatoires, une optimisation de paramètres…', o: ['Ne trouve jamais rien', 'Trouve souvent une configuration qui semble gagnante', 'Garantit un gain futur', 'Est impossible'], a: 1, why: 'C\'est l\'effet des tests multiples : le hasard produit toujours des « champions ».' },
      { q: 'Quel est le meilleur rempart ?', o: ['Ajouter des indicateurs', 'Une idée simple avec peu de paramètres, testée hors échantillon', 'Un timeframe d\'une seconde', 'Un levier élevé'], a: 1, why: 'Moins de degrés de liberté = moins de chances d\'apprendre le bruit.' },
    ] },
  { id: 'risque', part: 'Tester', title: 'Gestion du risque et taille de position', min: 13,
    body: `<p>La gestion du risque compte plus que la stratégie : elle décide si vous survivez à une mauvaise série.</p>
      <p><b>La règle du risque fixe</b> : ne risquer qu'un petit pourcentage du capital par trade (souvent <b>0,5 à 2 %</b>). Le « risque », c'est la perte si le stop est touché, pas la taille de la position.</p>
      <div class="tr-formula">quantité = (capital × risque %) / (prix d'entrée − prix du stop)</div>
      <p>Exemple : capital 1 000 €, risque 1 % (10 €), entrée à 50 €, stop à 47,50 € → 10 / 2,50 = <b>4 unités</b> (200 € de position). Si le stop est touché, vous perdez 10 € (+ frais), soit 1 %. Le calculateur de l'onglet <b>Outils</b> le fait pour vous.</p>
      <p><b>Les mathématiques des pertes</b> sont impitoyables :</p>
      <table class="tr-table"><tr><th>Perte</th><td>−10 %</td><td>−25 %</td><td>−50 %</td><td>−75 %</td><td>−90 %</td></tr><tr><th>Gain pour revenir</th><td>+11 %</td><td>+33 %</td><td>+100 %</td><td>+300 %</td><td>+900 %</td></tr></table>
      <p><b>Drawdown</b> : la baisse depuis le plus haut historique de votre capital. Le drawdown maximal d'un backtest est souvent dépassé en réel : prévoyez-en au moins le double.</p>
      <p><b>L'effet de levier</b> multiplie gains et pertes. À ×10, une baisse de 10 % efface toute la mise : c'est la <b>liquidation</b>. À éviter totalement pour un premier bot.</p>
      <p><b>Garde-fous à coder dans le bot</b> : perte maximale par jour (le bot s'arrête), taille maximale de position, nombre maximal d'ordres par heure, arrêt d'urgence manuel (<i>kill switch</i>), alerte si le solde réel diffère de ce que le bot croit.</p>`,
    keys: ['Risquer 0,5-2 % du capital par trade', 'quantité = capital × risque % / (entrée − stop)', '−50 % exige +100 % pour revenir', 'Pas de levier ; perte max journalière et kill switch codés dans le bot'],
    quiz: [
      { q: 'Capital 2 000 €, risque 1 %, entrée 100 €, stop 95 €. Quantité ?', o: ['2', '4', '20', '40'], a: 1, why: '(2 000 × 1 %) / (100 − 95) = 20 / 5 = 4 unités.' },
      { q: 'Après une perte de 50 %, quel gain faut-il pour revenir au départ ?', o: ['+50 %', '+75 %', '+100 %', '+150 %'], a: 2, why: '0,5 × 2 = 1 : il faut doubler le capital restant.' },
      { q: 'À levier ×10, quelle baisse efface la mise ?', o: ['1 %', '10 %', '50 %', '100 %'], a: 1, why: '10 × 10 % = 100 % de la mise.' },
      { q: 'Qu\'est-ce qu\'un kill switch ?', o: ['Un indicateur', 'Un arrêt d\'urgence du bot', 'Un type d\'ordre', 'Un fournisseur de données'], a: 1, why: 'Un moyen simple et immédiat d\'arrêter le bot et d\'annuler ses ordres.' },
    ] },
  { id: 'metriques', part: 'Tester', title: 'Mesurer une performance', min: 10,
    body: `<p>Un seul chiffre ne suffit jamais. Les mesures essentielles d'un backtest :</p>
      <ul>
      <li><b>Rendement total</b> et <b>rendement annualisé</b> (CAGR) : (capital final / capital initial)<sup>1/années</sup> − 1.</li>
      <li><b>Volatilité annualisée</b> : écart-type des rendements journaliers × √365 pour la crypto (marché ouvert tous les jours), × √252 pour les actions (jours de bourse).</li>
      <li><b>Ratio de Sharpe</b> : (rendement moyen − taux sans risque) / volatilité (annualisés). Il mesure le rendement par unité de risque. En dessous de 0,5, c'est faible ; au-dessus de 1, c'est bon ; au-dessus de 2-3 en backtest, soyez méfiant.</li>
      <li><b>Drawdown maximal</b> : la pire chute du sommet au creux. C'est ce que vous devrez supporter psychologiquement.</li>
      <li><b>Nombre de trades</b>, <b>taux de réussite</b> et <b>gain moyen / perte moyenne</b>.</li>
      <li><b>Profit factor</b> : somme des gains / somme des pertes. Au-dessus de 1,3-1,5 après frais, cela devient intéressant.</li>
      <li><b>Exposition</b> : la part du temps passée en position. Une stratégie exposée 30 % du temps avec le même rendement que le buy and hold est plus efficace.</li>
      </ul>
      <p><b>Toujours comparer</b> à la référence (buy and hold) sur la même période, avec les mêmes coûts : battre « ne rien faire » est le premier test à réussir.</p>`,
    keys: ['CAGR, volatilité, Sharpe, drawdown max, profit factor', 'Sharpe > 1 bon ; > 3 en backtest = suspect', 'Toujours comparer au buy and hold'],
    quiz: [
      { q: 'Que mesure le ratio de Sharpe ?', o: ['Le nombre de trades', 'Le rendement par unité de volatilité', 'La perte maximale', 'Le taux de réussite'], a: 1, why: 'Rendement moyen au-delà du taux sans risque, divisé par l\'écart-type des rendements.' },
      { q: 'Un profit factor de 0,8 signifie…', o: ['La stratégie gagne', 'Les pertes dépassent les gains', '80 % de trades gagnants', '80 % d\'exposition'], a: 1, why: 'Somme des gains / somme des pertes < 1 : perdant.' },
      { q: 'Pourquoi √365 pour la crypto et √252 pour les actions ?', o: ['Habitude', 'Nombre de jours de cotation par an', 'Différence de frais', 'Différence de volatilité'], a: 1, why: 'La crypto cote tous les jours, les actions environ 252 jours par an.' },
    ] },
  { id: 'archi', part: 'Construire', title: 'Architecture d\'un bot en Python', min: 15,
    body: `<p><b>Pourquoi Python</b> : syntaxe simple, et l'écosystème idéal — <code>pandas</code> (tableaux de données), <code>numpy</code> (calcul), <code>ccxt</code> (une même interface pour plus de 100 plateformes crypto), <code>matplotlib</code> (graphiques), et des bibliothèques de backtest (<code>backtesting.py</code>, <code>vectorbt</code>, <code>backtrader</code>).</p>
      <p><b>Organisation conseillée du projet</b> :</p>
      <pre><code>bot-trading/
├── .env                 # clés API (JAMAIS dans git)
├── config.yaml          # actif, timeframe, paramètres, limites de risque
├── data/                # historiques téléchargés (CSV/Parquet)
├── bot/
│   ├── data.py          # récupération des bougies
│   ├── strategy.py      # calcul du signal (fonction pure, testable)
│   ├── risk.py          # taille de position, limites
│   ├── broker.py        # envoi des ordres (réel / papier)
│   └── main.py          # la boucle principale
├── backtest/            # notebooks et scripts de test
└── logs/</code></pre>
      <p><b>La boucle principale</b>, en simplifié :</p>
      <pre><code>while True:
    candles  = data.fetch_last_candles("BTC/USDT", "4h", 200)
    signal   = strategy.compute(candles)          # +1 acheter, 0 rien, -1 vendre
    order    = risk.size(signal, balance, candles)
    if order and risk.allowed(order):
        broker.send(order)                        # papier ou réel
    log.info(state)
    sleep_until_next_candle("4h")</code></pre>
      <p><b>Règles de conception</b> :</p>
      <ul><li>La stratégie est une <b>fonction pure</b> (mêmes données → même signal) : on peut alors utiliser exactement le même code en backtest et en réel.</li>
      <li>Le broker a deux implémentations interchangeables : <b>papier</b> (simule les ordres) et <b>réel</b>.</li>
      <li>Le bot doit survivre aux pannes : coupure réseau, API indisponible, limite de requêtes (<i>rate limit</i>), redémarrage. Au démarrage, il relit ses positions réelles sur la plateforme au lieu de se fier à sa mémoire.</li>
      <li>Tout est <b>journalisé</b> : chaque décision, chaque ordre, chaque erreur.</li></ul>
      <p><b>Sécurité des clés API</b> : créez une clé avec uniquement le droit de <b>trader</b> (jamais de <b>retrait</b>), limitez-la à l'adresse IP de votre machine si possible, stockez-la dans un fichier <code>.env</code> ignoré par git, et ne la collez jamais dans un chat, un forum ou un dépôt public.</p>`,
    keys: ['pandas + ccxt : la base', 'Stratégie = fonction pure, partagée entre backtest et réel', 'Broker papier et réel interchangeables', 'Clé API sans droit de retrait, dans .env, jamais publiée'],
    quiz: [
      { q: 'À quoi sert la bibliothèque ccxt ?', o: ['Dessiner des graphiques', 'Parler à de nombreuses plateformes crypto avec une même interface', 'Faire du machine learning', 'Stocker des mots de passe'], a: 1, why: 'Elle unifie les API de plus de 100 plateformes.' },
      { q: 'Quels droits donner à la clé API d\'un bot ?', o: ['Tous', 'Lecture et trading, jamais retrait', 'Retrait uniquement', 'Aucun'], a: 1, why: 'Même volée, une clé sans droit de retrait ne permet pas de vider le compte.' },
      { q: 'Pourquoi écrire la stratégie comme une fonction pure ?', o: ['Pour aller plus vite', 'Pour utiliser exactement le même code en backtest et en réel', 'Pour éviter les frais', 'C\'est obligatoire en Python'], a: 1, why: 'Cela évite les écarts entre ce qui a été testé et ce qui tourne réellement.' },
    ] },
  { id: 'code', part: 'Construire', title: 'Premiers pas en code', min: 15,
    body: `<p><b>1. Installer</b> Python 3, puis dans un terminal :</p>
      <pre><code>python -m venv .venv
.venv\\Scripts\\activate          # Windows (source .venv/bin/activate sur Mac/Linux)
pip install ccxt pandas matplotlib python-dotenv</code></pre>
      <p><b>2. Télécharger un historique</b> (données publiques, aucune clé nécessaire) :</p>
      <pre><code>import ccxt, pandas as pd
ex = ccxt.binance()                       # ou ccxt.kraken(), ccxt.coinbase()…
rows = ex.fetch_ohlcv("BTC/USDT", timeframe="1d", limit=1000)
df = pd.DataFrame(rows, columns=["ts", "open", "high", "low", "close", "volume"])
df["ts"] = pd.to_datetime(df["ts"], unit="ms")
df = df.set_index("ts")
df.to_csv("btc_1d.csv")</code></pre>
      <p><b>3. Backtester</b> un croisement de moyennes (voir le chapitre Backtest), puis tracer la courbe :</p>
      <pre><code>import matplotlib.pyplot as plt
bh = (1 + df["ret"]).cumprod()
plt.plot(equity, label="Stratégie"); plt.plot(bh, label="Buy & hold")
plt.legend(); plt.yscale("log"); plt.show()</code></pre>
      <p><b>4. Paper trading</b> : beaucoup de plateformes proposent un <b>testnet</b> (faux argent, vraie API). Avec ccxt : <code>ex.set_sandbox_mode(True)</code> après avoir créé des clés de test. Sinon, écrivez un broker papier qui enregistre des ordres fictifs au prix du marché, frais compris.</p>
      <pre><code>class PaperBroker:
    def __init__(self, cash, fee=0.001):
        self.cash, self.qty, self.fee = cash, 0.0, fee
    def buy(self, price, amount):
        cost = price * amount * (1 + self.fee)
        if cost <= self.cash:
            self.cash -= cost; self.qty += amount
    def sell(self, price, amount):
        amount = min(amount, self.qty)
        self.cash += price * amount * (1 - self.fee); self.qty -= amount
    def equity(self, price):
        return self.cash + self.qty * price</code></pre>
      <p><b>5. Faire tourner en continu</b> : votre PC allumé suffit au début. Plus tard, un petit serveur (VPS ou Raspberry Pi) permet un fonctionnement 24 h/24.</p>
      <div class="tr-note">Le module <b>Claude</b> de l'application contient une leçon pour vous faire aider par Claude Code sur ce projet : lui faire écrire les tests, relire le code, expliquer une erreur.</div>`,
    keys: ['venv + pip install ccxt pandas matplotlib python-dotenv', 'fetch_ohlcv pour l\'historique (sans clé)', 'Testnet / sandbox ou broker papier maison', 'PC allumé au début, serveur plus tard'],
    quiz: [
      { q: 'Faut-il une clé API pour télécharger l\'historique des prix publics ?', o: ['Oui, toujours', 'Non, en général les données de marché sont publiques', 'Seulement le week-end', 'Seulement pour le bitcoin'], a: 1, why: 'Les bougies publiques sont accessibles sans authentification ; la clé sert pour le compte et les ordres.' },
      { q: 'Qu\'est-ce qu\'un testnet ?', o: ['Un réseau plus rapide', 'Un environnement avec de faux fonds et une vraie API', 'Un antivirus', 'Un indicateur'], a: 1, why: 'Idéal pour tester l\'exécution sans risque.' },
      { q: 'Pourquoi utiliser un environnement virtuel (venv) ?', o: ['Pour isoler les bibliothèques du projet', 'Pour cacher ses clés', 'Pour accélérer Python', 'Pour trader en simulation'], a: 0, why: 'Chaque projet garde ses propres versions de bibliothèques.' },
    ] },
  { id: 'legal', part: 'Construire', title: 'Cadre légal, fiscalité et arnaques (France)', min: 10,
    body: `<p class="small muted">Informations générales à jour au moment de la rédaction ; les règles et taux évoluent chaque année. Vérifiez sur impots.gouv.fr et amf-france.org, ou auprès d'un professionnel.</p>
      <p><b>Légalité</b> : utiliser un bot pour trader <i>votre propre</i> argent est légal. En revanche, gérer l'argent d'autres personnes, vendre des « signaux » ou promettre des rendements relève d'activités réglementées.</p>
      <p><b>Choisir une plateforme autorisée</b> : en Europe, le règlement <b>MiCA</b> encadre les prestataires de services sur crypto-actifs (CASP), qui doivent être agréés. Consultez les listes de l'<b>AMF</b>, y compris ses <b>listes noires</b> de sites non autorisés.</p>
      <p><b>Fiscalité des particuliers (principes)</b> :</p>
      <ul><li>Les plus-values sur crypto-actifs sont imposables lors d'une <b>cession contre de la monnaie classique</b> (euros) ou d'un achat de bien ; les échanges crypto contre crypto ne sont pas imposés à ce moment-là pour un particulier (régime occasionnel). Elles relèvent par défaut du <b>prélèvement forfaitaire unique</b> (« flat tax », 31,4 % depuis 2026, impôt + prélèvements sociaux) et se déclarent avec le formulaire <b>2086</b>.</li>
      <li>Une activité exercée dans des conditions proches de celles d'un professionnel relève d'un autre régime (BNC, ou BIC pour une véritable activité commerciale).</li>
      <li>Les comptes ouverts sur des plateformes <b>étrangères</b> doivent être déclarés chaque année (formulaire <b>3916-bis</b> pour les comptes d'actifs numériques), même s'ils sont vides ou inutilisés : l'oubli est sanctionné par une amende.</li>
      <li>Actions et ETF : plus-values également soumises par défaut à la flat tax ; le <b>PEA</b> offre une fiscalité avantageuse mais ne permet pas tout (pas de crypto, univers limité, peu d'API).</li></ul>
      <p><b>Gardez des traces</b> : votre bot doit exporter chaque ordre (date, prix, quantité, frais) dans un fichier : c'est indispensable pour calculer vos plus-values.</p>
      <p><b>Arnaques courantes</b> : « bot IA garanti 2 % par jour », groupes Telegram de signaux, plateformes inconnues avec des rendements fixes, demandes de clés API avec droit de retrait, « gestionnaires » rencontrés sur les réseaux sociaux. <b>Un rendement garanti élevé est toujours une arnaque.</b></p>`,
    keys: ['Trader son propre argent avec un bot : légal', 'Plateforme agréée (MiCA / AMF), vérifier les listes noires', 'Crypto : imposition à la cession en euros, flat tax, formulaire 2086', 'Déclarer les comptes étrangers (3916-bis)', 'Rendement garanti = arnaque'],
    quiz: [
      { q: 'Quel formulaire sert à déclarer les comptes de crypto-actifs ouverts à l\'étranger ?', o: ['2042', '2086', '3916-bis', '2044'], a: 2, why: 'Le 2086 sert au calcul des plus-values ; le 3916-bis à la déclaration des comptes.' },
      { q: 'Pour un particulier, quand une plus-value crypto est-elle imposée ?', o: ['À chaque échange crypto contre crypto', 'Lors d\'une cession contre euros (ou achat d\'un bien)', 'Chaque 31 décembre', 'Jamais'], a: 1, why: 'Les échanges entre crypto-actifs sont neutres pour un particulier en régime occasionnel.' },
      { q: 'Un service promet 2 % de gain par jour garanti avec son bot. C\'est…', o: ['Une bonne affaire', 'Très probablement une arnaque', 'Normal en crypto', 'Garanti par l\'AMF'], a: 1, why: '2 % par jour composés feraient plus de ×1 000 en un an : aucun rendement élevé n\'est garanti.' },
    ] },
  { id: 'psycho', part: 'Construire', title: 'Discipline, suivi et passage en réel', min: 8,
    body: `<p>Un bot supprime les émotions… à condition que vous ne le débranchiez pas à chaque perte. Les erreurs classiques :</p>
      <ul><li><b>Intervenir</b> manuellement après deux trades perdants, puis rater le gros trade gagnant.</li>
      <li><b>Changer les paramètres</b> sans cesse en fonction des derniers résultats (surapprentissage en direct).</li>
      <li><b>Augmenter la mise</b> après des gains (euphorie) ou pour « se refaire » après des pertes.</li>
      <li><b>Comparer</b> son bot aux gains exceptionnels qu'on voit passer sur les réseaux.</li></ul>
      <p><b>Le protocole de passage en réel</b> :</p>
      <ol><li>Backtest honnête, out-of-sample compris, frais inclus.</li>
      <li>Paper trading pendant <b>au moins un mois</b> (ou 30 à 50 trades) : les résultats doivent ressembler au backtest.</li>
      <li>Réel avec une <b>petite somme que vous acceptez de perdre entièrement</b>.</li>
      <li>Revue écrite chaque semaine : trades, écarts avec le backtest, incidents techniques.</li>
      <li>Critères d'arrêt fixés <i>à l'avance</i> : par exemple, arrêter si le drawdown dépasse 1,5 fois le maximum du backtest.</li></ol>
      <p>Le module <b>Journal</b> de l'application peut servir de carnet de bord du projet, et le module <b>Tâches</b> à suivre la feuille de route (onglet <b>Feuille de route</b> ici).</p>`,
    keys: ['Ne pas intervenir ni changer les paramètres au fil de l\'eau', 'Paper trading ≥ 1 mois avant le réel', 'Petite somme acceptée comme perdue', 'Critères d\'arrêt écrits à l\'avance, revue hebdomadaire'],
    quiz: [
      { q: 'Quand fixer les critères d\'arrêt d\'un bot ?', o: ['Après une grosse perte', 'À l\'avance, par écrit', 'Jamais', 'Quand on a besoin de l\'argent'], a: 1, why: 'Décider à froid évite les décisions émotionnelles.' },
      { q: 'Combien de temps de paper trading au minimum avant le réel ?', o: ['Une heure', 'Une journée', 'Au moins un mois ou plusieurs dizaines de trades', 'Ce n\'est pas utile'], a: 2, why: 'Il faut assez de trades pour comparer avec le backtest.' },
      { q: 'Après trois gains d\'affilée, la bonne réaction est…', o: ['Doubler la mise', 'Ne rien changer au plan', 'Passer en levier', 'Arrêter le bot'], a: 1, why: 'La taille de position découle de la règle de risque, pas de l\'humeur.' },
    ] },
];

/* Glossaire : [terme, définition] */
window.ECO_TRADING.glossary = [
  ['API', 'Interface qui permet à un programme de communiquer avec une plateforme (prix, solde, ordres).'],
  ['Ask', 'Meilleur prix auquel un vendeur accepte de vendre.'],
  ['ATR', 'Average True Range : amplitude moyenne des bougies, mesure de la volatilité.'],
  ['Backtest', 'Simulation d\'une stratégie sur des données historiques.'],
  ['Bid', 'Meilleur prix auquel un acheteur accepte d\'acheter.'],
  ['Bougie (candle)', 'Résumé des prix sur une période : ouverture, plus haut, plus bas, clôture, volume.'],
  ['Buy and hold', 'Acheter et conserver sans rien faire : la référence à battre.'],
  ['CAGR', 'Taux de croissance annuel composé d\'un capital.'],
  ['Carnet d\'ordres', 'Liste des ordres d\'achat et de vente en attente sur un actif.'],
  ['ccxt', 'Bibliothèque (Python, JavaScript) unifiant les API de nombreuses plateformes crypto.'],
  ['DCA', 'Dollar-cost averaging : investir une somme fixe à intervalles réguliers.'],
  ['Drawdown', 'Baisse du capital depuis son dernier plus haut.'],
  ['EMA', 'Moyenne mobile exponentielle, pondère davantage les prix récents.'],
  ['Espérance', 'Gain moyen attendu par trade : p × gain moyen − (1 − p) × perte moyenne − coûts.'],
  ['Exchange', 'Plateforme d\'échange, notamment de cryptomonnaies.'],
  ['Flat tax (PFU)', 'Prélèvement forfaitaire unique sur les revenus du capital en France (impôt + prélèvements sociaux).'],
  ['Gap', 'Saut du prix entre deux cotations, sans échange aux niveaux intermédiaires.'],
  ['Grid', 'Stratégie qui place une grille d\'ordres d\'achat et de vente à intervalles réguliers.'],
  ['In-sample', 'Partie des données utilisée pour concevoir et régler une stratégie.'],
  ['Kill switch', 'Arrêt d\'urgence qui stoppe le bot et annule ses ordres.'],
  ['Levier', 'Emprunt qui multiplie l\'exposition, et donc les gains et les pertes.'],
  ['Limit (ordre)', 'Ordre exécuté seulement au prix fixé ou mieux.'],
  ['Liquidation', 'Fermeture forcée d\'une position à levier lorsque les pertes atteignent la garantie.'],
  ['Liquidité', 'Facilité à acheter ou vendre sans faire bouger le prix.'],
  ['Long', 'Position acheteuse, qui gagne si le prix monte.'],
  ['Look-ahead bias', 'Erreur de backtest qui utilise une information pas encore disponible.'],
  ['MACD', 'Indicateur de dynamique fondé sur l\'écart entre deux moyennes exponentielles.'],
  ['Maker', 'Ordre qui ajoute de la liquidité au carnet (frais souvent plus bas).'],
  ['Market (ordre)', 'Ordre exécuté immédiatement au meilleur prix disponible.'],
  ['MiCA', 'Règlement européen encadrant les crypto-actifs et leurs prestataires.'],
  ['OHLCV', 'Open, High, Low, Close, Volume : les cinq données d\'une bougie.'],
  ['Out-of-sample', 'Données mises de côté pour valider une stratégie une seule fois, à la fin.'],
  ['Overfitting', 'Surapprentissage : stratégie trop ajustée au passé, qui apprend le bruit.'],
  ['Paper trading', 'Trading simulé avec de l\'argent fictif, en conditions réelles de marché.'],
  ['Profit factor', 'Somme des gains divisée par la somme des pertes.'],
  ['Rate limit', 'Nombre maximal de requêtes autorisées par une API sur une durée donnée.'],
  ['RSI', 'Indice de force relative (0-100) : surachat au-dessus de 70, survente sous 30.'],
  ['Sharpe (ratio)', 'Rendement au-delà du taux sans risque, divisé par la volatilité : rendement par unité de risque.'],
  ['Short', 'Position vendeuse, qui gagne si le prix baisse.'],
  ['Slippage', 'Écart entre le prix attendu et le prix réellement obtenu.'],
  ['SMA', 'Moyenne mobile simple des N dernières clôtures.'],
  ['Spread', 'Écart entre le meilleur prix vendeur (ask) et le meilleur prix acheteur (bid).'],
  ['Stop-loss', 'Ordre qui coupe automatiquement une position perdante à un seuil fixé.'],
  ['Taker', 'Ordre qui retire de la liquidité du carnet (ordre au marché, frais plus élevés).'],
  ['Take-profit', 'Ordre qui encaisse automatiquement le gain à un niveau fixé.'],
  ['Testnet', 'Environnement de test d\'une plateforme, avec de faux fonds.'],
  ['Timeframe', 'Durée représentée par chaque bougie (1 min, 1 h, 1 jour…).'],
  ['Volatilité', 'Amplitude habituelle des variations de prix (écart-type des rendements).'],
  ['Walk-forward', 'Optimiser sur une fenêtre de données, tester sur la suivante, et répéter en décalant.'],
];

/* Feuille de route du projet : [id fixe, phase, étape] */
window.ECO_TRADING.roadmap = [
  ['r1', 'Phase 1 · Bases', 'Lire les chapitres « Comprendre » et réussir leurs quiz'],
  ['r2', 'Phase 1 · Bases', 'Installer Python, VS Code et créer un environnement virtuel'],
  ['r3', 'Phase 1 · Bases', 'Apprendre les bases de Python (variables, listes, fonctions, boucles)'],
  ['r4', 'Phase 1 · Bases', 'Apprendre pandas : charger un CSV, colonnes, rolling, shift'],
  ['r5', 'Phase 2 · Données', 'Télécharger l\'historique BTC/USDT en bougies 1 jour avec ccxt'],
  ['r6', 'Phase 2 · Données', 'Tracer le prix et deux moyennes mobiles avec matplotlib'],
  ['r7', 'Phase 2 · Données', 'Calculer rendements, volatilité et drawdown du buy and hold'],
  ['r8', 'Phase 3 · Backtest', 'Coder un backtest de croisement de moyennes avec frais et shift(1)'],
  ['r9', 'Phase 3 · Backtest', 'Calculer CAGR, Sharpe, drawdown max, nombre de trades'],
  ['r10', 'Phase 3 · Backtest', 'Séparer in-sample / out-of-sample et tester la robustesse des paramètres'],
  ['r11', 'Phase 3 · Backtest', 'Tester la même stratégie sur 3 autres actifs'],
  ['r12', 'Phase 4 · Bot', 'Structurer le projet (data, strategy, risk, broker, main) et l\'initialiser avec git'],
  ['r13', 'Phase 4 · Bot', 'Écrire un broker papier et la boucle principale'],
  ['r14', 'Phase 4 · Bot', 'Ajouter journalisation, gestion des erreurs et reprise après redémarrage'],
  ['r15', 'Phase 4 · Bot', 'Ajouter les garde-fous : perte max journalière, taille max, kill switch'],
  ['r16', 'Phase 5 · Paper', 'Créer des clés testnet et faire tourner le bot en paper trading'],
  ['r17', 'Phase 5 · Paper', 'Tenir une revue hebdomadaire pendant au moins 4 semaines'],
  ['r18', 'Phase 5 · Paper', 'Comparer résultats papier et backtest ; décider à froid'],
  ['r19', 'Phase 6 · Réel', 'Choisir une plateforme agréée et créer une clé API sans droit de retrait'],
  ['r20', 'Phase 6 · Réel', 'Lancer avec une petite somme acceptée comme perdue'],
  ['r21', 'Phase 6 · Réel', 'Exporter chaque ordre pour la déclaration fiscale'],
];
