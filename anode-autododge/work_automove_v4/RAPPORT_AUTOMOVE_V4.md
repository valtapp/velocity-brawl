# Auto Move v4 — garde des distances contre les brawlers à distance

Date : 28 décembre 2026. Travail isolé dans `anode-autododge/work_automove_v4/`.
Aucun fichier partagé modifié : pas de `js/engine_v50.js`, pas de `build/libflint_v50.js`, pas de script
d'assemblage, pas d'APK. Le dossier ne contient que des copies locales et le nouveau cerveau.

Note : le chemin `C:/Users/Valentin/Downloads/talecrackea` n'existe pas sur cette machine ; le projet
Velocity Brawl est dans `anode-autododge/` (moteur v50 dans `js/engine_v50.js`).

## 1. Fichiers livrés

| Fichier | Rôle |
|---|---|
| `brain_v4_dist.js` | Nouveau cerveau (bloc `var __VB_BRAIN = (function () { … })();`) à intégrer. Part du cerveau v3 **tel qu'embarqué dans `js/engine_v50.js`** (corrections d'audit v50 incluses). |
| `brain_v3_v50_base.js` | Bloc cerveau v50 d'origine, extrait pour référence (avant/après). |
| `engine_v50_am4.js` | Copie locale du moteur v50 avec le cerveau v4 (tests). |
| `libflint_v50_am4.js` | Copie locale de `build/libflint_v50.js` avec le cerveau v4 (bench). |
| `build_engine.js`, `make_libflint.js` | Assemblent les deux copies locales depuis les fichiers d'origine, sans les modifier. |
| `test_automove_v4.js` | 37 tests des cas v4 (courte portée vs sniper, sniper vs tank, sniper vs sniper, dépassement de portée ennemie, lanceur, multi-ennemis mêlés). |
| `test_automove_v3.js`, `test_automove_v2.js`, `test_automove_v29compat.js` | Copies des tests existants, adaptées uniquement là où une assertion encodait l'ancien défaut (voir §5). |
| `measure_v4.js` | Mesure les distances visées et les décisions avant/après. |
| `bench_v34.js`, `bench_automove.js` | Benchmarks (copies). |

## 2. Ce qui change dans `wantDist(t)` (et rien ailleurs)

Tout le reste du cerveau v3 est conservé : table `BRAWLS`, classes et poids de danger, `enemyReachOf`,
`wantDistMulti` (max sur tous les ennemis, plafond 0.92 × portée), champ de coût, barycentre pondéré,
retraite `fleeGoal`, esquive `wExpose`, mémoire hors vue, couvert / peek, leçons.

Deux options nouvelles dans `DEFAULTS` (réglables par `globalThis.__VB_BRAIN_OPTS`) :

| Option | Défaut | Effet |
|---|---|---|
| `safeMargin` | 150 px | marge au-delà de la portée ennemie pour rester hors de portée (la bande de confort `±140` reste alors presque entièrement hors de sa portée) |
| `rangeEdge` | 0.92 | bord de **notre** portée utile, utilisé comme distance cible quand l'ennemi porte plus loin que nous |

Ancien comportement qui causait le retour de Valt :

1. Ennemi qui porte plus loin que nous (`er >= orng`, ex. Piper 2900 contre Shelly 1500 ou Colt 1800) :
   on **fermait** jusqu'à `0.55 × orng` (shotgun) ou `0.66 × orng` (tireur) — soit 825 px ou 1188 px, très
   à l'intérieur de la portée du sniper. On approchait donc alors qu'on était déjà à portée de ses tirs.
2. Ennemi plus court que nous : à vie haute (`hp ≥ 0.80`), la règle « pousse » visait `er + 50`, avec une
   bande basse à `er − 90` : on entrait dans sa portée. D'où « ça va quand même de près ».

Nouveau comportement (`wantDist`) :

- **Ennemi « à distance »** = classe `long` (sniper), `thrower` (lanceur) ou tout ennemi dont la portée
  dépasse la nôtre (`er > orng`) :
  - si l'on peut rester hors de sa portée tout en gardant notre portée de tir (`er + safeMargin ≤ 0.92 × orng`) :
    `want = max(distance de base, er + safeMargin + prudence)` ;
  - sinon (il porte plus loin que nous) : `want = 0.92 × orng`, le bord de notre propre portée. On ne
    s'approche jamais plus près ; si l'ennemi est plus près que la bande, `combatGoal` (inchangé) recule.
