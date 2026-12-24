# Sources du module « Vocabulaire anglais »

Les fichiers `data/vocab-1.js` à `vocab-5.js` contiennent 49 663 mots anglais, du plus courant au plus rare.

| Donnée | Source | Licence |
|---|---|---|
| Mots, nature, domaine, définitions, synonymes, une partie des exemples | WordNet 3.1, université de Princeton | Licence WordNet (ci-dessous) |
| Ordre de fréquence | FrequencyWords 2018 (sous-titres OpenSubtitles), Hermit Dave | CC BY-SA 4.0 |
| une autre partie des exemples | Tatoeba, export officiel téléchargé le 23 décembre 2026 | CC BY 2.0 FR |
| 38 776 phrases d'exemple | Écrites par Claude pour ce projet, le 23 décembre 2026 | aucune restriction |

Traductions françaises : écrites par Claude pour ce projet, en décembre 2026, d'après la définition. Aucune restriction.
Les fichiers dérivés du classement par fréquence sont partagés sous CC BY-SA 4.0.

- https://wordnet.princeton.edu
- https://github.com/hermitdave/FrequencyWords
- https://tatoeba.org

## Ce qui a été fait

Les formes fléchies sont regroupées sous leur mot de base et leurs fréquences additionnées. Une seule définition est
gardée par mot : celle de la nature et du sens les plus courants selon WordNet. Ont été retirés : noms propres, mots-outils
(« the », « with »), participes en -ed, doubles orthographes en -ise/-our, termes injurieux ou sexuels, mots vus moins de deux fois.
Les dérivés (« kind », « kindness », « kindly ») comptent chacun pour un mot, comme dans WordNet.

Chaque mot a une phrase d'exemple : 18 103 manquaient et ont été écrites ; 20 673 fragments ou phrases mal adaptées ont été remplacés ;
10 887 exemples de WordNet et de Tatoeba ont été gardés. Un programme a contrôlé les 49 663 lignes (phrase présente, mot présent dans la phrase,
autres champs inchangés).

Chaque mot a une traduction. Quand la définition porte sur un sens rare d'un mot courant, le sens courant est ajouté (« chess » : une herbe ;
sens courant : échecs) ; ce repérage n'est pas complet. Un programme a vérifié que les traductions sont en face du bon mot. 19 899 d'entre elles
ont été comparées au Wiktionnaire français : 85 % concordent directement ; les écarts ont été relus en partie. Les 29 764 autres mots,
souvent rares, n'y ont pas été trouvés et n'ont donc pas été recoupés.

Limites connues : les définitions sont en anglais ; les traductions n'ont pas été relues par un traducteur ; le sens retenu n'est pas toujours le plus parlant ; les phrases n'ont pas été relues
par un anglophone, et une phrase de Tatoeba peut employer le mot dans un autre sens. Environ 230 phrases servent à deux ou trois mots.
Le bouton « Signaler » de chaque fiche garde la trace de ces cas.

## Licence de WordNet

```
This software and database is being provided to you, the LICENSEE, by
Princeton University under the following license.  By obtaining, using
and/or copying this software and database, you agree that you have
read, understood, and will comply with these terms and conditions.:

Permission to use, copy, modify and distribute this software and
database and its documentation for any purpose and without fee or
royalty is hereby granted, provided that you agree to comply with
the following copyright notice and statements, including the disclaimer,
and that the same appear on ALL copies of the software, database and
documentation, including modifications that you make for internal
use or for distribution.

WordNet 3.1 Copyright 2011 by Princeton University.  All rights reserved.

THIS SOFTWARE AND DATABASE IS PROVIDED "AS IS" AND PRINCETON
UNIVERSITY MAKES NO REPRESENTATIONS OR WARRANTIES, EXPRESS OR
IMPLIED.  BY WAY OF EXAMPLE, BUT NOT LIMITATION, PRINCETON
UNIVERSITY MAKES NO REPRESENTATIONS OR WARRANTIES OF MERCHANT-
ABILITY OR FITNESS FOR ANY PARTICULAR PURPOSE OR THAT THE USE
OF THE LICENSED SOFTWARE, DATABASE OR DOCUMENTATION WILL NOT
INFRINGE ANY THIRD PARTY PATENTS, COPYRIGHTS, TRADEMARKS OR
OTHER RIGHTS.

The name of Princeton University or Princeton may not be used in
advertising or publicity pertaining to distribution of the software
and/or database.  Title to copyright in this software, database and
any associated documentation shall at all times remain with
Princeton University and LICENSEE agrees to preserve same.
```
