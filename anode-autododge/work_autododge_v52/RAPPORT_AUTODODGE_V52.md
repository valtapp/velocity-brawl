# Auto Dodge v52 (base v51) — lanceurs (Barley, Grom, Dynamike, Tick, Sprout), esquive meme sans mouvement et correction Nani

> Mise a jour Nani : toutes les modifications Nani sont faites **directement dans `engine_v52.js`**
> (mis a jour sur place, pas de `engine_v52b.js`).

Tout le travail est dans `work_autododge_v52/` uniquement. Aucun bundle partagé (`js/engine_v51.js`,
`build/libflint_v51.js`) ni script d'assemblage n'a été modifié.

## Fichiers du dossier

- `engine_v52.js` : moteur d'esquive v52 (copie de `work_autododge_v51/engine_v51.js` + corrections).
- `test_autododge_v52.js` : tests v51 (74) + 50 tests v52 (lanceurs / position figee) + 31 tests Nani (sections 21 a 24) = 155 tests.
- `make_libflint_v52work.js` : assemble une copie locale `libflint_v52work.js` (préfixe de
  `work_autododge_v51/libflint_v51work.js` + `engine_v52.js`) pour le bench local.
- `libflint_v52work.js` : copie locale générée (bench seulement, non livrable).
- `mesure_v52.js` : mesure les cas Barley, Grom, Dynamike, position figée et Nani sur v51 et v52.
- `bench_v34.js`, `bench_automove.js` : copies des benches existants.

## Ce qui existait déjà en v50/v51

- **Zones au sol génériques** (`GroundZones`, `ControlZones`, `Zones`, `AreaEffects`, `GasClouds`…) :
  lues par `collectGroundZones`, découpées en tranches de 4 ticks si une vitesse est fournie.
  Conservé tel quel.
- **Projectiles à zone** (`_c3029` rayon de zone + `_c3016` durée restante) : une zone `impact` à
  l'arrivée (`arrival-1` à `arrival+5`), une zone `persistent` après l'arrivée, et une zone `blast`
  au point de passage. Un tir de type Barley (owner `barley`, `_c3029: 160`, `_c3016: 3.0`) créait
  donc des zones, mais :
  - le projectile était arrêté par les murs (pas de cloche au-dessus du décor) ;
  - le rayon de zone n'avait pas de valeur par défaut par lanceur ;
  - la durée d'explosion était fixe (5 ticks) et non par lanceur ;
  - **Grom** n'avait aucune zone par défaut (aucun `_c3029` en v51 → 0 zone créée) et pas de croix ;
  - **Dynamike** n'avait pas de durée d'explosion par baril (5 ticks) ni de traitement par lanceur ;
  - les attaques à retardement (`_c3007`) étaient déjà converties en `pre` (ticks), conservé.
- **Collision directe** du projectile avec le joueur : conservée (le projectile reste simulé).

## Ce qui a changé dans `engine_v52.js`

### 1. Lanceurs (tirs en cloche et zones d'arrivée)

- Table `THROWERS` (barley, grom, dynamike, tick, sprout, willow, larry/larrylawrie, juju) :
  rayon de zone par défaut, durée d'explosion (`blast`), durée au sol par défaut (`persist`),
  drapeau `cross` pour Grom.
- Détection du lanceur (`throwerOf`) : champs directs du projectile (`ownerName`, `brawler`,
  `name`, `kind`…), `owner` texte, `owner` pointeur/identifiant retrouvé dans `Players`, `Enemies`,
  `_c2915`, `_c2990` ; marqueurs génériques `lob` / `arc` / `thrower`. Aucune allocation pour un
  projectile ordinaire (chemin rapide).