- **Ennemi de même portée** (tireur moyen contre nous) : règle v3 conservée (`base + prudence/2`).
- **Ennemi plus court que nous** : plus de poussée à `er + 50` ; on garde `max(base, er + safeMargin + prudence)`.
- **Chevauchement** : viser le bord de notre portée, jamais au-delà de la sécurité.
- Règles v3 tank (`≥ 0.85 × orng`, `≥ er + 120`), courte portée (`≥ 0.72 × orng`, `≥ er + 150`), lanceur,
  vie basse (`+120 px`), vitesse (`ownSpdFactor`) : inchangées, toujours bornées par `rangeEdge × orng`.
- `wantDistMulti` garde la même formule ; seul le plafond utilise `opts.rangeEdge` (0.92 par défaut).

Aucune allocation nouvelle, aucune boucle ajoutée : même coût O(1) par appel, mêmes structures de données.

## 3. Chiffres avant / après (distance visée `want`, en px)

Mesuré par `node measure_v4.js ../js/engine_v50.js` (v50 d'origine) et
`node measure_v4.js engine_v50_am4.js` (v4). « avant » = cerveau v50, « après » = cerveau v4.

| Cas (portée du joueur, ennemi, distance au départ) | Avant | Après | Écart |
|---|---|---|---|
| Shelly 1500 vs Piper sniper 2900, à 900 px (trop près) | 825 (KEEP, reste sur place) | **1380** (FIGHT, recule) | +555 |
| Shelly 1500 vs Barley lanceur 1900, à 1300 px | 1320 | **1380** | +60 |
| Colt 1800 vs Piper sniper 2900, à 1200 px | 1188 | **1656** | +468 |
| Colt 2400 vs Piper sniper 2900, à 1400 px | 1584 | **2208** | +624 |
| Piper 2900 vs Piper sniper 2900, à 1500 px | 2320 | **2668** | +348 |
| Piper 2900 vs Frank tank 700, à 900 px | 2465 | 2465 | 0 (inchangé) |
| Piper 2900 vs Colt 2400, vie pleine, à 1500 px | 2550 | 2550 | 0 |
| Colt 1800 vs Frank tank 700, à 600 px | 1530 | 1530 | 0 (inchangé) |
| Shelly 1500 vs Shelly 1500, à 900 px | 1380 | 1380 | 0 (inchangé) |
| Colt 2400, 3 ennemis : Piper sniper + Frank tank + Shelly | 2040 | **2208** | +168 |
| Colt 2400, 2 ennemis : Frank tank + Shelly (sans sniper) | 2040 | 2040 | 0 (inchangé) |

Décisions associées :

- Shelly 1500 vs Piper à 900 px : avant `stay` (1500,1500) — restait à 900 px du sniper ; après `goal`
  (935,1500) — recule à 1380 px du sniper (distance cible) puis tient la bande 1240–1425.
- Colt 1800 vs Piper à 1200 px : avant `stay` ; après `goal` (950,1500) — recule à 1656 px.
- Piper 2900 vs Piper à 1500 px : avant but à 2320 px ; après but à 2668 px (bord de portée).
- Piper 2900 vs Colt 2400 : bande après `[2410, 2690]` — toute la bande est hors de la portée du Colt (2400).
  Un placement à 2350 px passe en `trop pres: recul controle`.
- Multi (Colt 2400 + Piper + Frank + Shelly) : la distance suit le sniper (2208) ; la cible tirée reste
  la cible faible si elle est plus intéressante, mais la distance subit le plus dangereux (inchangé v3).

## 4. Tests et bench

| Vérification | Résultat |
|---|---|
| `node test_automove_v4.js engine_v50_am4.js` | **37 / 0** |
| `node test_automove_v3.js engine_v50_am4.js` | **46 / 0** |
| `node test_automove_v2.js engine_v50_am4.js` | **42 / 0** |
| `node test_automove_v29compat.js engine_v50_am4.js` | **53 / 0** |

Cas du nouveau test `test_automove_v4.js` : Shelly vs Piper à 900 / 1380 / 2000 px (recul, bande, approche
limitée à 1380), Shelly vs lanceur Barley, Shelly vs Colt 2400 ; Piper vs Frank tank (2465 inchangé, recul
à 900 px, KEEP à 2400 px), Shelly vs Frank (1275 inchangé) ; Piper vs Belle (2668) ; Piper vs Colt 2400
(2550, bande hors portée, recul à 2350 px) ; Colt vs Barley (2050) ; multi 3 ennemis mêlés (2208 imposé
par le sniper, 2040 sans lui, tank seul 2040, shotgun seul 1728, danger cumulé, cible faible + sniper) ;
valeurs v3 conservées (Colt vs Frank 1530, Colt vs Shelly 1650).

Bench `bench_v34.js` sur le bundle local (`libflint_v50_am4.js` vs `build/libflint_v50.js`, mêmes mocks,
5 ennemis, 12 tirs) :

| Mesure | v50 (`libflint_v50.js`) | v4 (`libflint_v50_am4.js`) |
|---|---|---|
| 6000 images, 2 passes | 0.075 – 0.081 ms/image | 0.078 – 0.085 ms/image |
| 12000 images, 3 paires alternées | 0.053 – 0.055 ms/image | 0.047 – 0.053 ms/image |
| alloc Ko/image (12000 images) | 11.2 – 11.3 | 11.1 – 11.5 |
| GC | 0 | 0 |
| plans / A* (12000 images) | 3000 / 759 | 3000 / 754 |
| appels natifs `plan` (12000 images) | 452 | 456 (+4, trajectoire différente) |

Écart dans le bruit de la machine ; pas de régression mesurée, 0 GC sur toutes les passes, pas d'allocation nouvelle.

## 5. Copies de tests adaptées (pourquoi)

Les anciens tests `test_automove_v3/v2/v29compat` contenaient des assertions qui décrivaient exactement
l'ancien défaut. Elles ont été adaptées dans les **copies** du dossier v4, avec un commentaire `v4` :
les fichiers d'origine dans `work_autododge_v50/` ne sont pas modifiés.

- « poussée vie pleine -> portée ennemie + 50 » → devient « notre distance de base hors de la portée
  ennemie » (plus de poussée dans la portée adverse).
- « ennemi longue portée -> on ferme à 66 % » → devient « bord de notre portée (92 %) » (le correctif demandé).
- Hystérésis de bande : distances de test décalées à la nouvelle bande (identiques pour le reste).
- « shotgun colle plus qu'un tireur moyen » : ennemi avec portée déclarée égale pour comparer les classes
  sans que l'ennemi porte plus loin.
- Vie basse / vitesse : scénarios choisis pour que la distance ne soit plus écrêtée par le bord de portée.
- Multi-ennemis et mémoire hors vue : cible faible avec portée lue 1000 pour que le tank reste celui qui
  éloigne ; la mémoire du tank ne rapproche jamais (comparaison `≤` au lieu de `< −100`).
- Esquive sans troisième ennemi : le Colt (table 2400 > 1800) porte plus loin → on s'éloigne (recul) au
  lieu de strafer à distance fixe ; 0 coup prédit vérifié.

## 6. Ce qui reste à vérifier en jeu

1. Vrai ressenti contre Piper / Belle / Mandy / Angelo / Chuck (snipers) et Barley / Dynamike / Grom /
   Tick (lanceurs) : la distance de 92 % de la portée utile est-elle assez loin, ou trop loin (les tirs
   à la limite de portée touchent moins vite) ? Réglable par `__VB_BRAIN_OPTS.rangeEdge` (0.88–0.94).
2. `safeMargin` 150 px : vérifier contre les tireurs moyens (Colt, Brock, Penny, Nani, Jessie) que la
   bande de confort reste hors de leur portée sans coller aux murs / rester hors de vue.
3. Contre un sniper qui avance : le recul est délégué à `combatGoal` (état FIGHT, « trop pres: recul
   controle »), pas à une fuite complète. Vérifier qu'il ne recule pas sans fin dans le gaz ou un mur.
4. Contre un sniper avec mur / buisson : couvert et peek (v3, inchangés) peuvent encore placer plus près
   que 92 % ; vérifier que c'est bien un spot caché et pas une exposition.
5. Multi-ennemis avec sniper + tank au corps à corps : la distance suit le plus dangereux (inchangé v3),
   vérifier la retraite `RETREAT` quand les PV baissent.
6. Leçons apprises (`vb_automove_lessons.json`) : après plusieurs parties, vérifier que `caution` ne
   pousse pas `want` au plafond en permanence (le plafond est `0.92 × orng`).

## 7. Comment intégrer (chat d'assemblage)

1. Copier le bloc `var __VB_BRAIN = (function () { … })();` de `work_automove_v4/brain_v4_dist.js` dans
   le prochain moteur, à la place du cerveau Auto Move (même méthode que `build_engine.js`).
2. Ne pas toucher aux marqueurs `// ===== Velocity Brawl v28 : Auto Move "BRF" (__VB_BRAIN) =====`,
   `vb_automove_lessons.json`, ni à la sentinelle de version.
3. Régénérer `libflint` avec l'outil habituel, puis relancer `test_automove_v4.js`, `test_automove_v3.js`,
   `test_automove_v2.js`, `test_automove_v29compat.js`, `test_v39.js`, `test_v50.js`, et `bench_v34.js`.
4. Ne pas livrer d'APK depuis ce dossier : il ne contient que le code, les tests, le bench et ce rapport.
