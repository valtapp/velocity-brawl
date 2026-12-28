# Auto Dodge v51 (base v50) — Nani fin de rafale, Pam, non-rapprochement

Tout le travail est dans `work_autododge_v51/` uniquement. Aucun bundle partagé ni script d'assemblage n'a été modifié.

## Fichiers du dossier

- `engine_v51.js` : moteur d'esquive v51 (copie de `work_autododge_v50/engine_v50.js` + corrections).
- `test_autododge_v51.js` : tests v50 (52) + 22 nouveaux tests v51 = 74 tests.
- `make_libflint_v51work.js` : assemble une copie locale `libflint_v51work.js` (préfixe de `work_autododge_v50/libflint_v50work.js` + `engine_v51.js`) pour les tests et le bench.
- `libflint_v51work.js` : copie locale générée (test / bench seulement).
- `mesure_v51.js` : mesure les cas Nani et Pam sur un moteur donné (v50 ou v51).
- `bench_v34.js`, `bench_automove.js` : copies des benches existants.

## Ce qui a été changé dans `engine_v51.js`

### Nani — fin de rafale (projectiles qui se referment)

- Détection de convergence : seuil de trajectoires non parallèles abaissé (`det` 0,05 → 0,02) pour retenir une convergence lointaine, tolérance d'arrivée 3 → 4 ticks.
- Zone de convergence renforcée : rayon 70–140 → 95–200 px, dégâts 0,15 × dmg → 0,45 × dmg (`convergeMul`), et surtout fenêtre **avant** le point d'arrivée : `tArr - 5` à `tArr + 10` (avant : `tArr` à `tArr + 8`).
- Zone de fermeture supplémentaire (`convergeCloseMul` 0,3 × dmg) sur le segment entre les projectiles 6 ticks avant la convergence, si l'écart restant est encore large (plafonnée à 240 px).
- Déduplication corrigée pour que les 3 paires de Nani ne créent qu'une seule zone principale (la zone principale démarre désormais à `tArr - 5`).
- Directions candidates : sortie perpendiculaire (`±90°`) par rapport à la zone de convergence en plus de la fuite radiale et des `±50°`.
- La prédiction couvre donc toute la durée de la rafale : fermeture puis point de convergence, pas seulement la première balle.

### Pam — éventail serré et continu, ennemi en mouvement

- Détection d'éventail : seuil de span abaissé de 8° à 4° (éventail serré de Pam), marge de cône 2,5° → 5° (`fanMarginDeg`).
- Le cône d'éventail coûte maintenant des dégâts par tick (`fanW` 0,06 × dmg × facteur nombre de tirs), au lieu de `coneT × 0,1` seulement. Rester dans l'éventail coûte cher, même entre deux projectiles.
- L'éventail a une durée (`ticks`) et un poids `w` ; il est actif pendant toute la rafale et plus seulement tant que des projectiles sont présents.
- Vitesse de l'ennemi suivie entre deux scans (`state.__vbETrack`, lissée 0,4 / 0,6, plafond 2000 px/s ; champ explicite `vx`/`vy` accepté) et reportée sur l'ennemi et sur l'éventail (`evx`, `evy`).
- L'apex du cône d'éventail suit le déplacement de l'ennemi pendant la rafale (`F.ax + F.evx × TICK × t`).
- Directions candidates de sortie élargies : `axis ± (half + 22°)` et `axis ± (half + 44°)` en plus des sorties existantes.
- Exposition à la sortie : l'ennemi est prédit à la fin de la simulation (`enemyVelTau` 0,6) au lieu d'être supposé immobile.

### Ne pas se rapprocher des ennemis en esquivant

- Nouvelle pénalité linéaire pour toute direction dont la destination est plus proche d'un ennemi que la position actuelle (toutes classes d'ennemis, en plus des zones de sécurité existantes) : `approachW` 0,8, poids ×10 × `enW`. Environ 64–190 dégâts pour 100 px gagnés vers un ennemi (moins qu'un coup, donc l'esquive d'un tir mortel reste prioritaire, mais une sortie latérale qui s'éloigne est toujours préférée).
- La vérification « le plan Auto Move est déjà sûr » (`__ANODE.pick`, `__VELOCITY.pick`) ignore cette pénalité (`opts.noApproach`) pour ne pas déclencher d'esquive inutile ni augmenter les appels natifs.