- Un projectile de lanceur (`lob`) :
  - **passe au-dessus des murs** (pas de `wallDist`, pas de rebond) et arrive à
    `départ + direction × maxRange` ;
  - reçoit un rayon de zone par défaut si `_c3029` est absent (`THROWERS[...].r`) ;
  - crée une zone `throw` (explosion) à l'arrivée : `arrival-1` à `arrival + blast`, dégâts
    `0.04 × dmg` par tick (`throwBlastMul`) ;
  - crée une zone `persistent` (flaque) si `_c3016` donne une durée, ou sinon la durée par défaut
    du brawler (Barley 60 ticks, Tick 16 ticks d'explosion, etc.), dégâts `0.03 × dmg` par tick
    (`throwPersistMul`) ; le type de zone reste `persistent` (compatibilité test v37).
- **Grom** : en plus du centre (rayon 150 par défaut), 4 bras sur les axes de la carte
  (`x ± armD`, `y ± armD`), `armD = r × gromArmMul (1,0)`, `armR = r × gromArmR (0,9)`, même
  fenêtre temporelle que le centre.
- **Dynamike** : chaque baril est traité comme un lanceur (zone à son point d'arrivée, durée
  `blast` 10 ticks). Le délai de pose `_c3007` (400 ms dans le test) décale la fenêtre (`t0 ≥ 26`).
  Les plusieurs barils d'une même volée donnent chacun une zone ; l'esquive sort de l'union.
- **Tick / Sprout** : cloche par-dessus les murs ; la zone arrive bien de l'autre côté du mur.
- **Barley** : flaque persistante après l'explosion ; l'esquive sort avant l'impact (t0 ≥ 21) et
  la destination est hors du rayon de la flaque.
- Réglages ajoutés à `__VB_DODGE_TUNE` : `throwBlastMul` 0,04, `throwPersistMul` 0,03,
  `gromArmMul` 1,0, `gromArmR` 0,9, `stationarySpeed` 120, `stillMs` 60.

### 2. Esquive meme sans mouvement (position figée)

Cause trouvée : en v51, sans plan Auto Move, `__VELOCITY.pick` renvoyait `undefined` dès que la
direction de **visée** simulée était sûre (`curDmg <= 0`), et `__ANODE.pick` renvoyait `undefined`
dès que l'angle du noyau était proche de la visée (`diffRef < tol`). Or `undefined` = « garde
l'entrée du joueur » : si le joueur ne touche rien, il reste immobile et se fait toucher. Mesuré :
sur un tir venant de l'est avec visée au nord, v51 renvoyait `undefined` 8 images sur 8 alors que
rester immobile coûte 3 050 dégâts.

- Nouvelle fonction `ownStill(state, ownPos, now)` : vitesse nulle si `ownVx/ownVy` (ou
  `velX/velY`, `vx/vy`) est fournie ; sinon suivi de position par état (`state.__vbStill`),
  immobile si vitesse observée < `stationarySpeed` (120 px/s).
- `__VELOCITY.pick` :
  - `firmV = !move || still` : sans plan Auto Move, ou joueur immobile ;
  - si la direction de visée est sûre mais `firmV` : renvoie la meilleure direction de
    `bestDirs` (direction ferme) au lieu de `undefined` ;
  - si le plan Auto Move est sûr : `move.ang` est toujours renvoyé tel quel (inchangé) ;
  - si le plan est dangereux : renvoie `best.a` (déjà en place), jamais `undefined`.
- `__ANODE.pick` : après un plan Auto Move sûr (inchangé), la branche « angle proche de la visée »
  renvoie l'angle d'esquive du noyau (direction ferme) au lieu de `undefined`.
- Interface et sorties inchangées : `simulate` retourne toujours
  `{ wall, hits, coneT, clear, dmg, endX, endY, open }`, `bestDirs` `[{a, e, diff}]`, `collectAll`
  garde tous les champs existants (ajouts seulement : `lob`/`thr`/`thrDef` sur les items,
  `ownStill`/`throwerOf`/`THROWERS` exportés par `__VB_ENG`). Aucun paramètre obligatoire nouveau.
- La pénalité de non-rapprochement (`approachW` 0,8) est inchangée et s'applique aussi aux sorts
  depuis une position figée (test 20f).

### 3. Correction Nani (analyse de `analyse_video_nani/RAPPORT_NANI_VIDEO.md`)

Contexte mesure dans la video : Valt (5400 PV) immobile a 20-30 px pres sous les orbes de Nani,
3 volees de 3 orbes a 1600 degats par orbe ; v51 ne sortait jamais de la zone et ne reagissait
pas au coup recu a 1,67 s. Les 9 pistes du rapport sont appliquees comme suit :

- **Volee par groupe d'orbes** : `collectAll` regroupe les orbes par proprietaire, apparition
  (±60 ms, `naniVolleyMs`), vitesse (±10 %), jusqu'a 5 orbes (ou 1 orbe si le proprietaire est
  Nani). Groupes dans `_volSeenE` / `_volGrp` reutilises (zero allocation). Une seule zone
  `converge` par volee, avec l'origine de la volee (`sx`, `sy`), `volley: true`, `curved`,
  `arrival`. Les orbes individuels restent simules pour la collision directe.
