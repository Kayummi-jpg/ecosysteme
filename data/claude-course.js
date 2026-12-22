/* Cours « Maîtriser Claude & Claude Code »
   Contenu vérifié sur la documentation officielle (code.claude.com, platform.claude.com) le 20/12/2026.
   Claude Code évolue vite : en cas de doute, /help et code.claude.com/docs font foi.
   Format : chapitres → leçons { id, title, min, body (HTML), points[], quiz[{q, o[], a, why}], cards[[recto, verso]] }
   Pour enrichir : ajoutez des leçons À LA FIN d'un chapitre (la progression est mémorisée par id). */
window.ECO_CLAUDE = {
  chapters: [
    /* ================================================================ */
    { id: 'bases', title: 'Les bases de Claude', icon: 'sparkles', lessons: [
      { id: 'modeles', title: 'Claude, les modèles et où les utiliser', min: 5,
        body: `<p><b>Claude</b> est la famille de modèles d'IA d'Anthropic. On l'utilise à trois endroits :</p>
          <ul><li><b>claude.ai</b> et les applications (web, ordinateur, iPhone) pour discuter, écrire, analyser des fichiers ;</li>
          <li><b>Claude Code</b>, un agent qui travaille directement dans vos dossiers : il lit, modifie et exécute du code ;</li>
          <li><b>l'API</b> (plateforme développeurs) pour intégrer Claude dans vos propres programmes.</li></ul>
          <p>La famille actuelle (Claude 5) comprend plusieurs modèles :</p>
          <ul><li><b>Opus 5.6</b> : le modèle recommandé pour la plupart des usages, notamment le code et le travail d'agent de longue durée ;</li>
          <li><b>Sonnet 5.6</b> : l'équilibre entre vitesse et intelligence, idéal pour le travail courant ;</li>
          <li><b>Haiku 5.5</b> : rapide et économique, parfait pour les gros volumes, les tâches simples ou les sous-agents ;</li>
          <li><b>Fable 5.2</b> : pour le raisonnement le plus exigeant et les tâches d'agent très longues.</li></ul>
          <p>Règle pratique : commencez avec le modèle par défaut, descendez vers Sonnet ou Haiku quand la tâche est simple et répétitive, montez vers Opus quand Claude se trompe sur une tâche difficile.</p>`,
        points: ['claude.ai = discuter ; Claude Code = agent qui agit dans vos fichiers ; API = intégrer Claude dans un programme', 'Opus = le choix recommandé au quotidien, Sonnet = équilibre, Haiku = rapide et économique, Fable = le plus puissant', 'Choisir le modèle selon la difficulté de la tâche, pas par habitude'],
        quiz: [
          { q: 'Quel outil permet à Claude de modifier et d\'exécuter le code de votre projet ?', o: ['claude.ai', 'Claude Code', 'Haiku', 'Un Artifact'], a: 1, why: 'Claude Code est l\'agent qui travaille directement dans vos dossiers.' },
          { q: 'Pour des tâches simples lancées en grand nombre, quel modèle est le plus adapté ?', o: ['Opus', 'Haiku', 'Toujours le plus gros', 'Aucun'], a: 1, why: 'Haiku est rapide et économique.' },
        ],
        cards: [['Les 3 façons d\'utiliser Claude', 'claude.ai / applis, Claude Code (agent dans vos fichiers), API (programmes)'], ['Opus vs Sonnet vs Haiku', 'Opus : recommandé pour la plupart des usages · Sonnet : équilibre coût/qualité · Haiku : rapide et économique · Fable : le plus exigeant']] },
      { id: 'claudeai', title: 'claude.ai : projets, artifacts, connecteurs', min: 4,
        body: `<p>Dans claude.ai, quelques fonctions changent complètement l'usage :</p>
          <ul><li><b>Projets</b> : un espace par sujet avec des fichiers et des instructions communes à toutes les conversations du projet. Idéal pour un cours, un mémoire, un client.</li>
          <li><b>Artifacts</b> : Claude produit un document, une page ou une petite application affichée à côté de la conversation, que vous pouvez modifier et partager.</li>
          <li><b>Connecteurs</b> : relient Claude à vos outils (agenda, e-mails, Drive…) grâce au protocole MCP (voir le chapitre MCP).</li>
          <li><b>Mémoire</b> et <b>instructions</b> : Claude retient du contexte entre les conversations ; vos instructions (réglages) et les skills règlent le ton des réponses.</li>
          <li><b>Recherche</b> : Claude consulte de nombreuses sources sur le web et rédige une synthèse citée.</li>
          <li><b>Skills</b> : les compétences ajoutées à votre compte sont aussi utilisables dans Claude Code.</li></ul>
          <p>Astuce : si vous répétez les mêmes consignes dans chaque conversation, mettez-les dans les instructions d'un Projet.</p>`,
        points: ['Projet = fichiers + instructions partagés par toutes ses conversations', 'Artifact = contenu produit à côté du chat (doc, page, mini-app)', 'Connecteurs = Claude relié à vos outils via MCP'],
        quiz: [{ q: 'Vous répétez les mêmes consignes à chaque conversation sur votre mémoire. Que faire ?', o: ['Les recopier à chaque fois', 'Créer un Projet avec ces instructions', 'Changer de modèle', 'Utiliser Haiku'], a: 1, why: 'Les instructions d\'un Projet s\'appliquent à toutes ses conversations.' }],
        cards: [['Projet (claude.ai)', 'Espace par sujet : fichiers + instructions communes à toutes les conversations'], ['Artifact', 'Document, page ou mini-application que Claude crée à côté de la conversation']] },
      { id: 'contexte', title: 'Le contexte : la mémoire de travail de Claude', min: 5,
        body: `<p>Claude ne « se souvient » que de ce qui est dans sa <b>fenêtre de contexte</b> : vos messages, ses réponses, les fichiers lus, les résultats des commandes. Elle se mesure en <b>tokens</b> (morceaux de mots).</p>
          <p>Conséquences pratiques :</p>
          <ul><li>Plus une conversation est longue et encombrée, moins Claude est précis : les informations importantes sont noyées.</li>
          <li><b>Changer de sujet = nouvelle conversation</b> (dans Claude Code : <code>/clear</code>).</li>
          <li>Claude Code peut <b>compacter</b> : il résume l'historique pour libérer de la place (<code>/compact</code>, ou automatiquement).</li>
          <li><code>/context</code> affiche ce qui occupe le contexte (fichiers, outils, skills…).</li></ul>
          <p>Les modèles Claude 5 <b>réfléchissent</b> avant de répondre (réflexion étendue, adaptative). On règle l'intensité avec l'<b>effort</b> (<code>/effort low … max</code>) ; écrire <b>ultrathink</b> dans un message demande une réflexion plus poussée pour ce tour.</p>`,
        points: ['Le contexte = tout ce que Claude voit dans la conversation, mesuré en tokens', 'Un contexte propre et ciblé donne de meilleures réponses', 'L\'effort règle la profondeur de réflexion ; « ultrathink » la pousse pour un tour'],
        quiz: [
          { q: 'Vous passez d\'un bug à une tâche sans rapport dans Claude Code. Le meilleur réflexe ?', o: ['Continuer dans la même conversation', '/clear pour repartir d\'un contexte vide', 'Passer en Haiku', 'Écrire en majuscules'], a: 1, why: 'Un contexte encombré par une tâche précédente dégrade la qualité.' },
          { q: 'Quel mot dans un prompt demande une réflexion plus poussée pour ce tour ?', o: ['« réfléchis bien »', '« ultrathink »', '« urgent »', '« think hard »'], a: 1, why: 'Seul « ultrathink » est reconnu ; les formules comme « think hard » ne le sont pas.' },
        ],
        cards: [['Fenêtre de contexte', 'Tout ce que Claude « voit » : messages, réponses, fichiers lus, résultats ; mesurée en tokens'], ['/effort', 'Règle la profondeur de réflexion : low, medium, high, xhigh, max'], ['ultrathink', 'Mot à écrire dans un prompt pour demander une réflexion plus poussée sur ce tour']] },
    ] },

    /* ================================================================ */
    { id: 'prompt', title: 'Bien prompter', icon: 'edit', lessons: [
      { id: 'clair', title: 'Être clair, direct et donner le pourquoi', min: 6,
        body: `<p>Imaginez Claude comme un <b>collègue brillant qui arrive le premier jour</b> : il sait beaucoup de choses, mais rien de votre situation. Test simple : un humain qui lirait seulement votre prompt saurait-il quoi faire ?</p>
          <p>Un bon prompt précise :</p>
          <ul><li><b>l'objectif</b> (à quoi servira le résultat) ;</li>
          <li><b>le public</b> (pour qui) ;</li>
          <li><b>le contexte</b> utile (ce que Claude ne peut pas deviner) ;</li>
          <li><b>le pourquoi des contraintes</b> : « Pas plus de 120 mots, <i>car ce sera lu sur téléphone</i> » marche mieux que « 120 mots max ». Claude généralise à partir de la raison.</li>
          <li><b>le format attendu</b> (liste, tableau, e-mail, JSON…).</li></ul>
          <p class="muted">Faible : « Résume ce texte. »<br>Fort : « Résume cet article pour mon groupe de TD (L2 éco) qui ne l'a pas lu : 5 puces, les chiffres clés en gras, une phrase finale sur la limite principale de l'étude. »</p>`,
        points: ['Objectif, public, contexte, format', 'Expliquer POURQUOI une contrainte existe', 'Test : un humain sans contexte comprendrait-il la demande ?'],
        quiz: [
          { q: 'Laquelle de ces consignes sera la mieux suivie ?', o: ['« JAMAIS de listes !!! »', '« Rédige en paragraphes, car le texte sera lu à voix haute »', '« Pas de listes »', '« Fais court »'], a: 1, why: 'Donner la raison aide Claude à appliquer l\'intention, pas seulement la règle.' },
        ],
        cards: [['Les 4 ingrédients d\'un prompt clair', 'Objectif · public · contexte utile · format attendu (+ le pourquoi des contraintes)'], ['Règle du « collègue nouveau »', 'Écrire comme pour un collègue brillant qui ne connaît rien de votre situation']] },
      { id: 'exemples', title: 'Exemples et format de sortie', min: 5,
        body: `<p>Donner <b>des exemples</b> (« multishot ») est l'un des moyens les plus fiables d'obtenir le bon ton et le bon format. Donnez-en 3 à 5, variés, et entourez-les clairement (par ex. <code>&lt;exemple&gt;…&lt;/exemple&gt;</code>).</p>
          <p>Pour le format :</p>
          <ul><li><b>Dites quoi faire plutôt que quoi éviter</b> : « écris en paragraphes fluides » plutôt que « n'utilise pas de markdown ».</li>
          <li>Décrivez la forme exacte : nombre de parties, longueur, titres, tableau…</li>
          <li>Pour des données à réutiliser, demandez du JSON avec un schéma (ou les <i>structured outputs</i> de l'API).</li>
          <li>La longueur des réponses varie selon le modèle : <b>demandez explicitement la concision</b> si vous la voulez.</li></ul>`,
        points: ['3–5 exemples variés et bien délimités', 'Formuler positivement : ce qu\'il faut faire', 'Demander explicitement la concision'],
        quiz: [{ q: 'Quelle consigne est la plus efficace ?', o: ['« N\'utilise pas de markdown »', '« Réponds en paragraphes de prose, sans titres »', '« Pas de puces, pas de gras, pas de titres »', '« Évite le formatage »'], a: 1, why: 'Une instruction positive décrit le résultat voulu.' }],
        cards: [['Multishot', 'Donner 3–5 exemples du résultat attendu, délimités (ex. balises <exemple>)'], ['Consigne positive', 'Dire ce qu\'il faut faire (« écris en prose ») plutôt que ce qu\'il faut éviter']] },
      { id: 'xml', title: 'Structurer avec des balises XML et de longs documents', min: 5,
        body: `<p>Quand un prompt mélange consignes, contexte, exemples et données, séparez-les avec des <b>balises XML</b> : Claude sait exactement ce qui est quoi.</p>
          <pre><code>&lt;contexte&gt;Je prépare un oral de 10 min…&lt;/contexte&gt;
&lt;document&gt;…texte collé…&lt;/document&gt;
&lt;consignes&gt;
1. Dégage 3 idées clés
2. Propose un plan en 3 parties
&lt;/consignes&gt;</code></pre>
          <p>Les noms de balises sont libres, mais restez cohérent et faites-y référence (« en t'appuyant sur &lt;document&gt; »).</p>
          <p><b>Longs documents</b> : placez les documents <b>en haut</b> du prompt et votre question <b>à la fin</b>. Avec plusieurs documents, entourez chacun d'une balise avec sa source. Demander d'abord à Claude d'extraire les citations pertinentes, puis de répondre, améliore la précision.</p>`,
        points: ['Balises XML = séparer consignes / contexte / données / exemples', 'Documents en haut, question en bas', 'Faire extraire les citations utiles avant de répondre'],
        quiz: [{ q: 'Avec un long PDF collé, où placer votre question ?', o: ['Au début', 'À la fin, après le document', 'Au milieu', 'Peu importe'], a: 1, why: 'Documents en haut, question à la fin donne de meilleurs résultats.' }],
        cards: [['Pourquoi des balises XML ?', 'Séparer clairement consignes, contexte, exemples et données dans un prompt'], ['Long document : ordre conseillé', 'Document(s) en haut, question/consignes à la fin']] },
      { id: 'avance', title: 'Rôle, réflexion et chaînage', min: 6,
        body: `<ul><li><b>Rôle</b> : dans un prompt système (ou les instructions d'un Projet), définir un rôle et un périmètre (« Tu es correcteur de copies de droit L1… ») oriente vocabulaire, exigence et ton.</li>
          <li><b>Réflexion</b> : les modèles Claude 5 réfléchissent déjà ; pour pousser la réflexion, réglez l'<b>effort</b> plutôt que de réclamer le raisonnement détaillé dans la réponse (certains modèles peuvent le refuser).</li>
          <li><b>Chaîner les prompts</b> : découpez une grosse tâche en étapes (extraire → analyser → rédiger → relire) et donnez à chaque étape le résultat de la précédente. Plus fiable qu'un prompt géant.</li>
          <li><b>Préremplissage</b> (commencer la réponse de Claude à sa place) : plus pris en charge par l'API depuis les modèles 4.6 ; utilisez des consignes de format directes ou des sorties structurées.</li>
          <li><b>Pas de sur-insistance</b> : les MAJUSCULES et « CRITIQUE !!! » ne sont plus utiles avec les modèles récents, qui suivent les instructions de près ; cela peut même les rendre trop rigides.</li></ul>`,
        points: ['Rôle + périmètre dans le prompt système', 'Découper les grosses tâches en étapes chaînées', 'Pas de MAJUSCULES : être précis suffit'],
        quiz: [
          { q: 'Rédiger un dossier complet en une seule demande donne un résultat moyen. Que faire ?', o: ['Écrire la demande en majuscules', 'Chaîner : plan → parties → relecture', 'Changer de langue', 'Ajouter « c\'est très important »'], a: 1, why: 'Découper en étapes rend chaque étape plus fiable.' },
          { q: 'Sur les modèles récents, le préremplissage de la réponse est…', o: ['Indispensable', 'Plus pris en charge, remplacé par des consignes de format ou des sorties structurées', 'Obligatoire pour le JSON', 'Interdit sur claude.ai uniquement'], a: 1, why: 'Depuis les modèles 4.6, l\'API refuse une réponse préremplie.' },
        ],
        cards: [['Chaînage de prompts', 'Découper une tâche en étapes ; chaque étape reçoit le résultat de la précédente'], ['MAJUSCULES / « CRITIQUE » ?', 'Inutile avec les modèles récents : être précis suffit, sinon risque de rigidité']] },
      { id: 'iterer', title: 'Itérer comme un pro', min: 4,
        body: `<p>Un bon prompt se construit en <b>testant</b> :</p>
          <ol><li>Écrivez une première version simple.</li>
          <li>Regardez où la réponse dévie : ton ? format ? informations manquantes ?</li>
          <li>Corrigez <b>la cause</b> (contexte manquant, consigne ambiguë), pas le symptôme.</li>
          <li>Gardez vos meilleurs prompts (notes, instructions de Projet, skills).</li></ol>
          <p>Astuces : demandez à Claude « Quelles informations te manque-t-il pour bien faire ? », ou « Pose-moi des questions avant de commencer ». Et faites-lui critiquer son propre brouillon avec des critères précis.</p>`,
        points: ['Tester, observer l\'écart, corriger la cause', 'Faire poser des questions à Claude avant une grosse tâche', 'Capitaliser : instructions de Projet, skills'],
        quiz: [{ q: 'La réponse a le bon fond mais un ton trop familier. Meilleure correction ?', o: ['Recommencer la conversation sans rien changer', 'Préciser le public et le registre attendus, avec un court exemple', 'Ajouter « sois meilleur »', 'Changer de modèle'], a: 1, why: 'On corrige la cause : le registre n\'était pas spécifié.' }],
        cards: [['Question magique avant une grosse tâche', '« Pose-moi les questions nécessaires avant de commencer »']] },
    ] },

    /* ================================================================ */
    { id: 'cc-start', title: 'Démarrer avec Claude Code', icon: 'zap', lessons: [
      { id: 'install', title: 'Installer et lancer', min: 5,
        body: `<p><b>Installation</b> (installateur natif, mises à jour automatiques) :</p>
          <ul><li>Windows (PowerShell) : <code>irm https://claude.ai/install.ps1 | iex</code></li>
          <li>macOS / Linux : <code>curl -fsSL https://claude.ai/install.sh | bash</code></li>
          <li>Autres : <code>winget install Anthropic.ClaudeCode</code>, Homebrew, ou npm <code>npm install -g @anthropic-ai/claude-code</code>.</li></ul>
          <p>Sous Windows, installer <b>Git for Windows</b> est recommandé. Il faut un compte payant (Pro, Max, Ultra, Team, Enterprise) ou la Console API ; l'offre gratuite de claude.ai ne donne pas accès à Claude Code.</p>
          <p><b>Lancer</b> : ouvrez un terminal <b>dans le dossier du projet</b> et tapez <code>claude</code>. Utiles : <code>claude --version</code>, <code>claude update</code>, <code>claude doctor</code>.</p>
          <p><b>Où l'utiliser</b> : terminal, application de bureau (onglet Code), web (claude.ai/code), extensions VS Code et JetBrains. Les réglages <code>~/.claude</code> sont partagés.</p>
          <p><b>Reprendre</b> : <code>claude -c</code> reprend la dernière conversation du dossier, <code>claude -r</code> permet d'en choisir une.</p>`,
        points: ['Windows : irm https://claude.ai/install.ps1 | iex', 'Toujours lancer claude dans le dossier du projet', 'claude -c = reprendre la dernière conversation'],
        quiz: [
          { q: 'Comment reprendre la dernière conversation dans le dossier courant ?', o: ['claude --new', 'claude -c', 'claude -p', '/init'], a: 1, why: '-c (ou --continue) reprend la plus récente.' },
          { q: 'Peut-on utiliser Claude Code avec l\'offre gratuite de claude.ai ?', o: ['Oui', 'Non : il faut une offre payante ou la Console API', 'Seulement sur Windows', 'Seulement le week-end'], a: 1, why: 'L\'offre gratuite n\'inclut pas Claude Code.' },
        ],
        cards: [['Installer Claude Code sous Windows', 'PowerShell : irm https://claude.ai/install.ps1 | iex'], ['claude -c / claude -r', '-c : reprendre la dernière conversation du dossier · -r : choisir une conversation à reprendre'], ['claude doctor', 'Diagnostic de l\'installation']] },
      { id: 'interface', title: 'Les gestes de base', min: 6,
        body: `<table class="list"><tr><td><code>@fichier</code></td><td>mentionner un fichier (autocomplétion) pour le mettre dans le contexte</td></tr>
          <tr><td><code>!commande</code></td><td>mode shell : exécute la commande et ajoute le résultat au contexte</td></tr>
          <tr><td><code>/</code></td><td>commandes et skills</td></tr>
          <tr><td><b>Échap</b></td><td>interrompre Claude en cours de route (le travail fait est conservé)</td></tr>
          <tr><td><b>Échap Échap</b></td><td>prompt vide : menu pour revenir en arrière (rewind)</td></tr>
          <tr><td><b>Maj+Tab</b></td><td>changer de mode de permission (normal → acceptation des modifications → plan…)</td></tr>
          <tr><td><b>Ctrl+V</b> (Alt+V sous Windows)</td><td>coller une image (capture d'écran, maquette)</td></tr>
          <tr><td><b>\\</b> puis Entrée, ou Ctrl+J</td><td>saut de ligne dans le message</td></tr>
          <tr><td><b>Ctrl+R</b></td><td>rechercher dans l'historique de vos messages</td></tr>
          <tr><td><b>Ctrl+B</b></td><td>passer une commande ou un agent en cours en arrière-plan</td></tr>
          <tr><td><b>Ctrl+C</b> ×2 ou Ctrl+D ×2</td><td>quitter</td></tr></table>
          <p>Le réflexe le plus important : <b>Échap dès que Claude part dans la mauvaise direction</b>, puis recadrez.</p>`,
        points: ['@ = fichier, ! = shell, / = commandes', 'Échap pour corriger tôt, Échap Échap pour revenir en arrière', 'Maj+Tab change le mode de permission'],
        quiz: [
          { q: 'Claude part dans une mauvaise direction. Quel geste ?', o: ['Attendre la fin', 'Échap puis recadrer', 'Fermer le terminal', 'Ctrl+V'], a: 1, why: 'Échap interrompt en gardant le travail déjà fait.' },
          { q: 'Que fait « !npm test » ?', o: ['Rien', 'Exécute la commande et met le résultat dans le contexte', 'Supprime les tests', 'Ouvre un fichier'], a: 1, why: '! active le mode shell.' },
        ],
        cards: [['@ dans Claude Code', 'Mentionner un fichier pour l\'ajouter au contexte'], ['! dans Claude Code', 'Mode shell : exécute une commande, sortie ajoutée au contexte'], ['Échap Échap', 'Prompt vide : ouvre le menu rewind (revenir à un point précédent)'], ['Maj+Tab', 'Fait défiler les modes de permission (normal, acceptEdits, plan…)']] },
      { id: 'permissions', title: 'Les modes de permission', min: 5,
        body: `<p>Claude Code demande l'autorisation avant les actions sensibles. Le <b>mode</b> règle ce comportement :</p>
          <ul><li><b>default</b> : demande avant de modifier ou d'exécuter.</li>
          <li><b>acceptEdits</b> : accepte automatiquement les modifications de fichiers et les commandes de fichiers courantes (mkdir, mv, cp…) dans le dossier de travail.</li>
          <li><b>plan</b> : exploration ; Claude lit et rédige un plan, en principe sans modifier vos fichiers avant votre accord (une commande shell peut toutefois les changer). Idéal pour les grosses tâches.</li>
          <li><b>auto</b> : un classificateur examine les actions risquées et laisse passer le reste (mode de départ par défaut sur les versions récentes du terminal et de VS Code).</li>
          <li><b>bypassPermissions</b> : ne demande presque plus rien ; seulement dans un environnement isolé (conteneur, machine jetable).</li></ul>
          <p>On change de mode avec <b>Maj+Tab</b>, au lancement avec <code>--permission-mode plan</code>, ou par défaut dans les réglages. <code>/permissions</code> gère les règles « toujours autoriser / demander / refuser ».</p>`,
        points: ['plan = explorer et planifier sans rien modifier', 'acceptEdits = modifications de fichiers acceptées automatiquement', 'bypassPermissions seulement dans un environnement isolé'],
        quiz: [{ q: 'Vous voulez que Claude étudie le projet et propose une stratégie AVANT de toucher au code. Quel mode ?', o: ['acceptEdits', 'plan', 'bypassPermissions', 'dontAsk'], a: 1, why: 'Le mode plan est en lecture seule jusqu\'à votre accord.' }],
        cards: [['Mode plan', 'Lecture seule : Claude explore et propose un plan avant toute modification'], ['Mode acceptEdits', 'Les modifications de fichiers sont acceptées sans demander'], ['bypassPermissions', 'Presque aucune demande : uniquement dans un environnement isolé']] },
      { id: 'commandes', title: 'Les commandes essentielles', min: 6,
        body: `<table class="list">
          <tr><td><code>/init</code></td><td>crée un CLAUDE.md décrivant le projet</td></tr>
          <tr><td><code>/clear</code></td><td>nouvelle conversation, contexte vide</td></tr>
          <tr><td><code>/compact [focus]</code></td><td>résume la conversation pour libérer du contexte</td></tr>
          <tr><td><code>/context</code></td><td>visualise l'occupation du contexte</td></tr>
          <tr><td><code>/model</code> · <code>/effort</code></td><td>changer de modèle · régler la réflexion</td></tr>
          <tr><td><code>/rewind</code></td><td>revenir à un point précédent (code et/ou conversation)</td></tr>
          <tr><td><code>/resume</code></td><td>reprendre une ancienne session</td></tr>
          <tr><td><code>/plan</code></td><td>passer en mode plan avec une tâche</td></tr>
          <tr><td><code>/memory</code></td><td>éditer CLAUDE.md et la mémoire automatique</td></tr>
          <tr><td><code>/permissions</code> · <code>/config</code></td><td>règles d'autorisation · réglages</td></tr>
          <tr><td><code>/mcp</code> · <code>/plugin</code> · <code>/hooks</code> · <code>/skills</code></td><td>gérer les extensions</td></tr>
          <tr><td><code>/code-review</code> · <code>/security-review</code></td><td>faire relire les changements</td></tr>
          <tr><td><code>/usage</code> · <code>/status</code> · <code>/doctor</code></td><td>consommation · état · diagnostic</td></tr>
          <tr><td><code>/btw</code></td><td>poser une question annexe sans détourner la tâche</td></tr>
          <tr><td><code>/help</code></td><td>liste complète</td></tr></table>`,
        points: ['/init au début d\'un projet', '/clear entre deux tâches, /compact dans une longue tâche', '/rewind pour annuler une mauvaise piste'],
        quiz: [
          { q: 'Quelle commande crée un fichier CLAUDE.md pour le projet ?', o: ['/memory', '/init', '/config', '/start'], a: 1, why: '/init analyse le projet et rédige CLAUDE.md.' },
          { q: 'La conversation est longue mais la tâche n\'est pas finie. Pour libérer de la place sans perdre le fil ?', o: ['/clear', '/compact', '/exit', '/rewind'], a: 1, why: '/compact résume ; /clear efface tout.' },
        ],
        cards: [['/compact vs /clear', '/compact : résume pour libérer du contexte · /clear : repart de zéro'], ['/rewind', 'Revenir à un point précédent : code, conversation, ou les deux'], ['/context', 'Visualiser ce qui occupe la fenêtre de contexte']] },
    ] },

    /* ================================================================ */
    { id: 'methode', title: 'Bien travailler avec Claude Code', icon: 'check', lessons: [
      { id: 'workflow', title: 'Explorer, planifier, coder, vérifier', min: 6,
        body: `<p>Pour toute tâche non triviale, une séquence éprouvée :</p>
          <ol><li><b>Explorer</b> : « Lis les fichiers liés à l'authentification et explique-moi comment ça marche. Ne modifie rien. »</li>
          <li><b>Planifier</b> : en mode plan (Maj+Tab ou <code>/plan</code>), faites proposer une approche. Discutez-la, corrigez-la.</li>
          <li><b>Coder</b> : validez le plan, laissez Claude implémenter.</li>
          <li><b>Vérifier</b> : tests, captures, exécution réelle. Puis commit.</li></ol>
          <p>Pour une petite correction évidente, inutile de tout faire : demandez directement.</p>
          <p>Soyez <b>précis</b> : « ajoute un test pour le cas où l'utilisateur est déconnecté, dans tests/auth.test.js, sans mock » vaut mieux que « ajoute des tests ». Indiquez fichiers, contraintes, exemples existants à imiter.</p>`,
        points: ['Explorer → planifier → coder → vérifier pour les grosses tâches', 'Préciser fichiers, contraintes et modèles à imiter', 'Petite tâche évidente : demander directement'],
        quiz: [{ q: 'Pour une grosse fonctionnalité, quelle première étape ?', o: ['« Code-la »', 'Faire explorer le code existant sans rien modifier', 'Passer en bypassPermissions', 'Ouvrir 5 sessions'], a: 1, why: 'Comprendre l\'existant avant de planifier évite les fausses pistes.' }],
        cards: [['Séquence pour une tâche complexe', 'Explorer (sans modifier) → planifier (mode plan) → coder → vérifier → commit']] },
      { id: 'verifier', title: 'Donner un moyen de vérifier', min: 5,
        body: `<p>Le levier le plus puissant : <b>donner à Claude un moyen de vérifier son travail</b>. Sans cela, il ne peut que supposer que c'est juste.</p>
          <ul><li>des <b>tests</b> à faire passer (« écris d'abord les tests, vérifie qu'ils échouent, puis implémente ») ;</li>
          <li>une <b>commande</b> qui doit réussir (build, lint) ;</li>
          <li>une <b>capture d'écran</b> de la maquette à reproduire, ou du bug ;</li>
          <li>le <b>résultat attendu</b> : dites ce que « réparé » veut dire.</li></ul>
          <p><b>Corrigez tôt</b> : Échap dès que ça dévie. <b>Après deux corrections ratées</b> sur le même point, le contexte est pollué par les mauvaises tentatives : <code>/clear</code> et réécrivez un meilleur prompt en intégrant ce que vous avez appris.</p>
          <p>Pour un regard neuf : <code>/code-review</code> fait relire les changements.</p>`,
        points: ['Tests, commande, capture ou résultat attendu = Claude peut vérifier', 'Échap tôt plutôt que corriger tard', 'Deux échecs sur le même point → /clear et meilleur prompt'],
        quiz: [{ q: 'Vous avez corrigé Claude deux fois sur le même point sans succès. Que faire ?', o: ['Insister une troisième fois', '/clear puis un prompt plus précis', 'Passer en majuscules', 'Changer d\'ordinateur'], a: 1, why: 'Les tentatives ratées encombrent le contexte ; repartir propre est plus efficace.' }],
        cards: [['Levier n°1 de qualité dans Claude Code', 'Donner un moyen de vérifier : tests, commande, capture, résultat attendu'], ['Après 2 corrections ratées', '/clear et réécrire un prompt plus précis']] },
      { id: 'contexte-cc', title: 'Gérer le contexte au quotidien', min: 5,
        body: `<ul><li><b>Une tâche = une conversation</b>. <code>/clear</code> entre deux sujets.</li>
          <li><b>/compact</b> avec une consigne (« /compact garde les décisions d'architecture et la liste des fichiers modifiés ») dans une longue tâche.</li>
          <li><b>Sous-agents pour les recherches</b> : « Utilise un sous-agent pour trouver où on valide les e-mails » ; la recherche bruyante se fait dans un contexte séparé, seul le résumé revient.</li>
          <li><b>Mentionnez</b> les fichiers utiles avec <code>@</code> au lieu de laisser Claude tout lire.</li>
          <li>Les informations durables (commandes, conventions) vont dans <b>CLAUDE.md</b>, pas dans la conversation.</li>
          <li>Les <b>plugins</b> ajoutent leurs descriptions au contexte ; les outils <b>MCP</b> sont par défaut chargés à la demande : n'activez que ce qui sert.</li></ul>`,
        points: ['Une tâche = une conversation', 'Sous-agents pour les recherches qui génèrent beaucoup de texte', 'Le durable dans CLAUDE.md, pas dans le chat'],
        quiz: [{ q: 'Pourquoi déléguer une grosse recherche à un sous-agent ?', o: ['C\'est plus joli', 'Son contexte est séparé : seul le résumé revient dans la conversation principale', 'Il est gratuit', 'Il a accès à internet'], a: 1, why: 'L\'isolation du contexte garde la conversation principale légère.' }],
        cards: [['Pourquoi un sous-agent pour chercher ?', 'Contexte séparé : la recherche bruyante ne pollue pas la conversation principale']] },
      { id: 'checkpoints', title: 'Checkpoints, git et travail en parallèle', min: 5,
        body: `<p><b>Checkpoints</b> : chaque message que vous envoyez crée un point de restauration (les 100 derniers sont gardés). <code>/rewind</code> ou Échap Échap permet de restaurer le code, la conversation, ou les deux.</p>
          <p class="muted">Limite : seuls les fichiers modifiés par les outils d'édition de Claude sont suivis ; un fichier changé uniquement par une commande shell (suppression, migration…) ne l'est pas. <b>Git reste votre vraie sécurité</b> : committez souvent.</p>
          <p><b>Parallèle</b> : <code>claude -w nom</code> (ou <code>--worktree</code>) ouvre une session dans un <i>git worktree</i> séparé, pour faire avancer deux tâches sans qu'elles se marchent dessus. Ajoutez un fichier <code>.worktreeinclude</code> pour y copier des fichiers ignorés comme <code>.env</code>.</p>`,
        points: ['/rewind restaure code et/ou conversation', 'Un fichier changé seulement par le shell n\'est pas suivi : git !', 'claude -w = session isolée dans un worktree'],
        quiz: [{ q: 'Claude a supprimé avec rm des fichiers qu\'il n\'avait jamais modifiés. /rewind les restaure-t-il ?', o: ['Oui, toujours', 'Non : seules les modifications via les outils d\'édition sont suivies', 'Seulement sous Windows', 'Seulement en mode plan'], a: 1, why: 'Un fichier touché uniquement par le shell n\'est pas dans les checkpoints.' }],
        cards: [['Limite des checkpoints', 'Ne couvrent pas un fichier changé uniquement par le shell : utiliser git'], ['claude -w nom', 'Lance une session dans un git worktree séparé (travail en parallèle)']] },
    ] },

    /* ================================================================ */
    { id: 'memoire', title: 'Mémoire et réglages', icon: 'book', lessons: [
      { id: 'claudemd', title: 'CLAUDE.md : la mémoire du projet', min: 6,
        body: `<p><b>CLAUDE.md</b> est lu au début de chaque session. C'est là que vous mettez ce que Claude ne peut pas deviner en lisant le code.</p>
          <p><b>Emplacements</b> (tous chargés, cumulés) :</p>
          <ul><li><code>./CLAUDE.md</code> ou <code>./.claude/CLAUDE.md</code> : projet, à partager (git) ;</li>
          <li><code>./CLAUDE.local.md</code> : vos notes perso pour ce projet (à ignorer dans git) ;</li>
          <li><code>~/.claude/CLAUDE.md</code> : vos préférences pour tous les projets ;</li>
          <li>des CLAUDE.md dans les sous-dossiers, chargés quand Claude y travaille ; et <code>.claude/rules/*.md</code> pour des règles thématiques.</li></ul>
          <p><b>Quoi y mettre</b> : commandes de build et de test, conventions non évidentes, pièges connus, variables d'environnement requises. <b>Gardez-le court</b> (moins de ~200 lignes) : tout y est lu à chaque fois.</p>
          <p><b>Imports</b> : <code>@docs/architecture.md</code> dans un CLAUDE.md importe ce fichier. <code>/init</code> génère un premier jet, <code>/memory</code> l'édite. Claude tient aussi une <b>mémoire automatique</b> (notes qu'il écrit lui-même), réglable dans /memory.</p>`,
        points: ['CLAUDE.md = ce que Claude ne peut pas deviner du code', 'Projet (partagé), CLAUDE.local.md (perso), ~/.claude/CLAUDE.md (global)', 'Court : moins de ~200 lignes ; @chemin pour importer'],
        quiz: [
          { q: 'Où mettre une préférence qui vaut pour TOUS vos projets ?', o: ['./CLAUDE.md', '~/.claude/CLAUDE.md', 'CLAUDE.local.md', 'package.json'], a: 1, why: 'Le CLAUDE.md utilisateur s\'applique partout.' },
          { q: 'Que mettre en priorité dans CLAUDE.md ?', o: ['Tout le code source', 'Commandes de test/build, conventions non évidentes, pièges', 'L\'historique git', 'Les mots de passe'], a: 1, why: 'Ce que Claude ne peut pas déduire du code, en restant concis.' },
        ],
        cards: [['CLAUDE.local.md', 'Notes personnelles pour un projet, non partagées (à ignorer dans git)'], ['~/.claude/CLAUDE.md', 'Préférences valables pour tous vos projets'], ['@chemin dans CLAUDE.md', 'Importe le contenu d\'un autre fichier']] },
      { id: 'settings', title: 'settings.json et règles de permission', min: 6,
        body: `<p>Les réglages sont des fichiers JSON à plusieurs niveaux :</p>
          <ul><li><code>~/.claude/settings.json</code> : vous, partout ;</li>
          <li><code>.claude/settings.json</code> : le projet, partagé avec l'équipe ;</li>
          <li><code>.claude/settings.local.json</code> : vous, pour ce projet (non partagé) ;</li>
          <li>réglages gérés par l'entreprise : priorité maximale.</li></ul>
          <p>Priorité : géré &gt; ligne de commande &gt; local &gt; projet &gt; utilisateur (les listes de permissions se cumulent).</p>
          <p><b>Règles de permission</b> : <code>Outil</code> ou <code>Outil(précision)</code>.</p>
          <pre><code>{
  "permissions": {
    "allow": ["Bash(npm run lint)", "Bash(npm run test *)"],
    "deny":  ["Read(./.env)", "Read(./.env.*)"]
  }
}</code></pre>
          <p><code>allow</code> autorise sans demander, <code>ask</code> demande toujours, <code>deny</code> interdit. Attention à l'espace avant <code>*</code> : <code>Bash(npm run test *)</code>. Interdire la lecture de <code>.env</code> protège vos secrets.</p>`,
        points: ['Utilisateur / projet / local / géré', 'allow, ask, deny avec la syntaxe Outil(précision)', 'deny sur .env pour protéger les secrets'],
        quiz: [{ q: 'Quel fichier pour un réglage perso sur un projet, sans le partager ?', o: ['.claude/settings.json', '.claude/settings.local.json', '~/.claude.json', 'CLAUDE.md'], a: 1, why: 'settings.local.json est personnel et ignoré par git.' }],
        cards: [['Syntaxe d\'une règle de permission', 'Outil(précision) — ex. Bash(npm run test *), Read(./.env)'], ['allow / ask / deny', 'Autoriser sans demander / toujours demander / interdire']] },
      { id: 'perso', title: 'Modèle, effort, ligne d\'état et styles', min: 4,
        body: `<ul><li><code>/model</code> ou <code>claude --model sonnet</code> : alias <code>opus</code>, <code>sonnet</code>, <code>haiku</code>, <code>fable</code>, et <code>opusplan</code> (Opus pour planifier, Sonnet pour exécuter).</li>
          <li><code>/effort</code> : <code>low</code> → <code>max</code>. Plus d'effort = plus de réflexion, plus lent et plus coûteux.</li>
          <li><code>/statusline</code> : décrivez la ligne d'état voulue (modèle, dossier, branche git, contexte utilisé…) et Claude la configure.</li>
          <li><code>/output-style</code> : change le style des réponses (par ex. plus concis).</li>
          <li><code>/config</code> : thème, mode éditeur, etc. ; <code>/keybindings</code> pour personnaliser les raccourcis.</li></ul>`,
        points: ['opusplan = Opus pour le plan, Sonnet pour l\'exécution', 'Effort = compromis qualité / vitesse / coût', '/statusline se configure en le décrivant'],
        quiz: [{ q: 'Que fait l\'alias de modèle « opusplan » ?', o: ['Opus pour tout', 'Opus pour planifier, Sonnet pour exécuter', 'Haiku pour planifier', 'Désactive le plan'], a: 1, why: 'Il combine la qualité d\'Opus au plan et le coût de Sonnet à l\'exécution.' }],
        cards: [['opusplan', 'Alias : Opus pour planifier, Sonnet pour exécuter']] },
    ] },

    /* ================================================================ */
    { id: 'skills', title: 'Les skills', icon: 'layers', lessons: [
      { id: 'concept', title: 'Qu\'est-ce qu\'un skill ?', min: 5,
        body: `<p>Un <b>skill</b> est un dossier contenant un fichier <code>SKILL.md</code> : des instructions (et éventuellement des scripts, modèles, références) qui apprennent à Claude à faire une tâche précise <b>à votre façon</b> : rédiger dans votre style, suivre votre procédure de déploiement, produire un rapport selon votre modèle…</p>
          <p>Principe clé : la <b>divulgation progressive</b>.</p>
          <ol><li>Seuls le <b>nom</b> et la <b>description</b> de chaque skill sont en permanence dans le contexte ;</li>
          <li>quand une demande correspond à la description, Claude charge le corps du SKILL.md ;</li>
          <li>les fichiers annexes (references.md, exemples, scripts/) ne sont lus ou exécutés que si nécessaire.</li></ol>
          <p>On peut donc avoir beaucoup de skills sans encombrer le contexte. Ils se déclenchent <b>automatiquement</b> (Claude reconnaît la situation) ou <b>à la main</b> : <code>/nom-du-skill</code>.</p>`,
        points: ['Skill = dossier avec SKILL.md (+ fichiers optionnels)', 'Divulgation progressive : nom + description toujours, le reste à la demande', 'Déclenchement automatique ou /nom-du-skill'],
        quiz: [
          { q: 'Qu\'est-ce qui est en permanence dans le contexte pour un skill ?', o: ['Tout son dossier', 'Son nom et sa description', 'Ses scripts', 'Rien du tout'], a: 1, why: 'Le corps et les fichiers ne sont chargés qu\'au besoin.' },
          { q: 'Comment Claude décide-t-il d\'utiliser un skill seul ?', o: ['Au hasard', 'En comparant la demande à la description du skill', 'Par ordre alphabétique', 'Il ne peut pas'], a: 1, why: 'D\'où l\'importance d\'une description précise.' },
        ],
        cards: [['Skill', 'Dossier avec SKILL.md : instructions (+ scripts, références) pour une tâche précise'], ['Divulgation progressive (skills)', 'Nom + description toujours chargés ; corps et fichiers seulement quand c\'est utile']] },
      { id: 'ecrire', title: 'Écrire son premier skill', min: 7,
        body: `<p>Emplacements : <code>~/.claude/skills/&lt;nom&gt;/SKILL.md</code> (pour vous, partout) ou <code>.claude/skills/&lt;nom&gt;/SKILL.md</code> (pour le projet, partagé via git). Les plugins peuvent aussi en apporter.</p>
          <pre><code>---
name: fiche-revision
description: Transforme un cours ou un chapitre en fiche de révision
  structurée. À utiliser quand l'utilisateur demande une fiche,
  un résumé pour réviser ou une synthèse de cours.
---
# Fiche de révision
1. Titre + 3 idées essentielles en une phrase chacune
2. Définitions clés (tableau terme | définition)
3. 5 questions d'auto-évaluation avec réponses
Style : phrases courtes, aucun remplissage.
Exemple de rendu : voir exemples.md</code></pre>
          <ul><li>Le frontmatter (entre <code>---</code>) commence à la <b>ligne 1</b>.</li>
          <li><b>La description est cruciale</b> : dites ce que fait le skill ET quand l'utiliser, avec les mots que vous emploieriez.</li>
          <li>Gardez SKILL.md sous ~500 lignes ; déplacez les détails dans des fichiers annexes référencés.</li>
          <li>Testez : demandez naturellement une fiche, vérifiez que le skill se déclenche ; sinon améliorez la description.</li></ul>`,
        points: ['~/.claude/skills (perso) ou .claude/skills (projet)', 'Frontmatter : name + description (quoi ET quand)', 'Moins de ~500 lignes, détails dans des fichiers annexes'],
        quiz: [{ q: 'Votre skill ne se déclenche jamais tout seul. Première chose à revoir ?', o: ['Le nom du dossier', 'La description (quoi + quand)', 'La taille de police', 'Le modèle'], a: 1, why: 'Claude choisit les skills d\'après leur description.' }],
        cards: [['Où créer un skill perso ?', '~/.claude/skills/<nom>/SKILL.md'], ['Une bonne description de skill dit…', 'CE QUE fait le skill et QUAND l\'utiliser, avec les mots de l\'utilisateur']] },
      { id: 'options', title: 'Options avancées et commandes perso', min: 5,
        body: `<p>Champs utiles du frontmatter :</p>
          <ul><li><code>disable-model-invocation: true</code> : seul vous pouvez le lancer (pour un déploiement par exemple) ;</li>
          <li><code>user-invocable: false</code> : seul Claude l'utilise (connaissance de fond) ;</li>
          <li><code>allowed-tools</code> : outils autorisés pendant le skill ;</li>
          <li><code>argument-hint</code> et <code>$ARGUMENTS</code> dans le corps : récupérer ce que vous tapez après <code>/nom</code> ;</li>
          <li><code>model</code>, <code>effort</code> : forcer un modèle ou un effort ;</li>
          <li><code>context: fork</code> : exécuter le skill dans un sous-agent (contexte isolé).</li></ul>
          <p>Les anciennes <b>commandes perso</b> (<code>.claude/commands/nom.md</code>) fonctionnent toujours, mais les skills les remplacent : à nom égal, le skill gagne. Pour un nouvel usage, créez un skill.</p>
          <p>Les skills de votre compte claude.ai sont aussi disponibles dans Claude Code.</p>`,
        points: ['disable-model-invocation = lancement manuel uniquement', '$ARGUMENTS = ce qui suit /nom', 'Skills > anciennes commandes .claude/commands'],
        quiz: [{ q: 'Vous voulez qu\'un skill de publication ne se lance JAMAIS sans vous. Quel champ ?', o: ['user-invocable: false', 'disable-model-invocation: true', 'model: haiku', 'context: fork'], a: 1, why: 'Il empêche Claude de le déclencher lui-même.' }],
        cards: [['disable-model-invocation: true', 'Le skill ne se lance que si VOUS tapez /nom'], ['$ARGUMENTS', 'Dans un skill/commande : le texte tapé après /nom']] },
    ] },

    /* ================================================================ */
    { id: 'agents', title: 'Les sous-agents', icon: 'globe', lessons: [
      { id: 'concept', title: 'Pourquoi des sous-agents ?', min: 5,
        body: `<p>Un <b>sous-agent</b> est une instance de Claude que la session principale lance pour une mission. Il démarre avec un <b>contexte neuf</b> (sans l'historique), travaille avec ses propres outils, puis <b>renvoie seulement un résumé</b>.</p>
          <p>Avantages :</p>
          <ul><li><b>Contexte préservé</b> : une recherche dans 50 fichiers ou une longue sortie de tests reste chez le sous-agent ;</li>
          <li><b>Spécialisation</b> : un prompt et des outils dédiés (relecture, tests, sécurité…) ;</li>
          <li><b>Parallélisme</b> : plusieurs sous-agents peuvent travailler en même temps, éventuellement en arrière-plan (Ctrl+B).</li></ul>
          <p>Sous-agents intégrés : <b>Explore</b> (recherche en lecture seule), <b>Plan</b> (préparation d'un plan), <b>general-purpose</b> (tous outils). L'outil qui les lance s'appelle <b>Agent</b> (anciennement Task).</p>`,
        points: ['Contexte neuf, retourne un résumé', 'Idéal pour recherches, tests bavards, revues', 'Intégrés : Explore, Plan, general-purpose'],
        quiz: [{ q: 'Que reçoit la conversation principale quand un sous-agent termine ?', o: ['Tout son historique', 'Un résumé de son travail', 'Rien', 'Ses fichiers temporaires'], a: 1, why: 'C\'est ce qui garde le contexte principal léger.' }],
        cards: [['Sous-agent', 'Instance de Claude lancée pour une mission : contexte neuf, outils propres, renvoie un résumé'], ['Sous-agents intégrés', 'Explore (recherche lecture seule), Plan, general-purpose']] },
      { id: 'creer', title: 'Créer ses sous-agents', min: 6,
        body: `<p>Un sous-agent = un fichier Markdown dans <code>.claude/agents/</code> (projet) ou <code>~/.claude/agents/</code> (vous). Le corps est son prompt système.</p>
          <pre><code>---
name: relecteur
description: Relit le code modifié pour la qualité et la sécurité.
  À utiliser après chaque changement important.
tools: Read, Glob, Grep
model: sonnet
---
Tu es un relecteur exigeant. Pour chaque problème :
fichier, ligne, gravité, correction proposée.
Ne modifie aucun fichier.</code></pre>
          <ul><li><code>name</code> et <code>description</code> sont obligatoires ; la description sert à Claude pour décider quand déléguer.</li>
          <li><code>tools</code> limite les outils (ici lecture seule) ; <code>model</code> peut être <code>haiku</code> pour des tâches simples.</li>
          <li>Options : <code>permissionMode</code>, <code>maxTurns</code>, <code>skills</code>, <code>memory</code>, <code>background</code>, <code>isolation: worktree</code>…</li>
          <li>Appel explicite : « Utilise le sous-agent relecteur… », ou <code>@agent-relecteur</code>.</li></ul>`,
        points: ['.claude/agents/nom.md avec name + description', 'tools = liste des outils autorisés', 'Appel explicite : « Utilise le sous-agent X » ou @agent-X'],
        quiz: [{ q: 'Comment rendre un sous-agent incapable de modifier des fichiers ?', o: ['Le lui demander poliment', 'Lister seulement des outils de lecture dans tools', 'Utiliser Haiku', 'Le nommer « lecteur »'], a: 1, why: 'La liste tools est appliquée par Claude Code.' }],
        cards: [['Où créer un sous-agent de projet ?', '.claude/agents/<nom>.md (frontmatter name, description, tools, model)'], ['Champ tools d\'un sous-agent', 'Liste des outils autorisés (ex. Read, Glob, Grep = lecture seule)']] },
    ] },

    /* ================================================================ */
    { id: 'hooks', title: 'Les hooks', icon: 'settings', lessons: [
      { id: 'concept', title: 'Automatiser à coup sûr avec les hooks', min: 5,
        body: `<p>Une consigne dans CLAUDE.md est <i>suivie la plupart du temps</i>. Un <b>hook</b> est <b>exécuté à chaque fois</b> : c'est une commande que Claude Code lance automatiquement à un moment précis.</p>
          <p>Événements les plus utiles :</p>
          <ul><li><b>SessionStart</b> : au démarrage (charger du contexte) ;</li>
          <li><b>UserPromptSubmit</b> : quand vous envoyez un message ;</li>
          <li><b>PreToolUse</b> : avant un outil (peut bloquer, ex. interdire d'éditer un fichier sensible) ;</li>
          <li><b>PostToolUse</b> : après un outil (ex. formater le fichier modifié) ;</li>
          <li><b>Stop</b> : quand Claude a fini de répondre ; <b>Notification</b> : quand il attend votre attention ;</li>
          <li>et d'autres : PreCompact, SubagentStop, SessionEnd…</li></ul>
          <p>Exemples typiques : lancer le formateur après chaque modification, bloquer l'écriture dans <code>migrations/</code>, recevoir une notification quand Claude attend.</p>`,
        points: ['Hook = commande exécutée à chaque fois, de façon déterministe', 'PreToolUse peut bloquer, PostToolUse réagit', 'Pour ce qui doit TOUJOURS arriver'],
        quiz: [{ q: 'Vous voulez que le formateur soit lancé après CHAQUE modification de fichier, sans exception. Que choisir ?', o: ['Une phrase dans CLAUDE.md', 'Un hook PostToolUse sur Edit|Write', 'Un skill', 'Le mode plan'], a: 1, why: 'Un hook est garanti ; une consigne est seulement suivie la plupart du temps.' }],
        cards: [['Hook vs consigne CLAUDE.md', 'Le hook s\'exécute à chaque fois (déterministe) ; la consigne est suivie la plupart du temps'], ['PreToolUse', 'Hook lancé avant un outil ; peut le bloquer'], ['PostToolUse', 'Hook lancé après un outil (ex. formater le fichier modifié)']] },
      { id: 'config', title: 'Configurer un hook', min: 6,
        body: `<p>Les hooks se déclarent dans <code>settings.json</code> (utilisateur, projet ou local) ; <code>/hooks</code> les affiche.</p>
          <pre><code>{
  "hooks": {
    "PostToolUse": [
      { "matcher": "Edit|Write",
        "hooks": [
          { "type": "command",
            "command": "npx prettier --write \\"$CLAUDE_PROJECT_DIR\\"" }
        ] }
    ]
  }
}</code></pre>
          <ul><li><b>matcher</b> : à quels outils s'applique le hook (<code>Edit|Write</code>, <code>Bash</code>, <code>*</code> pour tous…) ;</li>
          <li>le hook reçoit sur son entrée standard un <b>JSON</b> décrivant l'événement (outil, paramètres, dossier…) ;</li>
          <li><b>code de sortie 0</b> = OK ; <b>code 2</b> = blocage : le message d'erreur est renvoyé à Claude (sur les événements qui peuvent bloquer) ; autre code = erreur non bloquante ;</li>
          <li>un hook peut aussi répondre en JSON (décision, raison, message système…).</li></ul>
          <p class="muted">Un hook exécute des commandes avec vos droits : n'installez que des hooks que vous comprenez.</p>`,
        points: ['Dans settings.json, clé "hooks"', 'matcher = outils concernés', 'Exit 0 = OK, exit 2 = bloquer et expliquer à Claude'],
        quiz: [{ q: 'Quel code de sortie bloque l\'action et renvoie l\'explication à Claude ?', o: ['0', '1', '2', '255'], a: 2, why: 'Le code 2 est le code bloquant.' }],
        cards: [['Code de sortie 2 (hook)', 'Bloque l\'action ; le message d\'erreur est transmis à Claude'], ['matcher (hook)', 'Filtre des outils concernés, ex. "Edit|Write", "Bash", "*"']] },
    ] },

    /* ================================================================ */
    { id: 'mcp', title: 'MCP et plugins', icon: 'cards', lessons: [
      { id: 'mcp', title: 'MCP : connecter Claude à vos outils', min: 7,
        body: `<p>Le <b>Model Context Protocol (MCP)</b> est un standard ouvert qui permet de brancher Claude sur des outils externes : bases de données, Notion, GitHub, navigateurs, agendas… Un <b>serveur MCP</b> expose des outils que Claude peut appeler.</p>
          <p><b>Ajouter un serveur</b> :</p>
          <ul><li>distant (HTTP, recommandé) : <code>claude mcp add --transport http notion https://mcp.notion.com/mcp</code></li>
          <li>local (stdio) : <code>claude mcp add --transport stdio monserveur -- npx -y paquet-du-serveur</code> (les options avant le nom, la commande après <code>--</code>)</li></ul>
          <p><b>Portée</b> (<code>--scope</code>) : <code>local</code> (défaut, vous et ce projet), <code>project</code> (fichier <code>.mcp.json</code> partagé), <code>user</code> (tous vos projets).</p>
          <p>Gérer : <code>claude mcp list</code>, <code>claude mcp remove nom</code> ; dans une session, <code>/mcp</code> (état, reconnexion, connexion OAuth).</p>
          <p>Les outils MCP s'appellent <code>mcp__serveur__outil</code> : c'est ce nom qu'on utilise dans les règles de permission et les hooks. Par défaut, seuls les noms des outils sont chargés au départ (coût faible), mais n'activez que des serveurs utiles et fiables.</p>`,
        points: ['MCP = standard pour brancher Claude sur des outils externes', 'claude mcp add --transport http|stdio …', 'Portées : local, project (.mcp.json), user'],
        quiz: [
          { q: 'Quelle portée partage un serveur MCP avec toute l\'équipe via le dépôt ?', o: ['local', 'project (.mcp.json)', 'user', 'global'], a: 1, why: 'La portée project écrit dans .mcp.json, versionné.' },
          { q: 'Comment s\'appelle l\'outil « search » du serveur MCP « notion » dans une règle de permission ?', o: ['notion.search', 'mcp__notion__search', 'search@notion', 'Notion(search)'], a: 1, why: 'Format mcp__serveur__outil.' },
        ],
        cards: [['MCP', 'Model Context Protocol : standard ouvert pour connecter Claude à des outils et données externes'], ['Ajouter un serveur MCP distant', 'claude mcp add --transport http <nom> <url>'], ['Nom d\'un outil MCP', 'mcp__<serveur>__<outil>']] },
      { id: 'plugins', title: 'Plugins et marketplaces', min: 6,
        body: `<p>Un <b>plugin</b> regroupe en un paquet installable des skills, des sous-agents, des hooks, des serveurs MCP (et commandes, styles…). Idéal pour partager une boîte à outils complète.</p>
          <ul><li><code>/plugin</code> : menu (découvrir, installés, marketplaces, erreurs) ;</li>
          <li><code>/plugin marketplace add proprietaire/depot</code> : ajouter un catalogue ;</li>
          <li><code>/plugin install nom@marketplace</code> : installer ;</li>
          <li><code>/reload-plugins</code> après des changements.</li></ul>
          <p>Le catalogue officiel <b>claude-plugins-official</b> est ajouté automatiquement. Les skills d'un plugin s'appellent <code>/nom-du-plugin:nom-du-skill</code>.</p>
          <p><b>Créer un plugin</b> : un dossier avec <code>.claude-plugin/plugin.json</code> (nom, version, description) et des sous-dossiers <code>skills/</code>, <code>agents/</code>, <code>hooks/hooks.json</code>, <code>.mcp.json</code>. Un <b>marketplace</b> est un dépôt avec <code>.claude-plugin/marketplace.json</code> listant des plugins. Tester en local : <code>claude --plugin-dir chemin</code>.</p>
          <p class="muted">Chaque plugin activé ajoute ses descriptions au contexte et peut exécuter du code : installez avec discernement.</p>`,
        points: ['Plugin = skills + agents + hooks + MCP en un paquet', '/plugin marketplace add puis /plugin install nom@marketplace', 'Manifeste : .claude-plugin/plugin.json'],
        quiz: [{ q: 'Quel fichier décrit un plugin ?', o: ['SKILL.md', '.claude-plugin/plugin.json', '.mcp.json', 'CLAUDE.md'], a: 1, why: 'C\'est le manifeste du plugin.' }],
        cards: [['Plugin (Claude Code)', 'Paquet installable regroupant skills, sous-agents, hooks, serveurs MCP…'], ['Installer un plugin', '/plugin marketplace add owner/repo puis /plugin install nom@marketplace'], ['Manifeste d\'un plugin', '.claude-plugin/plugin.json']] },
    ] },

    /* ================================================================ */
    { id: 'auto', title: 'Automatiser et construire', icon: 'chart', lessons: [
      { id: 'headless', title: 'Mode non interactif et scripts', min: 5,
        body: `<p><code>claude -p "consigne"</code> exécute une tâche et rend la main : parfait pour des scripts.</p>
          <ul><li>Envoyer des données : <code>cat erreurs.log | claude -p "explique la cause probable"</code></li>
          <li>Sortie exploitable : <code>--output-format json</code> (résultat, identifiant de session, coût) ou <code>stream-json</code> ; <code>--json-schema</code> pour imposer une structure.</li>
          <li>Contrôle : <code>--allowedTools "Read,Bash(git diff *)"</code>, <code>--max-turns 5</code>, <code>--permission-mode</code>.</li>
          <li><code>--bare</code> : mode rapide pour les scripts (ignore hooks, CLAUDE.md et découverte MCP ; nécessite une clé API).</li>
          <li>Continuer : <code>claude -p "…" --continue</code>.</li></ul>
          <p>Récurrent : <code>/loop</code> relance une tâche à intervalle dans la session ; <code>/schedule</code> crée des tâches planifiées dans le cloud.</p>`,
        points: ['claude -p = une tâche puis fin (scripts)', '--output-format json pour exploiter le résultat', '--allowedTools et --max-turns pour encadrer'],
        quiz: [{ q: 'Quelle option donne un résultat exploitable par un programme ?', o: ['--verbose', '--output-format json', '--model', '-c'], a: 1, why: 'Le JSON contient le résultat, la session et le coût.' }],
        cards: [['claude -p', 'Mode non interactif : exécute la consigne puis rend la main'], ['--output-format json', 'Sortie JSON (result, session_id, coût…) pour les scripts']] },
      { id: 'github-sdk', title: 'GitHub Actions, Agent SDK et API', min: 6,
        body: `<p><b>GitHub</b> : <code>/install-github-app</code> configure l'action <code>anthropics/claude-code-action</code>. Ensuite, mentionnez <b>@claude</b> dans une issue ou une pull request pour lui confier une tâche ou une revue.</p>
          <p><b>Claude Agent SDK</b> : la boucle d'agent de Claude Code (outils Read/Edit/Bash/Grep…, sessions, permissions, MCP, sous-agents) sous forme de bibliothèque pour créer <b>vos propres agents</b> : <code>@anthropic-ai/claude-agent-sdk</code> (TypeScript) ou <code>claude-agent-sdk</code> (Python).</p>
          <p><b>API Claude</b> (Messages API) : vous envoyez un prompt système, des messages et éventuellement des <b>outils</b> (fonctions que Claude peut demander d'appeler). Notions à connaître : <b>prompt caching</b> (réutiliser un long préfixe moins cher), <b>batches</b> (traitement asynchrone à prix réduit), <b>structured outputs</b> (JSON conforme à un schéma), <b>effort</b> pour la réflexion.</p>
          <p class="muted">Agent SDK = vous hébergez un agent prêt à l'emploi ; API = vous construisez tout à partir des appels au modèle.</p>`,
        points: ['@claude dans GitHub après /install-github-app', 'Agent SDK = la boucle de Claude Code pour vos propres agents', 'API : messages, outils, caching, batches, structured outputs'],
        quiz: [{ q: 'Vous voulez construire votre propre agent qui lit et modifie des fichiers, avec les outils de Claude Code déjà prêts. Quoi utiliser ?', o: ['claude.ai', 'Claude Agent SDK', 'Un Artifact', 'Un skill'], a: 1, why: 'Le SDK fournit la boucle d\'agent et les outils intégrés.' }],
        cards: [['Claude Agent SDK', 'Bibliothèque (TS/Python) reprenant la boucle et les outils de Claude Code pour créer ses agents'], ['Prompt caching (API)', 'Réutiliser un long préfixe de prompt à moindre coût et plus vite'], ['@claude sur GitHub', 'Après /install-github-app : confier une tâche ou une revue depuis une issue/PR']] },
    ] },
  ],

  /* ====================== Mémo (aide-mémoire) ====================== */
  cheats: [
    { cat: 'Raccourcis clavier', items: [
      ['Échap', 'Interrompre Claude (le travail fait est gardé)'], ['Échap Échap', 'Prompt vide : revenir en arrière (rewind)'], ['Maj+Tab', 'Changer de mode de permission'],
      ['@', 'Mentionner un fichier'], ['!', 'Mode shell'], ['/', 'Commandes et skills'], ['Ctrl+V / Alt+V', 'Coller une image'], ['\\ + Entrée · Ctrl+J', 'Nouvelle ligne'],
      ['Ctrl+R', 'Rechercher dans l\'historique'], ['Ctrl+B', 'Passer une tâche en arrière-plan'], ['Ctrl+O', 'Voir la transcription détaillée'], ['Ctrl+T', 'Liste des tâches'],
      ['Ctrl+G', 'Éditer le message dans un éditeur externe'], ['Alt+P', 'Changer de modèle'], ['Ctrl+C ×2 · Ctrl+D ×2', 'Quitter'] ] },
    { cat: 'Commandes slash', items: [
      ['/init', 'Créer CLAUDE.md'], ['/clear', 'Nouvelle conversation'], ['/compact [focus]', 'Résumer pour libérer du contexte'], ['/context', 'Occupation du contexte'],
      ['/model', 'Changer de modèle'], ['/effort', 'Niveau de réflexion'], ['/plan', 'Mode plan avec une tâche'], ['/rewind', 'Revenir à un checkpoint'], ['/resume', 'Reprendre une session'],
      ['/memory', 'Éditer la mémoire'], ['/permissions', 'Règles d\'autorisation'], ['/config', 'Réglages'], ['/mcp', 'Serveurs MCP'], ['/plugin', 'Plugins'], ['/hooks', 'Hooks'], ['/skills', 'Skills'],
      ['/code-review', 'Relire les changements'], ['/security-review', 'Revue de sécurité'], ['/usage', 'Consommation et limites'], ['/status', 'État de la session'], ['/doctor', 'Diagnostic'],
      ['/btw', 'Question annexe'], ['/statusline', 'Configurer la ligne d\'état'], ['/output-style', 'Style des réponses'], ['/add-dir', 'Ajouter un dossier'], ['/export', 'Exporter la conversation'], ['/loop', 'Répéter une tâche à intervalle'], ['/help', 'Aide'] ] },
    { cat: 'Ligne de commande', items: [
      ['claude', 'Session interactive'], ['claude "tâche"', 'Session avec un premier message'], ['claude -p "tâche"', 'Non interactif (scripts)'], ['claude -c', 'Reprendre la dernière conversation'],
      ['claude -r', 'Choisir une conversation à reprendre'], ['claude -w nom', 'Session dans un git worktree'], ['--model sonnet', 'Choisir le modèle'], ['--permission-mode plan', 'Démarrer en mode plan'],
      ['--output-format json', 'Sortie JSON'], ['--allowedTools "…"', 'Outils autorisés'], ['--max-turns N', 'Limiter les tours'], ['claude update · claude doctor', 'Mettre à jour · diagnostiquer'] ] },
    { cat: 'Fichiers et emplacements', items: [
      ['./CLAUDE.md', 'Mémoire du projet (partagée)'], ['./CLAUDE.local.md', 'Mémoire perso du projet'], ['~/.claude/CLAUDE.md', 'Mémoire globale'], ['.claude/rules/*.md', 'Règles thématiques'],
      ['~/.claude/settings.json', 'Réglages utilisateur'], ['.claude/settings.json', 'Réglages du projet (partagés)'], ['.claude/settings.local.json', 'Réglages perso du projet'],
      ['.claude/skills/<nom>/SKILL.md', 'Skill de projet'], ['~/.claude/skills/<nom>/SKILL.md', 'Skill perso'], ['.claude/agents/<nom>.md', 'Sous-agent de projet'], ['~/.claude/agents/<nom>.md', 'Sous-agent perso'],
      ['.mcp.json', 'Serveurs MCP du projet'], ['.claude-plugin/plugin.json', 'Manifeste de plugin'], ['.claude-plugin/marketplace.json', 'Catalogue de plugins'] ] },
    { cat: 'MCP et plugins', items: [
      ['claude mcp add --transport http nom url', 'Serveur MCP distant'], ['claude mcp add --transport stdio nom -- commande', 'Serveur MCP local'], ['--scope local|project|user', 'Portée du serveur'],
      ['claude mcp list · remove nom', 'Lister · retirer'], ['mcp__serveur__outil', 'Nom d\'un outil MCP'], ['/plugin marketplace add owner/repo', 'Ajouter un catalogue'], ['/plugin install nom@marketplace', 'Installer un plugin'], ['/reload-plugins', 'Recharger les plugins'] ] },
    { cat: 'Prompting', items: [
      ['Objectif + public + contexte + format', 'Les 4 ingrédients'], ['Le pourquoi', 'Expliquer la raison d\'une contrainte'], ['3–5 exemples', 'Multishot, bien délimités'], ['Balises XML', 'Séparer consignes, contexte, données'],
      ['Documents en haut', 'Question à la fin'], ['Consigne positive', 'Dire quoi faire plutôt que quoi éviter'], ['Chaîner', 'Découper une grosse tâche en étapes'], ['ultrathink', 'Réflexion plus poussée pour un tour'],
      ['« Pose-moi des questions »', 'Avant une grosse tâche'], ['Moyen de vérifier', 'Tests, commande, capture, résultat attendu'] ] },
  ],

  /* ====================== Atelier de prompts ====================== */
  workshop: [
    { id: 'w1', title: 'Le résumé vague', bad: 'Résume ce texte.', goal: 'Vous avez un article de 8 pages sur l\'inflation pour un exposé de 5 minutes devant votre classe.',
      good: '<article>…</article>\nVoici un article sur l\'inflation (ci-dessus, dans <article>). Je dois le présenter en 5 minutes à ma classe de L2 éco, qui ne l\'a pas lu.\nFais-moi :\n1. 5 puces avec les idées principales (une phrase chacune, chiffres clés en gras) ;\n2. un plan d\'exposé en 3 parties ;\n3. une limite de l\'étude à mentionner en conclusion.',
      check: ['Objectif précis (exposé de 5 min)', 'Public indiqué', 'Format décrit (puces, plan…)', 'Document délimité', 'Longueur maîtrisée'] },
    { id: 'w2', title: 'Le mail froid', bad: 'Écris un mail pour demander un stage.', goal: 'Vous cherchez un stage de 2 mois en marketing digital chez une PME lyonnaise que vous admirez.',
      good: 'Rédige un e-mail de candidature spontanée pour un stage de 2 mois (juin–juillet) en marketing digital chez [PME], à Lyon.\nContexte : je suis en L3, j\'ai géré le compte Instagram de mon association (+3 000 abonnés en un an).\nObjectif : obtenir un entretien. Ton : professionnel mais chaleureux, pas de formules toutes faites.\nContraintes : moins de 150 mots, car il sera lu sur téléphone ; un objet accrocheur ; une phrase qui montre que je connais leur dernière campagne.',
      check: ['Contexte personnel concret', 'Objectif (entretien)', 'Ton décrit', 'Contrainte expliquée par sa raison', 'Éléments obligatoires listés'] },
    { id: 'w3', title: 'Le bug sans indice', bad: 'Mon code marche pas, corrige-le.', goal: 'Dans Claude Code : la page de connexion affiche une erreur 500 depuis que vous avez ajouté la validation des e-mails.',
      good: 'Depuis l\'ajout de la validation des e-mails (@src/auth/validate.js), POST /login renvoie une erreur 500.\nÉtapes : 1) lis validate.js et la route @src/routes/login.js, explique la cause probable sans rien modifier ; 2) écris un test qui reproduit l\'erreur dans tests/login.test.js ; 3) corrige, puis lance npm test et vérifie que tout passe.',
      check: ['Symptôme précis', 'Fichiers mentionnés avec @', 'Explorer avant de modifier', 'Test qui reproduit', 'Commande de vérification'] },
    { id: 'w4', title: 'La fiche de révision', bad: 'Fais-moi une fiche sur la Révolution française.', goal: 'Vous révisez un partiel d\'histoire (L1) dans 3 jours ; vous avez votre cours en PDF.',
      good: '<cours>…(mon cours collé)…</cours>\nJe passe un partiel de L1 d\'histoire dans 3 jours, en dissertation.\nÀ partir UNIQUEMENT de <cours>, fais une fiche de révision :\n- frise des 10 dates clés (date — événement — pourquoi c\'est important) ;\n- 5 notions à définir en une phrase ;\n- 3 sujets de dissertation probables avec une problématique chacun.\nSi une information n\'est pas dans le cours, signale-le au lieu de l\'inventer.',
      check: ['Source fournie et délimitée', 'Document avant les consignes', 'Usage précis (dissertation)', 'Format détaillé', 'Consigne anti-invention'] },
    { id: 'w5', title: 'Le skill réutilisable', bad: 'Tu peux toujours faire mes fiches pareil ?', goal: 'Vous voulez que Claude produise TOUJOURS vos fiches de révision au même format, sans réexpliquer.',
      good: 'Fichier ~/.claude/skills/fiche-revision/SKILL.md :\n---\nname: fiche-revision\ndescription: Crée une fiche de révision structurée à partir d\'un cours. À utiliser quand je demande une fiche, un résumé pour réviser ou une synthèse de chapitre.\n---\n1. Frise des dates clés (date — événement — importance)\n2. Notions : tableau terme | définition en une phrase\n3. 3 sujets probables avec problématique\nN\'invente rien hors du cours fourni ; signale les manques.',
      check: ['Skill plutôt que répéter la consigne', 'Description : quoi ET quand', 'Format fixé', 'Règle anti-invention'] },
    { id: 'w6', title: 'La grosse tâche d\'un coup', bad: 'Crée-moi une appli de gestion de budget complète.', goal: 'Dans Claude Code, dans un dossier vide, vous voulez une petite appli web de suivi de dépenses.',
      good: 'Mode plan. Je veux une petite appli web (HTML/CSS/JS sans framework) pour suivre mes dépenses étudiantes : ajout d\'une dépense (montant, catégorie, date), total du mois, graphique par catégorie, données en localStorage.\nAvant de coder : propose l\'architecture des fichiers et les étapes, et pose-moi les questions utiles (catégories, devise…).\nEnsuite, implémente étape par étape ; après chaque étape, ouvre la page et vérifie que ça fonctionne.',
      check: ['Mode plan / planifier d\'abord', 'Périmètre et technologie précisés', 'Fonctionnalités listées', 'Questions avant de coder', 'Vérification à chaque étape'] },
  ],
};
