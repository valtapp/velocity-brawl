# Rapport Auto Dodge v50 (travail isolé dans `anode-autododge/work_autododge_v50/`)

Date : 27 décembre 2026. Objectif : rendre l'Auto Dodge de Velocity Brawl plus intelligent
(menaces multiples, sorties chiffrées, anticipation avec le ping, collaboration avec l'Auto Move v3,
priorités par brawler) sans dépasser le budget (~0,10 ms/image, ~30 Ko/image, 0 GC).

## 1. Contrainte respectée

Aucun fichier partagé n'a été modifié : pas de `js/engine_v*.js`, pas de `build/libflint_*.js`,
pas de `fast_build.py`, pas d'APK, pas de dépôt git, rien sur le téléphone. Tout est dans
`anode-autododge/work_autododge_v50/`. Les copies de référence demandées sont dans ce dossier :
`engine_v49.js` (moteur actuel), `engine_v35_dodge.js` (copie de `work_autododge/engine_v35.js`),
`test_autododge_v36.js`, `RAPPORT_AUTODODGE.md`, `brain_v3_adapt.js` (non modifié).

## 2. Faiblesses trouvées dans l'esquive actuelle (v49 / v37)

1. **Zone ennemie sur toute la portée** : la zone `kind: "enemy"` d'un brawler couvrait
   `rayon + joueur + marge + portée` (ex. tank : ~1300 px) avec 110 dégâts/tick. Rester à portée
   de tir coûtait des milliers de dégâts, et l'esquive fuyait l'ennemi au lieu de gérer les projectiles.
2. **Pas de vraie hiérarchie de choix** : le score ajoutait tout ; la marge ne servait qu'à
   départager à `1e-9`. Un coup inévitable n'était pas classé « moins de coups d'abord ».
3. **Tirs rebondissants absents** : un tir qui partait dans le mur et revenait n'était pas simulé
   (le mur coupait la portée du tir).
4. **Zones au sol / de contrôle absentes** : seules les zones issues des projectiles étaient lues.
   Les lanceurs (Dynamike, Barley, Tick), la fumée et le poison posés au sol n'entraient pas dans
   la simulation.
5. **Sortie non évaluée** : une direction qui finissait dans un cul-de-sac, collée à un mur, près
   d'un tank ou à découvert face à un sniper n'était pas pénalisée spécifiquement.
6. **Pas de priorité par brawler dans l'esquive** : `tank` existait seulement pour la zone ennemie ;
   les assassins (Edgar, Mortis, Fang, Mico, Lily, Buzz…) et les snipers n'avaient pas de traitement.
7. **Ping ignoré** : la simulation partait de la position affichée, sans prédire la position du
   joueur au moment où l'action arrive.
8. **Dodge contre Auto Move** : avec Auto Move actif, l'esquive utilisait l'angle de visée comme
   référence, rappelait le noyau Anode à chaque image et pouvait annuler un bon placement ou faire
   des allers-retours. Aucune pénalité de changement de plan.
9. **Performance perfectible** : le noyau natif était appelé même quand la direction du plan
   Auto Move était déjà sûre (4926 appels sur 6000 images dans `bench_v34`).

## 3. Ce qui est repris des autres mods et de la vidéo

- **Vidéo « The Decision Layer »** : ordre `candidateCompare` — aucun coup > moins de coups >
  marge au-delà de l'erreur du modèle > coût le plus court ; 60 sorties simulées ; « si immobile »
  chiffré ; pénalité de changement de plan ; position prédite serveur avec ping.
- **Anode / rapport précédent** : hystérésis avec seuil de gain de 15 %, directions de couloir,
  murs et explosions murales, convergence Nani, urgence des impacts proches, simulation sans allocation.
- **Aether** : zones réelles par type de tir, distance de sécurité par profil, ligne de vue.
- **Auto Move v3** : classes `tank / short / assassin / mid / long`, poids `TYPE_W`, mémoire,
  distance de sécurité face aux tanks/shotguns, exposition au point visé, ping plafonné.
- **BRF** : rien de repris pour l'esquive (code incomplet), seulement l'idée de la « chance »
  mesurée (non ajoutée ici, voir limites).

## 4. Algorithmes et poids choisis

Réglages modifiables en jeu via `globalThis.__VB_DODGE_TUNE` (objet déjà présent, complété) :