- **Zone de convergence active des le debut** : `t0 = convergeStart` (1 tick) au lieu de
  `arrival - 5` (t0 = 9 en v51), `t1 = vArr + 10`. Rayon
  `max(convergeRMin 120, 2 × baseR + 48, demi-ouverture + baseR + 30)` plafonne a
  `convergeRMax 280` (120 px dans le cas de la video au lieu de 108).
- **Sortie perpendiculaire a l'axe Nani → joueur** : candidats ajoutes a ±90°, ±72°, ±108° de
  l'axe ; `lateralSide` choisit le cote en verifiant les murs (`P.dirBlocked`) et alterne par
  rapport au choix precedent.
- **Direction ferme meme avec Auto Move** : `firmV = !move || still || volley || hit` ; en volee
  ou juste apres un coup, le plan sur Auto Move n'est plus retourne tel quel et `__VB_DODGE` ne
  retombe plus sur `move.ang`.
- **Ne pas esquiver vers Nani** : penalite douce `naniApproachW` 4,0 par px gagne vers l'origine
  de la volee, penalite dure `naniApproachHard` 5e6 si on se rapproche de plus de
  `naniApproachMin` 15 px (necessaire car `hits × 1e6` domine sinon).
- **Reaction au coup recu** : `hitReact(state, ownPos, now)` lit `ownHp/ownHP/ownHealth/__vbOwnHp`
  et le maximum ; seuil `max(hitMinDmg 100, 3 % PV max)`. Un coup declenche `state.__vbHit`
  (1500 ms, `hitReactMs`), remet `state.__vbPick.t` a 0 et force une nouvelle direction
  perpendiculaire, cote oppose au choix precedent. `__VB_DODGE` court-circuite Anode et appelle
  Velocity quand le coup est actif. Si l'etat n'expose pas les PV, aucune reaction (comportement
  v51).
- **Orbes courbes** : `orbCurveMark` suit le cap par projectile (`state.__vbOrbHd`) et marque
  l'orbe des que le cap change de plus de 3°. Si un orbe de la volee est courbe, ou si
  l'intersection echoue / est trop loin (> 450 px), la convergence retombe sur la position du
  joueur.
- **Latence du crochet** : `hookLatMs` (30 ms par defaut) converti en ticks (`hookLatMinTicks` = 1
  tick de base du modele + `round(hookLatMs / 1000 / TICK)`), stocke dans `model.latTicks` (la cle
  de cache du modele inclut la latence). Le joueur reste immobile les ticks de latence, puis
  bouge en retard sur les menaces : les fenetres de collision sont decalees, les orbes touchant
  pendant la phase immobile sont comptes.
- **Urgence pour le crochet** : quand la zone converge a `t0 ≤ urgentTicks` (10 ticks, impact
  proche) ou juste apres un coup, le moteur pose `state.__vbUrgent = now` et
  `state.__vbUrgentAng` (direction ferme) pour que le crochet applique la direction sans attendre.
- **Nouveaux reglages `__VB_DODGE_TUNE`** : `convergeStart` 1, `convergeRMin` 120,
  `convergeRMax` 280, `naniVolleyMs` 60, `naniApproachW` 4,0, `naniApproachMin` 15,
  `naniApproachHard` 5e6, `hitMinDmg` 100, `hitReactMs` 1500, `hookLatMs` 30, `urgentTicks` 10,
  `naniAsym` 1, `naniStickMs` 900.
- Interface inchangee (`hits`, `dmg`, `clear`, `coneT`, `end`) ; ajouts seulement : champs
  `volley/curved/sx/sy` sur les zones, `hitReact` et `orbCurveMark` internes.

## Chiffres avant / après (`node mesure_v52.js <moteur>`)

