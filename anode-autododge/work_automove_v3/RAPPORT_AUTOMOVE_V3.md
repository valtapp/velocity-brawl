# Auto Move v3 — adaptation par brawler et plusieurs ennemis

Date : 27 décembre 2026. Travail isolé dans `anode-autododge/work_automove_v3/`.
Aucun fichier partagé modifié : pas de `js/engine_v*.js`, pas de `build/libflint_*.js`, pas de `fast_build.py`,
pas de `work_v47/`, pas d'APK, aucun dépôt git touché. Le dossier ne contient que des copies et le nouveau cerveau.

## 1. Fichiers livrés

| Fichier | Rôle |
|---|---|
| `brain_v3_adapt.js` | Nouveau cerveau (bloc `var __VB_BRAIN = (function () { … })();`) à intégrer. Part du cerveau v30. |
| `engine_v39_am3.js` | Copie du moteur v39 avec le cerveau v3 (tests et bench). |
| `libflint_v39_am3.js` | Copie locale de `build/libflint_v39.js` avec le cerveau v3 (test_v39, bench complet). |
| `build_engine.js` | Assemble `engine_v39_am3.js` et `libflint_v39_am3.js` depuis `engine_v39.js` et `brain_v3_adapt.js`. |
| `test_automove_v3.js` | 46 tests des nouvelles règles (tables, sniper vs tank, tank/shotgun proche, sniper, 2 et 3 ennemis, mémoire hors vue, esquive exposée). |
| `test_automove_v2.js`, `test_automove_v29compat.js`, `test_v39.js` | Non-régression (copies des tests existants). |
| `bench_automove.js`, `bench_v34.js`, `prof_automove.js` | Benchmarks et profil (copies). |
| `brain_v30_costmodel.js`, `brain_v29_automove.js`, `engine_v39.js` | Références non modifiées. |

## 2. Ce qui change par rapport au v30

Tout le cerveau v30 est conservé : boucle unique LIRE → PRÉDIRE → CHIFFRER → CLASSER → AGIR, 8 états
(`GAS > RETREAT > KILL > FIGHT > LOOT > HUNT > SEARCH > ROAM`), champ de coût Dijkstra, option « Rester ici »,
anti-oscillation, esquive classée avec les déplacements, couvert/peek, leçons par brawler, contrat de sortie
(`ang`, `goal`, `navGoal`, `cands`, `weight:0.15`, `aim`, `targetId`, `dbgT`, `decision`, `stateOrder`).

### 2.1 Table des brawlers et sources

Une seule table `BRAWLS` (`brain_v3_adapt.js`) donne pour chaque brawler la portée (px), la vitesse (px/s) et la
classe (`tank`, `short`, `mid`, `long`, `thrower`). Elle sert au joueur (portée, vitesse, classe) ET aux ennemis
(portée, type, poids de danger).

- 20 brawlers : valeurs reprises de la table `BRAWLERS` de l'aimbot v26 (`work_automove_v2/engine_v39.js`,
  section v38 : piper 2900, colt 2400, brock 2400, rico 2200, jessie 2300, penny 2600, nani 2300, belle 2900,
  bo 2300, barley 1900, dynamike 1800, shelly 1500, bull 1300, emz 1700, gene 1900, tara 1700, spike 1900,
  crow 2000, leon 1700, poco 1900).
- Autres brawlers : valeurs de référence Brawl Stars (1 tuile = 300 px), classe déduite du rôle habituel.
  **À confirmer en jeu** (surtout les vitesses et les lanceurs).

Classes et poids de danger (`TYPE_W`) :

| Classe | Exemples | Portée (px) | Poids |
|---|---|---|---|
| `tank` | bull, frank, primo/elprimo, rosa, jacky, darryl, edgar, mortis, bibi, mico, fang, kenji, shade, lily, sam, draco, hank, ash, clancy | 500 – 1300 | 1.6 |
| `short` | shelly, nita, gale, colette, griff, buzz, cordelius, buster, stu | 900 – 1700 | 1.25 |
| `thrower` | barley, dynamike, tick, grom, sprout, willow, larry/larrylawrie, juju | 1700 – 2100 | 1.15 |
| `mid` | colt, brock, rico, jessie, penny, nani, bo, 8bit, ruffs, byron, amber, crow, leon, emz, gene, tara, spike, poco, surge, max, squeak, lou, otis, carl, maisie, meeple | 1700 – 2600 | 1.0 |
| `long` | piper, belle, mandy, angelo, chuck | 2800 – 3000 | 0.9 |

