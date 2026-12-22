/* Claude — compléments : 3 chapitres (ajoutés EN FIN de parcours), exercices d'atelier, défis pratiques, mémo.
   Vérifié sur platform.claude.com/docs et code.claude.com/docs (décembre 2026). */
(function () {
  const C = window.ECO_CLAUDE; if (!C) return;
  C.chapters.push(
    { id: 'projet-bot', title: 'Projet : coder le bot de trading avec Claude Code', icon: 'chart', lessons: [
      { id: 'cadrer', title: 'Cadrer le projet : dossier, CLAUDE.md, secrets', min: 7,
        body: `<p>Avant la première ligne de code, préparez le terrain pour que Claude travaille bien <i>et</i> en sécurité.</p>
          <p><b>1. Un dossier et git</b> : <code>mkdir bot-trading</code>, <code>cd bot-trading</code>, <code>git init</code>, puis <code>claude</code>. Git vous permet d'annuler n'importe quelle modification.</p>
          <p><b>2. Le CLAUDE.md du projet</b> : lancez <code>/init</code>, puis complétez à la main. C'est là que vous fixez les règles que Claude doit toujours respecter :</p>
          <pre><code># Bot de trading (projet d'apprentissage)
- Je suis débutant : explique chaque choix technique en 2-3 phrases.
- Python 3.12, pandas, ccxt. Environnement : .venv
- Lancer les tests : pytest -q
- Le code de stratégie est une fonction pure dans bot/strategy.py.
- Tout backtest décale le signal d'une bougie (shift(1)) et inclut 0,1 % de frais.
- Ne jamais lire, afficher ni modifier le fichier .env.
- Aucun ordre réel : le broker par défaut est PaperBroker.</code></pre>
          <p><b>3. Protéger les clés</b> : les clés API vont dans <code>.env</code>, ajouté à <code>.gitignore</code>. Renforcez avec une règle de refus dans <code>.claude/settings.json</code> :</p>
          <pre><code>{ "permissions": { "deny": ["Read(./.env)", "Read(./.env.*)"] } }</code></pre>
          <p>Une consigne dans CLAUDE.md est une <i>demande</i> ; une règle <b>deny</b> est <i>appliquée</i> par Claude Code (elle bloque ses outils de lecture, pas un script qui ouvrirait le fichier lui-même). Et ne collez jamais une clé dans la conversation.</p>
          <p><b>4. Démarrer en mode plan</b> (<kbd>Maj+Tab</kbd>) : « Voici le projet décrit dans CLAUDE.md. Propose une architecture de fichiers et un plan en étapes testables, pose-moi tes questions avant de coder. »</p>`,
        points: ['git init avant tout', 'CLAUDE.md : niveau débutant, commandes, règles de backtest, interdits', 'Clés dans .env + .gitignore + règle deny Read(./.env)', 'Commencer en mode plan'],
        quiz: [
          { q: 'Quelle protection Claude Code applique-t-il réellement, même si Claude « oublie » la consigne ?', o: ['Une phrase dans CLAUDE.md', 'Une règle deny dans settings.json', 'Un commentaire dans le code', 'Le nom du fichier'], a: 1, why: 'Les règles de permission sont appliquées par l\'outil ; CLAUDE.md reste une consigne.' },
          { q: 'Pourquoi écrire « je suis débutant, explique tes choix » dans CLAUDE.md ?', o: ['Pour réduire le coût', 'Pour que chaque session adapte ses explications sans le redire', 'C\'est obligatoire', 'Pour activer le mode plan'], a: 1, why: 'CLAUDE.md est chargé à chaque session : c\'est la mémoire durable du projet.' },
        ],
        cards: [['Règle deny pour .env', '"permissions": {"deny": ["Read(./.env)"]} dans .claude/settings.json'], ['CLAUDE.md d\'un projet de bot', 'Niveau, commandes, règles de backtest (shift, frais), interdits (.env, ordres réels)']] },
      { id: 'tests', title: 'Faire écrire les tests d\'abord', min: 6,
        body: `<p>Pour un bot, un bug peut coûter de l'argent. La meilleure parade : des <b>tests automatiques</b>, et Claude est excellent pour les écrire.</p>
          <p><b>Le cycle « test d'abord »</b> :</p>
          <ol><li>« Écris des tests pytest pour <code>position_size(capital, risk_pct, entry, stop)</code> : cas normal, stop au-dessus de l'entrée (erreur), risque nul. N'écris pas encore la fonction. »</li>
          <li>Lancez-les : ils échouent (normal).</li>
          <li>« Implémente la fonction jusqu'à ce que les tests passent, sans modifier les tests. »</li></ol>
          <p><b>Les tests qui comptent pour un bot</b> :</p>
          <ul><li>calcul de taille de position et des limites de risque ;</li>
          <li><b>absence de biais d'anticipation</b> : le signal de la bougie <i>t</i> ne doit pas changer si on modifie les prix après <i>t</i> ;</li>
          <li>le broker papier : frais déduits, impossible d'acheter plus que le cash disponible ;</li>
          <li>comportement en cas d'erreur réseau (simulée).</li></ul>
          <p><b>Automatiser la vérification</b> avec un hook <code>PostToolUse</code> (matcher <code>Edit|Write</code>) qui lance <code>pytest -q 1&gt;&amp;2 || exit 2</code> après chaque modification : en cas d'échec, le code 2 transmet la sortie à Claude, qui voit s'il a cassé quelque chose.</p>`,
        points: ['Tests d\'abord, puis implémentation sans toucher aux tests', 'Tester le look-ahead : modifier le futur ne change pas le signal passé', 'Hook PostToolUse Edit|Write → pytest (code 2 si échec)'],
        quiz: [
          { q: 'Comment tester l\'absence de biais d\'anticipation ?', o: ['Vérifier que le backtest est rentable', 'Modifier les prix après t et vérifier que le signal en t ne change pas', 'Lancer le bot en réel', 'Augmenter les frais'], a: 1, why: 'Un signal honnête ne dépend que du passé.' },
          { q: 'Pourquoi préciser « sans modifier les tests » ?', o: ['Pour aller plus vite', 'Pour éviter que Claude adapte les tests au code au lieu de l\'inverse', 'Parce que pytest l\'exige', 'Pour économiser des tokens'], a: 1, why: 'Les tests sont la spécification : ils ne doivent pas plier devant une implémentation fausse.' },
        ],
        cards: [['Test anti look-ahead', 'Changer les prix après t ne doit pas changer le signal en t'], ['Hook de tests', 'PostToolUse, matcher "Edit|Write", commande pytest -q 1>&2 || exit 2']] },
      { id: 'revue', title: 'Revue de code, débogage et apprentissage', min: 6,
        body: `<p><b>Demander une revue ciblée</b> : « Relis backtest.py comme un quant sceptique. Cherche : biais d'anticipation, frais oubliés, division par zéro, erreurs d'annualisation. Classe les problèmes par gravité, ne modifie rien. » Les commandes <code>/code-review</code> et <code>/security-review</code> font des revues générales des changements en cours.</p>
          <p><b>Déboguer</b> : collez le message d'erreur complet (traceback) et dites ce que vous attendiez. Demandez d'abord une explication, puis un correctif.</p>
          <p><b>Apprendre en codant</b> : vous voulez <i>comprendre</i>, pas seulement obtenir du code.</p>
          <ul><li>« Explique ce fichier ligne par ligne comme à un débutant. »</li>
          <li>« Écris le squelette avec des TODO, je complète, puis tu corriges. »</li>
          <li>« Pose-moi 3 questions pour vérifier que j'ai compris cette fonction. »</li>
          <li>Le style de sortie <b>Learning</b> (<code>/output-style</code>) fait participer l'utilisateur en lui laissant des morceaux de code à écrire.</li></ul>
          <p><b>Ce que Claude ne doit pas faire pour vous</b> : choisir à votre place une stratégie « qui marche » ou garantir un résultat. Il peut se tromper, inventer une fonction d'API ou un chiffre : vérifiez dans la documentation de ccxt ou de la plateforme et testez.</p>`,
        points: ['Revue ciblée : biais, frais, erreurs numériques, sans modifier', 'Erreur complète + comportement attendu', 'Squelette + TODO, quiz de compréhension, style Learning', 'Vérifier les API citées dans la documentation'],
        quiz: [
          { q: 'Quelle demande aide le plus à apprendre ?', o: ['« Fais tout le bot »', '« Écris un squelette avec des TODO, je complète, tu corriges »', '« Copie un bot trouvé en ligne »', '« Optimise jusqu\'à 100 % de rendement »'], a: 1, why: 'On apprend en écrivant soi-même, avec un relecteur.' },
          { q: 'Claude cite une fonction ccxt que vous ne connaissez pas. Que faire ?', o: ['L\'utiliser directement en réel', 'Vérifier dans la documentation et tester', 'Lui demander s\'il est sûr', 'L\'ignorer'], a: 1, why: 'Les modèles peuvent inventer des noms de fonctions : la doc et un test tranchent.' },
        ],
        cards: [['Style de sortie Learning', '/output-style : Claude laisse des parties de code à écrire par l\'utilisateur'], ['Revue ciblée', 'Préciser quoi chercher, classer par gravité, ne rien modifier']] },
    ] },
    { id: 'api-python', title: 'L\'API Claude en Python', icon: 'zap', lessons: [
      { id: 'premier-appel', title: 'Premier appel à l\'API', min: 7,
        body: `<p>L'<b>API</b> permet d'utiliser Claude depuis vos propres programmes (par exemple pour qu'un script résume chaque soir le journal de votre bot). Elle est facturée à l'usage, au nombre de <b>tokens</b> (morceaux de mots) envoyés et générés, et nécessite une clé créée sur la console Claude.</p>
          <pre><code>pip install anthropic</code></pre>
          <pre><code>import anthropic

client = anthropic.Anthropic()          # lit la clé dans la variable ANTHROPIC_API_KEY
msg = client.messages.create(
    model="claude-opus-5-6",
    max_tokens=1024,                    # obligatoire : longueur maximale de la réponse
    system="Tu es un tuteur de finance pour débutant. Réponds en français.",
    messages=[{"role": "user", "content": "Explique le ratio de Sharpe en 5 lignes."}],
)
for block in msg.content:
    if block.type == "text":
        print(block.text)</code></pre>
          <p><b>À retenir</b> : <code>system</code> fixe le rôle et les règles ; <code>messages</code> contient la conversation (l'API ne garde aucune mémoire : vous renvoyez tout l'historique à chaque appel) ; la réponse est une liste de <b>blocs</b> qu'on parcourt en gardant ceux de type <code>text</code>.</p>
          <p><b>Choisir le modèle</b> : <code>claude-opus-5-6</code> convient à la plupart des usages ; <code>claude-fable-5-2</code> pour le raisonnement le plus exigeant ; <code>claude-sonnet-5-6</code> pour un équilibre vitesse/intelligence ; <code>claude-haiku-5-5</code> pour les gros volumes rapides et peu coûteux (classer, extraire). La page « Models overview » de la documentation fait foi.</p>
          <p><b>Sécurité</b> : la clé reste dans une variable d'environnement ou un <code>.env</code>, jamais dans le code ni dans git.</p>`,
        points: ['pip install anthropic ; clé dans ANTHROPIC_API_KEY', 'messages.create(model, max_tokens, system, messages)', 'Pas de mémoire côté API : renvoyer l\'historique', 'Lire les blocs de type text'],
        quiz: [
          { q: 'Que se passe-t-il si vous n\'envoyez que le dernier message à l\'API ?', o: ['Claude se souvient du reste', 'Claude ne voit pas la conversation précédente', 'L\'appel échoue', 'C\'est plus cher'], a: 1, why: 'L\'API est sans état : le contexte est ce que vous envoyez.' },
          { q: 'Quel paramètre est obligatoire en plus de model et messages ?', o: ['temperature', 'max_tokens', 'system', 'tools'], a: 1, why: 'max_tokens borne la longueur de la réponse.' },
        ],
        cards: [['API Claude sans état', 'Chaque appel doit contenir tout l\'historique utile'], ['Lire la réponse', 'Parcourir msg.content et garder les blocs type == "text"']] },
      { id: 'outils-api', title: 'Les outils (tool use)', min: 7,
        body: `<p>Avec les <b>outils</b>, Claude peut demander à votre programme d'exécuter une fonction : lire un prix, calculer une taille de position… C'est la base de tous les agents.</p>
          <ol><li>Vous décrivez chaque outil : <code>name</code>, <code>description</code> (quand l'utiliser) et <code>input_schema</code> (schéma JSON des paramètres).</li>
          <li>Si Claude veut s'en servir, la réponse a <code>stop_reason == "tool_use"</code> et contient un bloc <code>tool_use</code> (avec <code>id</code>, <code>name</code>, <code>input</code>).</li>
          <li>Votre code exécute la fonction, puis renvoie un message <code>user</code> contenant un bloc <code>tool_result</code> avec le même <code>tool_use_id</code>.</li>
          <li>Claude continue et rédige sa réponse… ou demande un autre outil. On boucle jusqu'à la fin.</li></ol>
          <pre><code>tools = [{
    "name": "position_size",
    "description": "Calcule la quantité à acheter selon la règle du risque fixe.",
    "input_schema": {"type": "object",
        "properties": {"capital": {"type": "number"}, "risk_pct": {"type": "number"},
                       "entry": {"type": "number"}, "stop": {"type": "number"}},
        "required": ["capital", "risk_pct", "entry", "stop"]}}]</code></pre>
          <p><b>Bonne pratique</b> : Claude <i>demande</i> l'outil, c'est votre code qui l'exécute. Ne donnez jamais à un modèle un outil capable de passer des ordres réels sans garde-fous et validation humaine.</p>
          <p><b>Sorties structurées</b> : pour obtenir un JSON conforme à un schéma, l'API propose <code>output_config.format</code> de type <code>json_schema</code> ; vérifiez quand même le <code>stop_reason</code> avant de lire le résultat.</p>`,
        points: ['Outil = name + description + input_schema', 'stop_reason "tool_use" → exécuter → renvoyer tool_result (même id)', 'Boucler jusqu\'à la réponse finale', 'Aucun outil d\'ordre réel sans garde-fou humain'],
        quiz: [
          { q: 'Qui exécute réellement la fonction d\'un outil ?', o: ['Claude, sur les serveurs d\'Anthropic', 'Votre programme', 'La plateforme de trading', 'Personne'], a: 1, why: 'Pour les outils que vous définissez, Claude produit la demande, votre code l\'exécute.' },
          { q: 'Comment Claude sait-il à quel appel correspond votre résultat ?', o: ['Par l\'ordre des messages', 'Par le tool_use_id', 'Par le nom de la fonction', 'Il devine'], a: 1, why: 'Le tool_result reprend l\'id du bloc tool_use.' },
        ],
        cards: [['Boucle d\'outils', 'tool_use → exécuter → tool_result (tool_use_id) → recommencer jusqu\'à la fin'], ['input_schema', 'Schéma JSON décrivant les paramètres d\'un outil']] },
      { id: 'couts', title: 'Coûts : tokens, cache et batches', min: 5,
        body: `<p>Le prix dépend du <b>modèle</b> et du nombre de <b>tokens d'entrée</b> (ce que vous envoyez) et <b>de sortie</b> (ce que Claude écrit, plus cher). Trois leviers :</p>
          <ul><li><b>Choisir le bon modèle</b> : un petit modèle rapide suffit souvent pour classer ou extraire.</li>
          <li><b>Prompt caching</b> : marquez un long préfixe stable (consignes, documentation) avec <code>cache_control: {"type": "ephemeral"}</code>. Les appels suivants relisent ce préfixe en cache pour une fraction du prix normal. Le cache dure 5 minutes par défaut (1 heure en option, avec une écriture plus chère).</li>
          <li><b>Message Batches</b> : pour des traitements non urgents (analyser 1 000 lignes de journal), l'API de lots coûte <b>50 % moins cher</b>. Les lots se terminent souvent en moins d'une heure ; une requête non traitée en 24 h expire sans être facturée.</li></ul>
          <p><b>Fixer une limite de dépense</b> dans la console et surveiller l'usage : c'est la même discipline que les garde-fous d'un bot.</p>`,
        points: ['Payer à l\'usage : tokens d\'entrée et de sortie', 'Prompt caching pour les longs préfixes stables', 'Batches : −50 %, asynchrone', 'Limite de dépense dans la console'],
        quiz: [
          { q: 'Quand le prompt caching est-il le plus utile ?', o: ['Pour un prompt différent à chaque fois', 'Pour un long préfixe identique réutilisé souvent', 'Pour les images seulement', 'Jamais'], a: 1, why: 'Le cache évite de refacturer plein tarif un préfixe déjà traité.' },
          { q: 'Quel est l\'avantage de l\'API Message Batches ?', o: ['Réponses instantanées', '50 % moins cher pour du traitement asynchrone', 'Modèles exclusifs', 'Pas de clé nécessaire'], a: 1, why: 'Idéal pour les gros volumes non urgents.' },
        ],
        cards: [['Prompt caching', 'cache_control {"type":"ephemeral"} sur un long préfixe stable ; TTL 5 min par défaut'], ['Message Batches', 'Traitement asynchrone à −50 %, requêtes expirées à 24 h non facturées']] },
    ] },
    { id: 'limites', title: 'Limites et bonnes habitudes', icon: 'target', lessons: [
      { id: 'erreurs', title: 'Quand Claude se trompe', min: 5,
        body: `<p>Claude est très capable, mais il peut produire avec assurance une information fausse (une « hallucination ») : une date, une fonction de bibliothèque, un chiffre, une référence.</p>
          <ul><li><b>Faits précis</b> (dates, chiffres, citations) : demandez la source, ou vérifiez. Avec la recherche web activée, demandez des liens.</li>
          <li><b>Code</b> : les tests et l'exécution réelle sont le juge, pas l'assurance du ton.</li>
          <li><b>Connaissances datées</b> : chaque modèle a une date limite d'entraînement ; pour l'actualité, utilisez la recherche web ou fournissez les documents.</li>
          <li><b>Donner une porte de sortie</b> : « si tu n'es pas sûr, dis-le » réduit nettement les inventions.</li>
          <li><b>Domaines à enjeu</b> (santé, droit, fiscalité, investissement) : Claude aide à comprendre et à préparer des questions, la décision et la vérification restent les vôtres ou celles d'un professionnel.</li></ul>
          <p><b>Confidentialité</b> : ne collez pas de mots de passe, clés API ou données personnelles d'autrui. Pour un projet de code, les règles <code>deny</code> et le <code>.gitignore</code> protègent les secrets.</p>`,
        points: ['Vérifier faits précis, fonctions d\'API et chiffres', 'Les tests jugent le code', 'Autoriser « je ne sais pas »', 'Aucun secret dans la conversation'],
        quiz: [
          { q: 'Quelle consigne réduit les inventions ?', o: ['« Réponds vite »', '« Si tu n\'es pas sûr, dis-le »', '« Sois créatif »', '« Ne pose pas de questions »'], a: 1, why: 'Autoriser l\'incertitude évite que le modèle comble les trous.' },
          { q: 'Que faire d\'une clé API dans une conversation ?', o: ['La coller pour que Claude teste', 'Ne jamais la coller ; la garder dans .env', 'La couper en deux messages', 'La chiffrer en base64'], a: 1, why: 'Une clé partagée doit être considérée comme compromise.' },
        ],
        cards: [['Hallucination', 'Information fausse produite avec assurance : vérifier sources, docs, tests'], ['Porte de sortie', '« Si tu n\'es pas sûr, dis-le » réduit les inventions']] },
    ] },
  );

  C.workshop.push(
    { id: 'w7', title: 'La stratégie miracle', bad: 'Donne-moi une stratégie de trading rentable.', goal: 'Vous débutez votre bot et voulez une première stratégie à étudier, pas un conseil d\'investissement.',
      good: 'Je suis débutant et je construis un bot de trading pour apprendre (paper trading uniquement).\nPropose-moi 3 stratégies simples, classiques et faciles à backtester sur des bougies journalières de BTC/USDT.\nPour chacune : la règle exacte d\'entrée/sortie, l\'idée économique derrière, dans quel type de marché elle souffre, et les paramètres à ne pas sur-optimiser.\nNe me promets aucun rendement ; termine par les pièges de backtest à éviter.',
      check: ['Contexte débutant et paper trading', 'Demande d\'options comparées plutôt qu\'une « bonne réponse »', 'Format par stratégie', 'Faiblesses demandées', 'Refus explicite des promesses de rendement'] },
    { id: 'w8', title: 'L\'erreur Python', bad: 'Ça plante, pourquoi ?', goal: 'Votre script de backtest affiche KeyError: \'close\' en lisant votre CSV.',
      good: 'Mon script backtest.py plante à la ligne 12 avec :\n<erreur>\nTraceback… KeyError: \'close\'\n</erreur>\nLe CSV a été créé par fetch_ohlcv puis df.to_csv (ses 3 premières lignes : …).\nExplique la cause probable en termes simples, puis propose la correction minimale. Je suis débutant : dis-moi aussi comment j\'aurais pu le diagnostiquer seul.',
      check: ['Message d\'erreur complet', 'Ligne et fichier', 'Données d\'entrée montrées', 'Explication avant correctif', 'Demande d\'apprendre à diagnostiquer'] },
    { id: 'w9', title: 'La revue complaisante', bad: 'Mon backtest est bon ?', goal: 'Votre backtest affiche +400 % en 2 ans avec un Sharpe de 4 : vous voulez une critique sérieuse.',
      good: 'Voici mon backtest (@backtest.py) et ses résultats : +400 % sur 2 ans, Sharpe 4, 600 trades.\nAgis comme un quant sceptique : liste tout ce qui pourrait rendre ce résultat trompeur (look-ahead, frais, slippage, surapprentissage, période choisie, données).\nPour chaque point : comment le vérifier concrètement dans mon code. Classe par probabilité. Ne modifie rien.',
      check: ['Fichier et chiffres fournis', 'Rôle sceptique demandé', 'Liste de pistes concrètes', 'Méthode de vérification', 'Pas de modification'] },
    { id: 'w10', title: 'Comprendre un concept', bad: 'C\'est quoi le drawdown ?', goal: 'Vous voulez vraiment comprendre et retenir la notion, pas juste une définition.',
      good: 'Explique-moi le drawdown maximal comme à un débutant en finance :\n1. une définition en une phrase ;\n2. un exemple chiffré avec un capital de 1 000 € ;\n3. pourquoi c\'est important pour un bot de trading ;\n4. la formule en Python avec pandas.\nTermine par 3 questions pour vérifier que j\'ai compris, sans donner les réponses.',
      check: ['Niveau indiqué', 'Structure en étapes', 'Exemple chiffré', 'Lien avec votre projet', 'Questions de vérification'] },
  );

  C.challenges = [
    { id: 'd1', level: 'Premiers pas', title: 'Explorer un projet inconnu', min: 10, goal: 'Apprendre à faire comprendre un dossier à Claude avant d\'y toucher.', steps: ['Ouvrez un terminal dans un dossier de code (par exemple le code de cette application).', 'Lancez claude.', 'Demandez : « Explique-moi la structure de ce projet et comment les fichiers communiquent. Ne modifie rien. »', 'Posez une question de suivi sur un fichier précis avec @.'], check: 'vous savez décrire le rôle de 3 fichiers.' },
    { id: 'd2', level: 'Premiers pas', title: 'Créer un CLAUDE.md', min: 10, goal: 'Donner une mémoire durable à un projet.', steps: ['Dans votre dossier bot-trading, lancez /init.', 'Ajoutez à la main 3 règles (niveau débutant, commande de test, interdit .env).', 'Ouvrez une nouvelle session et demandez « quelles sont les règles de ce projet ? ».'], check: 'Claude cite vos règles sans que vous les répétiez.' },
    { id: 'd3', level: 'Premiers pas', title: 'Mode plan', min: 15, goal: 'Faire planifier avant de coder.', steps: ['Passez en mode plan avec Maj+Tab.', 'Demandez un plan pour télécharger l\'historique BTC/USDT et le sauver en CSV.', 'Corrigez le plan (ajoutez une contrainte), puis approuvez-le.'], check: 'un fichier CSV de bougies existe et vous comprenez chaque étape du code.' },
    { id: 'd4', level: 'Méthode', title: 'Test d\'abord', min: 20, goal: 'Construire une fonction fiable par les tests.', steps: ['Demandez des tests pytest pour position_size, sans implémentation.', 'Lancez pytest : les tests échouent.', 'Demandez l\'implémentation sans modifier les tests.', 'Relancez pytest.'], check: 'tous les tests passent et vous avez lu chaque test.' },
    { id: 'd5', level: 'Méthode', title: 'Revenir en arrière', min: 5, goal: 'Ne plus avoir peur des modifications.', steps: ['Laissez Claude modifier un fichier.', 'Appuyez deux fois sur Échap (ou /rewind) et revenez à un checkpoint précédent.', 'Vérifiez avec git diff que le fichier est revenu à son état.'], check: 'vous avez annulé une modification sans rien perdre.' },
    { id: 'd6', level: 'Méthode', title: 'Gérer le contexte', min: 5, goal: 'Garder des sessions efficaces.', steps: ['Après une longue session, tapez /context pour voir l\'occupation.', 'Utilisez /compact avec un focus (« garde les décisions sur l\'architecture »).', 'Pour une tâche sans rapport, utilisez /clear.'], check: 'vous savez quand compacter et quand repartir de zéro.' },
    { id: 'd7', level: 'Configuration', title: 'Protéger un secret', min: 10, goal: 'Empêcher Claude de lire .env.', steps: ['Créez un fichier .env factice (CLE=test).', 'Ajoutez "Read(./.env)" dans permissions.deny de .claude/settings.json.', 'Demandez à Claude de lire .env.'], check: 'Claude Code refuse la lecture.' },
    { id: 'd8', level: 'Configuration', title: 'Votre premier skill', min: 15, goal: 'Automatiser une consigne récurrente.', steps: ['Créez ~/.claude/skills/fiche-concept/SKILL.md avec un name, une description (quoi + quand) et un format de fiche.', 'Dans une nouvelle session, demandez une fiche sur « le slippage ».', 'Vérifiez que le format du skill est respecté.'], check: 'le skill se déclenche sans que vous le nommiez.' },
    { id: 'd9', level: 'Configuration', title: 'Un hook de tests', min: 15, goal: 'Faire vérifier chaque modification automatiquement.', steps: ['Avec /hooks (ou settings.json), ajoutez un hook PostToolUse, matcher Edit|Write, commande pytest -q 1>&2 || exit 2.', 'Demandez une petite modification de code.', 'Observez le résultat des tests après la modification.'], check: 'les tests tournent seuls après chaque édition.' },
    { id: 'd10', level: 'Avancé', title: 'Un sous-agent relecteur', min: 15, goal: 'Déléguer une revue sans polluer le contexte.', steps: ['Créez .claude/agents/quant-sceptique.md (description : relit un backtest pour trouver biais et erreurs ; outils en lecture seule).', 'Demandez « fais relire backtest.py par le quant sceptique ».'], check: 'vous recevez un rapport de revue venant du sous-agent.' },
    { id: 'd11', level: 'Avancé', title: 'Claude dans un script', min: 10, goal: 'Utiliser Claude Code sans session interactive.', steps: ['Lancez : claude -p "résume les 20 dernières lignes de logs/bot.log en 3 puces"', 'Essayez --output-format json.'], check: 'vous obtenez un résumé directement dans le terminal.' },
    { id: 'd12', level: 'Avancé', title: 'Premier appel API', min: 20, goal: 'Appeler Claude depuis Python.', steps: ['Créez une clé sur la console Claude et mettez-la dans ANTHROPIC_API_KEY (jamais dans le code).', 'Fixez une limite de dépense dans la console.', 'Exécutez l\'exemple de la leçon « Premier appel à l\'API ».'], check: 'votre script affiche la réponse de Claude.' },
  ];

  C.cheats.push(
    { cat: 'API Claude (Python)', items: [
      ['pip install anthropic', 'Installer le SDK'], ['anthropic.Anthropic()', 'Client (lit ANTHROPIC_API_KEY)'], ['client.messages.create(...)', 'Envoyer des messages'], ['max_tokens', 'Paramètre obligatoire'],
      ['block.type == "text"', 'Lire le texte de la réponse'], ['tools=[{name, description, input_schema}]', 'Déclarer des outils'], ['stop_reason == "tool_use"', 'Claude demande un outil'], ['{"type": "tool_result", "tool_use_id": …}', 'Renvoyer le résultat'],
      ['cache_control: {"type": "ephemeral"}', 'Mettre un préfixe en cache'], ['Message Batches', 'Traitement asynchrone −50 %'] ] },
    { cat: 'Projet bot de trading', items: [
      ['"deny": ["Read(./.env)"]', 'Interdire la lecture des clés'], ['PostToolUse + Edit|Write → pytest -q 1>&2 || exit 2', 'Tests après chaque modification (échecs transmis à Claude)'], ['/security-review', 'Revue de sécurité des changements'], ['/output-style', 'Style Learning pour apprendre'] ] },
  );
})();