| Scénario | Mesure | v51 | v52 |
|---|---|---|---|
| Barley (bouteille 800→1650, zone 160, flaque 3,0 s) | zones créées | 3 (`impact` 21-40 r160 dps 25, `persistent` 22-40 dps 20, `blast` parasite à 1500,1500) | 2 (`throw` 21-28 r160 dps 40, `persistent` 22-40 dps 30) |
| | rester immobile : ticks / dégâts | 50 / 7 446 | 31 / 7 197 |
| | sortie : angle / dégâts / destination | 40,5° / 0 / (2291, 2175) | 59,1° / 0 / (2035, 2392) |
| Grom (800→1650, rayon par défaut) | zones créées | **0** (seule la collision directe : 4 679 dégâts) | **5** (centre r150 + 4 bras r135, 16-23, dps 40) |
| | rester immobile : ticks / dégâts | 3 / 4 679 | 19 / 5 648 |
| | sortie : angle / dégâts / destination | 55,4° / 0 / (1742, 1851) | 100,4° / 0 / (1395, 2077) |
| Dynamike (2 barils, retard 400 ms) | zones créées | 3 (`impact` 26-32 et 29-35, `blast` parasite à 1500,1500) | 2 (`throw` 26-37 r140 dps 40, `throw` 29-40 r140 dps 40) |
| | rester immobile : ticks / dégâts | 17 / 4 643 | 15 / 4 815 |
| | sortie : angle / dégâts / destination | 315,5° / 0 / (2147, 865) | 293,4° / 0 / (1914, 546) |
| Position figée (tir de 2000 px/s de l'est, visée au nord, aucune entrée) | directions sur 8 images | `undefined` × 8 (0/8) | 246–248° × 8 (8/8) |
| | avec `ownVx=ownVy=0` | `undefined` | 246° |
| | rester immobile : dégâts | 3 050 | 3 050 |
| | sortie choisie : dégâts | — | 0 (à 246°) |
| Nani (3 orbes 1600, volée convergente à 15 ticks) | zones convergence : rayon / fenêtre | 1 (r108, t9-24) | 1 (r120, **t1-24**) |
| | 12 premiers choix : angle / cos axe | 335,2° / +0,35 | 310,1° / **-0,09** (perpendiculaire) |
| | choix `undefined` sur 12 | 0 | 0 |
| | sortie : orbes touchés / dégâts totaux | 0 / 2 080 | 0 / 15 554 |
| | rester immobile : ticks / dégâts | 62 / 40 046 | 70 / 60 545 |
| Sonde vidéo (`_probe_nani.js`) | 1re direction / ticks de vol | `undefined` → tardive | **tick 0** sur 15 |
| | déplacement avant impact | 0 | **410 px** |
| | `undefined` sur 19 ticks | oui | 0 |

Lecture Nani : la zone converge est active des le premier tick et v52 sort perpendiculairement
(cos axe -0,09 contre +0,35 en v51, soit un choix encore en partie vers Nani), avec une direction
ferme des le tick 0 et 410 px parcourus avant impact. Les degats de sortie augmentent (15 554 contre
2 080) parce que la zone est desormais active pendant que le joueur la traverse : c'est le cout
assume de la piste « zone active des le debut », qui rend surtout l'immobilite beaucoup plus
chere (60 545 contre 40 046, soit un gain de sortie de ~45 000 degats contre ~38 000 en v51).

Lecture : les dégâts de sortie restent à 0 dans les quatre scénarios ; v52 détecte les zones de
Grom (absent en v51), allonge et renforce l'explosion des barils de Dynamike et de la flaque de
Barley, et le joueur immobile reçoit désormais une direction ferme qui sort du tir (0 dégât au lieu
de `undefined`). Les destinations restent latérales et ne se rapprochent pas des ennemis.

## Performance (`bench_v34` et `bench_automove`, 6000 images, même machine)

| Mesure | v51 (`libflint_v51work.js`) | v52 (`libflint_v52work.js`) |
|---|---|---|
| ms/image (bench_v34) | 0,071 – 0,081 | 0,080 – 0,089 (0,083 en passe appairée) |
| ms/image (bench_automove) | 0,071 – 0,073 | 0,067 – 0,069 |
| GC | 0 | 0 |
| alloc Ko/image | 16,2 – 16,4 | 16,5 – 16,8 |
| scans / reuse / plans / A* | 3015 / 8985 / 1500 / 373 | 3015 / 8985 / 1500 / 373 |
| appels natifs `setOwn` / `setThreats` / `plan` | 285 / 285 / 285 | 285 / 285 / 285 |

Le chemin projectile ordinaire ne cree aucune allocation (test des champs directs avant toute
liste) ; le suivi de cap des orbes n'est fait que pour les orbes de type Nani. L'ecart de
ms/image (environ +0,004 ms) est dans le bruit de mesure de la machine (memes compteurs, memes
plans, memes appels natifs) et reste proche de la cible ~0,086 ms/image.

## Tests

| Test | Résultat |
|---|---|
| `node test_autododge_v52.js engine_v52.js` | **155 / 0** (74 tests v51 + 50 tests v52 + 31 tests Nani) |
| `node ../work_autododge_v50/test_autododge_v37.js engine_v52.js` | 44 / 0 |
| `node ../work_autododge_v50/test_automove_v3.js engine_v52.js` | 46 / 0 |
| `node ../work_autododge_v50/test_autododge_v50.js engine_v52.js` | 51 / 1 (voir note) |

Note : dans la copie v50, le test `inevitable: nombre de coups minimal parmi les sorties`
compare au minimum d'une grille de 15° (22 coups) ; v52 trouve 21 coups avec ses candidats plus
fins, donc l'egalite stricte de ce test v50 echoue de 1. Le test equivalent de `test_autododge_v52.js`
utilise la liste de candidats et passe (0 echec). Le fichier `work_autododge_v50/` n'a pas ete modifie.

Nouveaux tests Nani (`test_autododge_v52.js` sections 21 a 24) :

- **Volee de 3 orbes** : une seule zone converge, origine de la volee, active des le tick 1,
  rayon ≥ 120, candidats perpendiculaires présents, sortie perpendiculaire (cos ≤ 0), pas vers Nani.
- **Volee generique** : 2 orbes ordinaires non-Nani → 1 zone ; un orbe isole non-Nani → pas de
  zone de volee.
- **Immobilite** : rester dedans coute plus cher que sortir, direction ferme sans mouvement.
- **Orbes courbes** : cap modifie → marque `curved`, repli sur la position du joueur, sortie
  laterale (cos ≤ 0,35).
- **Coup recu** : `hitReact` lit les PV, seuil de degats, `__vbHit`, changement de direction
  perpendiculaire, fonctionne sans volee visible et avec Auto Move actif (plan non garde).
- **Latence / urgence** : `hookLatMs` 0 → 120 ms augmente le cout (plein axe 37 797 → 44 150,
  sortie 11 066 → 17 803) ; `__vbUrgent` et `__vbUrgentAng` poses quand l'impact approche.

Note : `test_v51.js` n'est pas applicable à la copie locale `libflint_v52work.js` (elle teste la
sentinelle de menu propre au bundle v51 assemblé, absente du préfixe v50 de la copie de travail),
comme pour la v51.