### Interface et sorties

- Inchangées : `simulate` retourne toujours `{ wall, hits, coneT, clear, dmg, endX, endY, open }`, `bestDirs` retourne `[{a, e, diff}]`, `collectAll` garde tous les champs existants (ajouts seulement : `evx`/`evy` sur les ennemis, `w`/`ticks`/`dmg`/`evx`/`evy` sur les fans).
- Aucun nouveau paramètre obligatoire. `simulate` accepte un 9e argument optionnel `opts` (usage interne uniquement).

## Chiffres avant / après (même machine, `node mesure_v51.js <moteur>`)

Scénario Nani : 3 orbes de Nani (vitesse 2000, dégâts 900, rayon 30) partent de x=400 et convergent vers (1600, 1500) ; joueur en (1500, 1500), Nani ennemi en (400, 1500). Grille 20×20 sans mur, pas d'Auto Move.

| Mesure | v50 | v51 |
|---|---|---|
| Zones `converge` | 1 | 1 |
| Rayon de la zone principale (px) | 84 | 108 |
| Fenêtre de la zone principale (ticks) | 18 → 26 | 13 → 28 |
| Dégâts/tick de la zone principale | 135 | 405 |
| Rester sur place : ticks dangereux / dégâts | 47 / 11 064 | 47 / 13 224 |
| Direction choisie | 285,2° (latérale) | 283,7° (latérale) |
| Ticks dangereux sur la sortie | 40 | 40 |
| Coût de la sortie | 1 600 | 2 140 |
| Destination | (1773, 496) | (1746, 490) |

Lecture : les 40 ticks dangereux et le coût de base (1 600) sont la zone ennemie incompressible (dps 40 × 40 ticks, rayon appris 3170 px) dans ce scénario ouvert sans mur. En v51, la sortie paie en plus 540 de cône d'éventail pendant les premiers ticks où le joueur quitte le cône des 3 orbes (nouveau coût continu de l'éventail) ; rester sur place passe de 11 064 à 13 224 (+19,5 %) et la zone de convergence est 2,2× plus large, 3× plus forte et active 5 ticks avant l'arrivée. La direction reste la même sortie latérale, hors de la zone de convergence, et ne se rapproche pas de Nani.

Scénario Pam : Pam en (2100, 1500) descend de 40 px en 100 ms (240 px/s suivis), 9 tirs en éventail serré de 24° (vitesse 1800, dégâts 300), joueur en (1500, 1500).

| Mesure | v50 | v51 |
|---|---|---|
| Tirs groupés dans l'éventail | 9 | 9 |
| Span (°) | 24,0 | 24,0 |
| Poids par tick dans le cône (`w`) | 0 | 25,2 |
| Durée de rafale (`ticks`) | 0 | 24 |
| Vitesse ennemie suivie (`evy`, px/s) | 0 | 240 |
| Vitesse dans l'éventail (`evy`, px/s) | 0 | 240 |
| Rester dans l'éventail : ticks / dégâts | 21 / 4 137 | 21 / 4 507 |
| Direction choisie | 262,0° | 271,8° (plus perpendiculaire à l'axe) |
| Ticks dangereux sur la sortie | 0 | 0 |
| Coût de la sortie | 0 | 126 |
| Marge (`clear`) de la sortie | 21 191 | 19 741 |
| Destination | (1355, 470) | (1533, 461) |

Lecture : en v51 la vitesse de Pam est réellement suivie (240 px/s) et portée par l'éventail ; le cône coûte 25,2 dégâts/tick, ce qui pousse la sortie à 271,8° (plus loin de l'axe que 262° en v50) ; les dégâts de la sortie restent très faibles (126, cône résiduel de sortie). La marge `clear` est légèrement plus faible car la destination est plus proche de l'axe vertical (moins de dérive vers l'ouest, donc moins de rapprochement).