Ordre de lecture de la portée ennemie (`enemyReachOf`) :

1. Portée lue dans les données du jeu (`e.range`, `maxRange`, `attackRange`… via `collectShared`) : **prioritaire**.
2. Sinon portée apprise par les leçons (`vb_automove_lessons.json`, `lessons.reachFor`).
3. Sinon table `BRAWLS` par nom.
4. Sinon estimation par type : tank 800, short 1200, thrower 1800, mid 1600, long 2600.
5. Sinon 0 (aucune invention).

Le poids d'un ennemi combine : type (`TYPE_W`), vie (`0.5 + 0.5 × hpFrac`), visibilité (`1` visible,
`rememberWeight 0.55` pour une dernière position connue).

Portée du brawler joué (`ownRangeOf`) : tir observé (`__vbOwnRange`, maxRange) > champs `state.ownRange`… > table
`BRAWLS` (source `"table brawler"`) > défaut 1800. La vitesse vient de `ownSpd` (passé par le moteur), sinon de
la table. La classe vient de la table, sinon des seuils de portée (≤ 600 melee, ≥ 1600 long, sinon mid).

### 2.2 Distance adaptée au brawler JOUÉ

`ownBaseWant()` remplace les seuils fixes :

| Classe jouée | Distance de base |
|---|---|
| melee (sans profil) | `ownRad + 150` |
| tank | `max(ownRad + 150, 0.32 × portée)` |
| short (shotgun) | `0.55 × portée` |
| mid | `0.66 × portée` |
| long (sniper) | `0.80 × portée` |

Puis : facteur de vitesse `1 − (vitesse − 800) / 8000` borné à `[0.94, 1.06]` (plus rapide → colle un peu plus) ;
règle de poussée `hp ≥ hpPush (0.80)` ; si `hp < hpCautious (0.40)` → `+hpCautiousPx (120 px)` (sauf tank/melee) ;
puis les règles de portée ennemie existantes (hors portée ennemie si possible, sinon distance efficace).

### 2.3 Distance adaptée aux brawlers EN FACE

`wantDist(t)` garde la logique v30 et ajoute, selon `enemyTypeOf(t)` :

- `tank` (ou drapeau tank/corps à corps) : `want ≥ 0.85 × notre portée` et `want ≥ portée ennemie + 120 + prudence`.
- `short` (shotgun/courte portée) : `want ≥ 0.72 × notre portée` et `want ≥ portée ennemie + 150 + prudence`.
- `thrower` (lanceur avec zone) : `want ≥ min(0.92 × portée, portée ennemie + 80 + prudence)`.
- `mid` / `long` : règles v30 (dépasser sa portée si la nôtre est plus longue, sinon fermer à notre distance).

### 2.4 Plusieurs ennemis (formules)

Menaces précalculées une fois par plan dans des tableaux fixes (`_th*`, aucune allocation), jusqu'à 12 ennemis
(visibles + connus hors vue, dernière position prédite par la mémoire existante) :

- Poids de proximité : `w_i = TYPE_W[type_i] × (0.5 + 0.5 × hpFrac_i) × vis_i / (1 + (d_i / enemyMid)²)`
  avec `enemyMid = 700 px`, `vis = 1` visible, `0.55` hors vue.
- Somme des dangers : `danger = Σ w_i` (le plus proche et le plus dangereux pèsent plus).
- Barycentre pondéré : `B = Σ (w_i × pos_i) / Σ w_i` (exposé dans `p.danger`, `p.dangerTop`, `p.threats`).
- Distance retenue : `want = min(0.92 × portée, max(wantDist(cible), max_i wantDist(ennemi_i)))`
  → le plus dangereux impose la distance sans dépasser notre portée de tir (on reste à portée du plus faible /
  de la cible principale si son `wantDist` est plus court).
- Champ de coût : le danger par tuile est multiplié par `ew_i` (type × vie × vue), et une pénalité anti-pince
  `wBetween × (1 − d/r)` est ajoutée autour du milieu de chaque paire d'ennemis (350 ≤ séparation ≤ 2300 px,
  rayon `r = clamp(0.33 × séparation, 160, 480)`).