Nouveaux tests v52 (`test_autododge_v52.js` sections 16 à 20) :

- **Barley** : zone d'arrivée au bon endroit, rayon ≥ 150, fenêtre avant/autour de l'impact,
  flaque persistante plus longue que l'explosion, coût si immobile, sortie latérale avant
  l'explosion, destination hors de la flaque, ne part pas vers la zone.
- **Grom** : 5 zones (centre + 4 bras), bras sur les axes de la carte, fenêtre temporelle, sortie
  diagonale hors des 5 zones, longer un bras est pénalisé.
- **Dynamike** : 2 barils = 2 zones, retard `t0 ≥ 20`, durée d'explosion ≥ 8 ticks, sortie de
  l'union avant explosion, vrai déplacement (> 15 pas).
- **Tick / Sprout** : mur entre le lanceur et le joueur, zones posées de l'autre côté du mur,
  sortie de la zone de Tick.
- **Position figée** : `ownStill` (immobile au 1er appel, immobile si position constante, détecte
  un déplacement), `__VB_DODGE` sans Auto Move et sans entrée renvoie 8 directions fermes sur 8,
  latérales, stables (< 20° d'écart), le déplacement évite le tir ; visée dans l'axe du tir →
  sortie latérale ferme ; plan Auto Move sûr → `move.ang` gardé ; plan dangereux → direction ferme
  latérale qui évite le tir ; flaque de Barley sur joueur immobile → direction ferme et sortie de
  la flaque ; ennemi au nord → la sortie ne se rapproche pas de lui.

## Ce qui reste a verifier en jeu (non testable ici)

- **Nani — champs reels des orbes** : dans la video, les orbes sortent du modele « projectile
  proprietaire Nani » ; verifier dans un journal `vb_debug` que `owner` (texte ou pointeur vers
  `Players`) et `_c3011` / `_c2353` / `maxRange` sont bien exposes, et si les orbes de Nani
  exposent `_c2938` / `_c3028` (non confirmes). Sans `owner` reconnu, la volee n'est pas
  regroupee et la sortie perpendiculaire n'est pas declenchee.
- **Orbes courbes en jeu** : verifier que le cap d'un orbe de Nani change reellement en vol et
  que `orbCurveMark` (seuil 3°) le detecte ; sinon regler `naniAsym` / le seuil.
- **Coup recu** : verifier que l'etat reel expose les PV (`ownHp`, `ownHP`, `ownHealth` ou
  `__vbOwnHp`) et le maximum ; sinon `hitReact` ne se declenche pas. Verifier aussi que les
  degats par orbe reels (1600 dans la video) depassent le seuil `max(100, 3 % PV max)`.