## Performance (`bench_v34` et `bench_automove`, 6000 images, même machine)

| Mesure | v50 (`libflint_v50work.js`) | v51 (`libflint_v51work.js`) |
|---|---|---|
| ms/image (bench_v34) | 0,074 – 0,091 (0,075 typique) | 0,077 – 0,084 (0,079 typique) |
| ms/image (bench_automove) | 0,074 – 0,082 | 0,079 – 0,084 |
| GC | 0 | 0 |
| alloc Ko/image | 15,3 – 15,6 | 16,2 – 16,4 |
| scans / reuse / plans / A* | 3015 / 8985 / 1500 / 373 | 3015 / 8985 / 1500 / 373 |
| appels natifs setOwn / setThreats / plan | 285 / 285 / 285 | 285 / 285 / 285 |

Le moteur reste sous ~0,085 ms/image. Les appels natifs et les plans sont identiques (pas de régression de comportement Auto Move). L'allocation augmente d'environ 0,9 Ko/image (objets de zones / suivi de vitesse ennemie).

## Tests

| Test | Résultat |
|---|---|
| `node test_autododge_v51.js engine_v51.js` | 74 / 0 (52 tests v50 + 22 tests v51) |
| `node ../work_autododge_v50/test_autododge_v37.js libflint_v51work.js` | 44 / 0 (3 exécutions) |

Nouveaux tests v51 (`test_autododge_v51.js` sections 13 à 15) :

- **Nani fin de rafale** : zone de convergence détectée, élargie (≥ 95 px), forte (≥ 0,4 × 900 dps), active avant l'arrivée (`t0 ≤ 15`), sortie latérale, coût < 25 % du stay, moins de ticks dangereux que rester, destination hors de la zone, pas de rapprochement de Nani.
- **Pam** : ennemi suivi (`evy` ≠ 0), éventail serré 9 tirs détecté (span 24°), poids par tick et durée renseignés, vitesse ennemie portée par l'éventail, sortie hors du cône (> 20° de l'axe), coût < 25 % du stay, pas de rapprochement de Pam.
- **Non-rapprochement** : une direction qui se rapproche d'un ennemi lointain coûte plus cher qu'une direction qui s'en éloigne ; avec un tir venant de l'est et un ennemi au nord-ouest, l'esquive ne se rapproche pas de l'ennemi.

## Ce qui reste à vérifier en jeu (non testable ici)

- Le comportement réel des projectiles de Nani dans Velocity Brawl : identifiant `owner`, `maxRange`, vitesse et `zoneR` réels des orbes, et si les 3 orbes d'une même volée partagent bien le même `owner` et le même `spawn`.
- Le comportement réel de Pam : nombre de tirs, span réel (le seuil est passé à 4°), durée de rafale, et si les balles de Pam arrivent à partager un `owner`/`spawn` exploitable.
- Les directions choisies en match contre Nani et Pam (bord de carte, murs, alliés) et l'absence de collomtage aux ennemis en situation réelle.
- Le ressenti de latence : la vitesse ennemie est suivie sur deux scans (≥ 8 ms d'écart) et lissée ; à vérifier avec le ping réel du téléphone.
- L'équilibre de `approachW` (0,8) en jeu : il ne doit pas gêner les esquives dans les couloirs étroits.

## Ce dont j'ai besoin

- Un assemblage v51 (le chat d'assemblage intégrera `engine_v51.js` dans le bundle) puis un test sur téléphone par Valt contre Nani et Pam.
- Le retour de Valt sur : fin de rafale Nani (est-ce que ça sort à temps ?), Pam (marge de sortie), et le non-rapprochement aux ennemis.
- Si possible, un journal `vb_debug` d'un match contre Nani/Pam pour confirmer les champs réels des projectiles (`owner`, `spawn`, `maxRange`, `_c3029`, `_c3007`) et régler `convergeMul`, `fanW`, `fanEscDeg` sur données réelles.