| Clé | Défaut | Rôle |
|---|---|---|
| `modelErrPx` / `errClear` / `marginBonus` | 10 px / 900 / 20 | marge au-delà de l'erreur du modèle (bonus) |
| `deadEndPen` / `wallHugPen` | 120 / 35 | cul-de-sac (≤ 4 directions ouvertes) et bord de mur |
| `planChangePen` / `planChangeMax` | 45 / 90 | changement de plan Auto Move (angle > 8°) |
| `enemyExpW`, `tankExpW`, `shortExpW`, `assassinExpW`, `sniperExpW` | 0,08 / 0,24 / 0,14 / 0,16 / 0,05 | exposition à la sortie par type, × 900 × marge² |
| `tankSafe`, `shortSafe`, `assassinSafe`, `enemySafe` | 320 / 240 / 260 / 70 px | distance de sécurité à la sortie |
| `bounceMax` | 2 | rebonds simulés (Rico et équivalents) |
| `groundMax` | 12 | zones au sol simulées |
| `pingComp` / `pingMax` | 0,6 / 200 ms | prédiction de la position du joueur |

### 4.1 Collecte des menaces (`__VB_ENG.collectAll`)

- **Projectiles** : inchangé (murs, explosifs, têtes chercheuses, convergence Nani, éventails,
  persistance).