- **Crochet** : verifier que le hook lit `state.__vbUrgent` / `state.__vbUrgentAng` et applique
  la direction sans delai supplementaire ; que la latence reelle correspond a `hookLatMs` 30 ms
  (regler via `__VB_DODGE_TUNE.hookLatMs` apres un test en match).
- **Zone de convergence** : verifier en jeu que la sortie perpendiculaire ne longe pas un mur ou
  ne reste pas dans la zone quand Nani tire depuis un coin ; ajuster `convergeRMin`/`convergeRMax`
  et `naniStickMs` si besoin.
- **Equilibre** : verifier que le cout de sortie de zone (desormais actif des le debut de la
  volee) ne fait pas fuir le joueur trop tot sur des tirs non convergents ; regler `convergeStart`
  ou `naniApproachW` par `__VB_DODGE_TUNE`.

## Autres verifications en jeu (lanceurs / position figee)

- **Champs réels des projectiles de lanceurs** dans Velocity Brawl : identifiant `owner` (entier,
  pointeur, id de joueur ?), `_c3029` (rayon de zone), `_c3016` (durée restante), `_c3007` (délai
  de pose) et `maxRange` (distance d'arrivée réelle). Si le jeu n'expose pas `_c3029` pour
  Barley/Grom/Dynamike, le rayon par défaut de `THROWERS` est utilisé : à régler sur les vrais
  rayons (150/140 px ici, valeurs à confirmer).
- **Grom** : orientation réelle de la croix (axes de la carte supposés) et longueur des bras
  (`gromArmMul`/`gromArmR`).
- **Dynamike** : nombre réel de barils par attaque, fuse réel (`_c3007`) et si un même projectile
  porte plusieurs explosions ; régler `blast` (10 ticks).
- **Barley / Tick / Sprout** : durée réelle des flaques (`persist` par défaut 60 ticks pour
  Barley, 16 ticks d'explosion pour Tick), rayon réel, et si Tick déclenche plusieurs explosions.
- **Projectile en cloche** : vérifier que le jeu calcule bien l'arrivée à `départ + direction ×
  maxRange` (sinon fournir le point d'arrivée réel dans `state.GroundZones` ou un champ projectile).
- **Position figée** : le hook applique bien la direction rendue quand le joueur ne touche pas
  l'écran (déplacement forcé de `ownPos`) ; vérifier que le retour d'une direction ferme ne gêne
  pas la visée ou le tir quand un projectile passe loin.
- **Équilibre** : `throwBlastMul` 0,04 et `throwPersistMul` 0,03 par tick (Barley) peuvent être
  réglés via `globalThis.__VB_DODGE_TUNE` après un test en match contre Barley, Grom et Dynamike.
- Un journal `vb_debug` d'un match contre ces lanceurs aiderait à confirmer les champs ci-dessus.

## Ce dont j'ai besoin

- Un assemblage v52 (le chat d'assemblage intégrera `engine_v52.js` dans le bundle) puis un test
  sur téléphone par Valt contre Barley, Grom et Dynamike, et en restant immobile (sans joystick)
  sous des tirs.
- Le retour de Valt sur : la sortie des flaques de Barley et des barils de Dynamike, l'esquive de
  la croix de Grom, et le fait que le personnage bouge tout seul quand il ne touche pas l'écran.
- Si possible, un journal `vb_debug` d'un match contre un lanceur pour confirmer `owner`,
  `_c3029`, `_c3016`, `_c3007` et le rayon/la durée réels, et ajuster `THROWERS` et
  `throwBlastMul`/`throwPersistMul`.