- Retraite (`fleeGoal`) : sur 24 directions, score = `−900 × Σ_i (TYPE_W × vie × vis) / (1 + (d_i/700)²)`
  `+ 0.35 × min(sécurité, 900) + 180 × alignement avec (joueur − barycentre)`, puis pénalités murs / dangers /
  gaz / centre comme avant. On choisit donc le côté qui offre **le moins de menaces cumulées**, pas seulement
  la fuite du plus proche, et on s'éloigne du barycentre (pas entre deux ennemis).
- Esquive : les candidats `dodge` (kind 4) reçoivent en plus `wExpose (0.9) × Σ_i TYPE_W × vie × vis / (1 + d_i²/490000)`
  au point visé : on ne s'expose pas à un troisième ennemi en esquivant un projectile.
- Mémoire : un ennemi connu hors vue (Gem Grab, buisson, disparu du scan) reste compté (poids × 0.55) jusqu'à
  `memMs (6000 ms)` ; sa portée effective dans le champ est réduite à 0.85 × portée (position incertaine).

### 2.5 Poids choisis et raison

| Option | Valeur | Raison |
|---|---|---|
| `enemyMid` | 700 px | Échelle de chute du poids de proximité (env. 2,3 tuiles) : à 700 px le poids est divisé par 2. |
| `TYPE_W` | tank 1.6, short 1.25, thrower 1.15, mid 1.0, long 0.9 | Un tank/shotgun proche est le plus dangereux ; un sniper loin l'est moins. |
| `rememberWeight` | 0.55 | Une dernière position connue compte, mais moins qu'un ennemi vu. |
| `wBetween` | 1.8 par tuile | Une tuile entre deux ennemis coûte ~1,8 (plus que `wSpacing` 0,9) : on sort de la pince. |
| `wExpose` | 0.9 | Poids de l'exposition cumulée pour les candidats d'esquive. |
| `ownSpeedRef` | 800 px/s | Vitesse de référence des tests et du jeu. |
| `hpPush` / `hpCautious` / `hpCautiousPx` | 0.80 / 0.40 / 120 px | Pousse à vie haute, recule un peu à vie basse. |
| `dangerSpan` | 1.35 | Déclaré (compatibilité) ; utilisé pour qualifier la zone « en face » si besoin. |

## 3. Tests

| Test | Résultat |
|---|---|
| `test_automove_v3.js engine_v39_am3.js` | **46 / 0** |
| `test_automove_v2.js engine_v39_am3.js` | **42 / 0** |
| `test_automove_v29compat.js engine_v39_am3.js` | **53 / 0** |
| `test_v39.js libflint_v39_am3.js` | **282 / 0** |
| `test_automove.js engine_v39_am3.js` (racine, v29) | **53 / 0** |