- **Tirs rebondissants** (v50) : si `bounce` / `bounces` / `bounceCount` / `_c3015` / nom
  `rico|bounce|rebond` est présent, le mur ne consomme que le segment ; un rayon mural avec normale
  (`rayWallHit`) réfléchit la direction et ajoute des segments `bounced` avec un `pre` décalé
  (jusqu'à `bounceMax` rebonds).
- **Zones au sol / contrôle** (v50) : lecture de `GroundZones`, `ControlZones`, `MapZones`, `Zones`,
  `AreaEffects`, `GasClouds`, `PoisonZones`, `DangerAreas` (`x, y, r, dps, ttl, vx, vy`). Une zone
  qui avance est découpée en tranches de 4 ticks sur son trajet.
- **Attaques à retardement** : le délai de pose `_c3007` est déjà converti en `pre` (ticks) ; les
  explosions et zones persistantes sont créées à l'arrivée. Testées avec Pam/Nani.
- **Ennemis** : classe `tank`, `short`, `assassin`, `sniper`, `melee`, `normal`
  (`enemyClassOf`). La zone ennemie devient un **espace personnel** (tank 320 px, short 240,
  assassin 260, normal 70 ; sniper jusqu'à 1400 px) au lieu de toute la portée de tir.
- **Prédiction du joueur** (`predictOwn`) : ping lu dans `state.ping/pingMs/__vbPing` ou
  `__VB_PING`, coefficient 0,6, plafond 200 ms et 90 px ; vitesse lue dans `ownVx/ownVy` sinon
  estimée sur la position précédente (objet réutilisé par state). Sans ping : position inchangée.

### 4.2 Évaluation d'une sortie (`__VB_PLAN.simulate`, `scoreOf`)

Une direction est simulée sur l'horizon (40 ticks) avec tous les projectiles, rebonds, zones,
zones au sol et ennemis en même temps.

- **Destination** (`ex, ey`) : nombre de directions ouvertes (`openDirsAt`, 8 rayons) → pénalité de
  cul-de-sac ; contact d'un mur à moins de `rayon + 18` → `wallHugPen`.
- **Exposition** : pour chaque ennemi (≤ 12) distance à la sortie contre rayon + distance de
  sécurité ; tank ×3, short/assassin plus forts ; sniper seulement si la ligne de vue est dégagée
  (`mapBlockedLine`).
- **Auto Move** : pénalité au but `move.goal` (poids `move.weight`), proximité `move.near`, et
  **pénalité de changement de plan** si l'angle diffère de `move.ang` de plus de 8°.
- **Score (ordre strict, `scoreOf`)** :
  1. `hits × 1 000 000` : aucun coup bat n'importe quel coup ;
  2. sans issue : le moins de coups, puis les dégâts ;
  3. bonus `marginBonus` si la marge dépasse l'erreur du modèle (`clear ≥ errClear`) ;
  4. coût : frolement, zone, cône, trajet, plan, exposition, puis marge infime en départage.
- **Candidats** ajoutés : direction du but, fuite et strafe autour de chaque ennemi proche
  (éloignement ±35°, tangentes ±90°, repli ±135° pour un assassin), sortie des zones réelles,
  côtés des trajectoires et couloirs (v36), direction précédente.

### 4.3 Choix final (`__ANODE.pick`, `__VELOCITY.pick`, `__VB_DODGE`)

- **Vraie menace** (`hasRealThreat`) : un tir, une zone réelle, ou un ennemi dans sa distance de
  sécurité. Une simple zone ennemie lointaine ne déclenche plus d'esquive.
- **Collaboration Auto Move** : si un plan `move` existe et que sa direction est déjà sûre
  (simulation sans pénalité de plan), la direction du plan est rendue telle quelle et le noyau
  Anode n'est pas appelé. Sinon l'esquive se fait **par rapport à `move.ang`** (référence), avec
  hystérésis et pénalité de plan ; dès que la menace disparaît, le plan reprend (`move.ang`).
- **Hystérésis** : direction précédente gardée si gain < 15 %, si écart < 6° ou si elle est déjà
  sans dégât ; changement immédiat si elle devient dangereuse.
- **Position prédite** : `predictOwn` est utilisée pour la simulation et le choix des directions.

## 5. Tests

Tous dans `work_autododge_v50/`. Les copies de tests de non-régression n'ont été modifiées que
sur la regex de version (ajout de `5[0-9]` pour accepter l'en-tête v50) ; aucune assertion changée.

| Test | Résultat |
|---|---|
| `test_autododge_v50.js engine_v50.js` (nouveaux scénarios) | **52 / 0** |
| `test_autododge_v37.js engine_v50.js` (non-régression) | **44 / 0** |
| `test_v49.js libflint_v50work.js` (non-régression, bundle local) | **504 / 0** |
| `test_v39.js libflint_v50work.js` (non-régression, bundle local) | **282 / 0** |
| `test_automove_v3.js engine_v50.js` | **46 / 0** |
| `test_automove_v2.js engine_v50.js` | **42 / 0** |
| `test_automove_v29compat.js engine_v50.js` | **53 / 0** |
| `test_automove.js engine_v50.js` | **53 / 0** |

Scénarios couverts par `test_autododge_v50.js` :
projectile unique venant du côté opposé au mur (mur à l'ouest, esquive nord/sud, sortie vers le mur
pénalisée) ; deux projectiles croisés (sortie diagonale) ; zone au sol qui avance (tranches +
sortie latérale) ; attaque à retardement Pam/Nani (délai `pre`, zones, sortie) ; tir rebondissant
Rico (segment réfléchi, esquive du retour) ; plusieurs sorties dont une seule sûre (couloir vertical,
tir du sud → seule la sortie nord est propre) ; esquive qui ne va pas vers un tank (Franck au nord →
côté sud) ; hystérésis sans tremblement (12 images, écart max < 20°, zéro saut) ; retour à la
position de combat (but au nord, plan conservé quand il est sûr, changement de plan pénalisé) ;
coup inévitable (zone globale → côté du but ; gros projectile → nombre de coups minimal) ; ping
(décalage 48 px pour 100 ms à 800 px/s, plafond 90 px) ; multi-menaces simultanées (tir + zone +
tank).

Note : le test d'allocation de `test_autododge_v37.js` mesure `heapUsed` sans forcer de GC ; il
échoue rarement aussi sur la v49 d'origine (1 fois sur 8 mesuré). Sur v50 il est passé 8 fois sur 8
et la mesure fine ci-dessous confirme 0 GC et moins d'allocation.

## 6. Benchmark avant / après

Node v26.13.1, mêmes machines et mêmes scénarios que v49. Deux passes mesurées ci-dessous
(valeurs stables dans ±0,005 ms).

### `bench_v34.js` (6000 images, 5 ennemis, 12 tirs + nouveaux tirs, Anode + Velocity + Auto Move + aimbot + veilleur)

| Mesure | v49 (avant) | v50 work (après) |
|---|---|---|
| ms/image | 0,108 – 0,112 | **0,076 – 0,081** |
| allocation Ko/image | 30,7 | **15,5 – 15,7** |
| GC | 0 | **0** |
| scans / reuse / plans / A* | 3015 / 8985 / 1500 / 373 | identiques |
| appels natifs `setOwn` / `setThreats` / `plan` | 4926 / 4926 / 4926 | **285 / 285 / 285** |

### `bench_automove.js` (9000 images, 3 passes)

| Mesure | v49 (avant) | v50 work (après) |
|---|---|---|
| ms/image | 0,092 – 0,095 | **0,059 – 0,066** |
| allocation Ko/image | 26,6 | **12,7 – 13,0** |
| GC | 0 | **0** |
| scans / reuse / plans / A* | 4523 / 13477 / 2250 / 567 | identiques |
| appels natifs `setOwn` / `setThreats` / `plan` | 7344 / 7344 / 7344 | **385 / 385 / 385** |

Les gains viennent surtout de l'arrêt des appels au noyau Anode quand la direction du plan
Auto Move est déjà sûre (vraie menace évaluée en JS, tampons réutilisés). Le travail ajouté
(rebonds, zones au sol, exposition, cul-de-sac, ping) reste sans allocation par image dans le
budget : **≤ 0,08 ms/image, ≤ 16 Ko/image, 0 GC**.

## 7. Limites

- **Non testé en jeu** : pas d'accès à l'écran du téléphone ; les gains réels (Rico, lanceurs,
  tanks, ping) restent à confirmer en partie. Les tests sont synthétiques sous Node.
- **Rebonds** : détection par marqueurs `bounce / bounces / bounceCount / _c3015` ou nom
  `rico / bounce / rebond` ; le champ réel du jeu est à confirmer. Rebond de coin approximé,
  pas de rebond hors carte.
- **Zones au sol** : lues dans une liste de clés connues (`GroundZones`, `ControlZones`, `Zones`,
  `AreaEffects`, `GasClouds`…) ; si le jeu expose une autre clé, l'ajouter à `GZ_KEYS`.
- **Noyau Anode natif** : il ne connaît ni les rebonds ni les zones au sol (pas de changement natif) ;
  ces menaces sont gérées par le chemin JS (Velocity / planificateur). Quand Auto Move est actif et
  que sa direction est sûre, Anode n'est plus appelé.
- **Ligne de vue sniper** : échantillonnage grossier (pas de 60 px, 12 points max).
- **Ping** : prédiction basée sur la vitesse lue (`ownVx/ownVy`) ou estimée entre deux positions ;
  plafonnée à 90 px pour éviter les sauts.
- **Hystérésis** : mémoire dans `state.__vbPick` ; si l'objet `state` change à chaque image en jeu,
  l'anti-tremblement sera moins actif.
- **Chance affichée / calibration** : non implémentée (la vidéo calibre sur 5 275 décisions réelles ;
  nos tests sont synthétiques). Piste future : journaliser marge annoncée et coup reçu.
- **Bench** : les appels natifs simulés sont des mocks ; le gain réel dépend du coût du vrai
  noyau Anode (le JS évite simplement de l'appeler sans nécessité).

## 8. Fichiers livrés (`anode-autododge/work_autododge_v50/`)

| Fichier | Rôle |
|---|---|
| `engine_v50.js` | **moteur modifié** (bloc moteur complet à intégrer, base `engine_v49.js`) |
| `engine_v49.js` | copie de référence du moteur actuel |
| `engine_v35_dodge.js` | copie de `work_autododge/engine_v35.js` (contrat v37 inchangé) |
| `brain_v3_adapt.js` | copie non modifiée du cerveau Auto Move v3 |
| `test_autododge_v50.js` | 52 tests des améliorations v50 |
| `test_autododge_v37.js`, `test_v49.js`, `test_v39.js`, `test_automove_v3.js`, `test_automove_v2.js`, `test_automove_v29compat.js`, `test_automove.js` | non-régression (copies, regex de version étendue à v50) |
| `test_autododge_v36.js`, `RAPPORT_AUTODODGE.md` | copies de référence |
| `bench_v34.js`, `bench_automove.js` | benchmarks adaptés à l'en-tête v50 |
| `make_libflint_v50work.js` | recolle le préfixe de `build/libflint_v49.js` + `engine_v50.js` → `libflint_v50work.js` (local, non livrable) |
| `libflint_v50work.js` | bundle local de test |
| `RAPPORT_AUTODODGE_V50.md` | ce rapport |

## 9. Comment intégrer (chat d'assemblage)

1. Copier `work_autododge_v50/engine_v50.js` comme base du prochain moteur (`js/engine_v50.js`) :
   c'est le bloc complet, autonome ; `brain_v3_adapt.js` et le repli `__VB_BRAIN_V29` sont inchangés
   et conservés à l'identique. Les marqueurs v28/v37/v39/v49 et `__vbMoveOk` sont conservés.
2. Créer `make_engine_v50.py` comme `make_engine_v49.py` mais avec `engine_v50.js` en base (ou
   remplacer le bloc moteur du bundle par `engine_v50.js`, même méthode que `make_work_libflint.js`).
3. Régénérer `build/libflint_v50.js` avec `fast_build.py` ; aucun changement natif
   (`libanode_autododge.so` et le pont `setMap/setBounds/setOwn/setThreats/plan` sont inchangés).
4. Adapter les regex de version des tests v39/v49/v37 et de `bench_v34`/`bench_automove` pour
   accepter `v50` (comme dans les copies de ce dossier), puis lancer :
   `test_autododge_v50.js`, `test_v49.js`, `test_v39.js`, `test_autododge_v37.js`,
   `test_automove_v3.js`, `test_automove_v2.js`, `test_automove_v29compat.js`, `test_automove.js`,
   `bench_v34.js` et `bench_automove.js`.
5. Réglages optionnels en jeu : `globalThis.__VB_DODGE_TUNE` (voir section 4).
6. Ne pas livrer d'APK depuis ce dossier : il contient seulement le code, les tests, le bench et ce rapport.