Cas couverts par `test_automove_v3.js` : tables et repli (portée lue prioritaire, brawler inconnu, tank inconnu),
brawler joué sniper (piper) vs tank (frank) et shotgun (shelly) vs tireur (colt), vie basse et vitesse du joueur,
tank proche (distance de sécurité ≥ 85 % et ≥ portée + 120, pas d'approche), shotgun proche (hors portée 1500+150),
ennemi sniper (mur → couvert/peek, pas de tir ; plein air → distance efficace), deux ennemis de types différents
(le plus dangereux impose la distance, cible faible seule plus proche, somme des dangers, plus proche pèse plus),
deux ennemis de part et d'autre (retraite RETREAT loin du barycentre pondéré, pas entre les deux), trois ennemis
(côté est le moins menacé choisi), ennemi connu hors vue en Gem Grab (dernière position comptée, tank impose la
distance, expiration après `memMs`), esquive avec tank au nord (côté sud choisi, 0 coup), comparaison sans tank.

## 4. Surcoût mesuré

Machine : Windows, Node v26.13.1, mêmes mocks et mêmes scénarios que v47 (5 ennemis, 12 tirs, 6000–9000 images,
1500 plans sur 6000 images).

| Mesure | v30 (`libflint_v39_am2`) | v3 (`libflint_v39_am3`) | Écart |
|---|---|---|---|
| `bench_v34.js` (9000 images, 3 paires inversées) | 0,090 / 0,091 / 0,089 ms/image | 0,090 / 0,092 / 0,090 ms/image | **≈ +0,001 ms/image** (parité dans le bruit) |
| `bench_v34.js` allocation, GC | 26,2 – 26,3 Ko/image ; 0 GC | 26,3 – 26,5 Ko/image ; 0 GC | +0,2 Ko/image ; **0 GC** |
| `prof_automove.js` `planMsPerPlan` (8000 images, 5 paires) | 0,0581 – 0,0660 ms | 0,0490 – 0,0554 ms | **aucun surcoût mesuré** (dans le bruit, v3 souvent en dessous) |
| Inondations du champ (8000 images) | 310 | 320 (+3 %) | +0,00015 ms/image environ |
| `bench_automove.js` (9000 images, 3 paires) | 0,095 – 0,100 ms/image | 0,099 – 0,108 ms/image | **+0,002 à +0,008 ms/image** selon la passe (bruit de machine, ordre inversé) |

Cause du léger écart sur `bench_automove` : ~10 inondations de plus (le placement change légèrement) et une
passe CPU plus lente ; le travail ajouté par plan est O(n) sur ≤ 12 ennemis (précalcul des menaces + boucle de
paires dans le terme de tuile), sans allocation. Toutes les mesures restent dans l'objectif : **≈ 0,09–0,11 ms/image,
≈ 30 Ko/image (26–31 Ko selon le banc), 0 GC**. Le surcoût propre du cerveau v3 est estimé à **≤ +0,002 ms/image
(≤ +2 %)**, très en dessous du surcoût du cerveau v30 face au v29 (+0,006–0,008 ms/image, voir V47.md).

## 5. Ce qui reste à confirmer en jeu

1. Portées et vitesses de la table `BRAWLS` pour les brawlers hors table aimbot (surtout les vitesses et les
   lanceurs `thrower`). Les leçons apprises (`reach`) corrigent la portée ennemie dès qu'un tir dépasse.
2. Vraie valeur de `enemyMid` (700 px) et des poids `TYPE_W`, `wBetween`, `wExpose` : à ajuster via
   `globalThis.__VB_BRAIN_OPTS` sans reconstruire le cerveau.
3. Comportement de la retraite à trois ennemis dans les cartes avec murs (les tests sont sur carte vide) et en
   Gem Grab quand un ennemi sort du scan (poids mémoire 0.55).
4. Confirmer que le tank joué par l'IA ne colle pas trop (classe `tank` : base 0.32 × portée) sur un vrai combat.
5. Le seuil de vie `hpCautious` 0.40 et `hpCautiousPx` 120 px.

## 6. Comment intégrer (chat d'assemblage)

1. Copier le bloc `var __VB_BRAIN = (function () { … })();` de `work_automove_v3/brain_v3_adapt.js` à la place du
   cerveau Auto Move dans le moteur de la prochaine version (même méthode que `build_engine.js` : remplacer entre
   `var __VB_BRAIN = (function () {` et `globalThis.__VB_BRAIN = __VB_BRAIN;`). Les marqueurs `// ===== Velocity
   Brawl v28 : Auto Move "BRF" (__VB_BRAIN) =====` et `vb_automove_lessons.json` sont conservés.
2. Mettre à jour les en-têtes de version et la sentinelle d'extraction comme d'habitude (le cerveau n'y touche pas).
3. Régénérer `libflint` avec `fast_build.py` (le cerveau est dans le JS, pas de changement natif).
4. Relancer les tests : `test_automove_v3.js`, `test_automove_v2.js`, `test_automove_v29compat.js`, `test_v39.js`,
   `test_automove.js`, puis `bench_v34.js` et `bench_automove.js` pour confirmer ~0,09–0,11 ms/image, ~30 Ko/image, 0 GC.
5. Optionnel : `work_v47/brain_v31_opt.js` contient une version optimisée du champ de coût v30 ; porter les ajouts
   v3 dessus si on veut réduire encore le coût du champ (non nécessaire ici, le surcoût v3 mesuré est ≤ +0,002 ms/image).
6. Ne pas livrer d'APK depuis ce dossier : il ne contient que le code, les tests, le bench et ce rapport.
