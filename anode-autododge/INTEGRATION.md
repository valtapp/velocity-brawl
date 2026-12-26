# Integration de l'autododge Anode : preparation

Etat au 25/12/2026. **Rien n'a ete ajoute a l'APK.** Ce dossier prepare le travail.

## 1. Ce que contient le fichier fourni

`original/anode_autododge_kernel.c` (copie exacte, non modifiee) est un noyau de
calcul autonome (« ANODE SHIT RECOVERED BY @memoryutils — ZERO UNRECOVERED
DEPENDENCIES »). Il ne depend que de la libm (`hypot`, `floor`, `ceil`, `isnan`).

Fonctions du noyau :

| Fonction | Role |
|---|---|
| `kfn_044` | Construit les tables de menaces (segments par tick) et de zones a partir des entrees (112 octets par menace, 72 octets par zone). |
| `kfn_036` | Simule une route candidate sur N ticks et note : premier tick de touche, marge minimale, ticks de degats, nombre de menaces touchees. |
| `kfn_038` | Lance l'evaluation de toutes les routes candidates et garde la meilleure. |
| `kfn_042` | Planificateur : ajoute des routes d'esquive (rayons perpendiculaires + eventail de 8 directions a differents instants) puis choisit la meilleure. C'est le point d'entree principal. |
| `kfn_055` | Trie les scores. |
| `kfn_056`, `kfn_057`, `kfn_058` | Lancer de rayon, creation d'une route, arrondi du pas. |
| `kfn_052`, `kfn_053`, `kfn_054` | Collision tuiles / sous-tuiles (grille 300 / 100). |
| `kfn_043` | Avance un projectile entre deux ticks (non utilise par `kfn_042`). |

Le noyau lit un bloc `ctx` a offsets fixes (`+0x18` position, `+0x28` vitesse,
`+0x48` bornes, `+0x98` carte, `+0xA0` contexte d'evaluation, `+0xB8` scratch,
`+0xC0` vivier de routes, `+0x100` drapeau de debordement). Les routes font
288 octets (en-tete de 5 doubles + jusqu'a 6 segments de 5 doubles).

## 2. Verification deja faite

Les constantes tres particulieres du noyau existent bien dans `libg.so` de cet
APK (version 70.648) :

| Constante | Valeur | Occurrences dans libg.so |
|---|---|---|
| `AREA_HEADERS_OFFSET` | 829440.0 | 1 |
| `THREAT_SEGMENTS_STRIDE` | 12864.0 | 1 |
| `AREA_TABLE_STRIDE` | 1040.0 | 1 |
| `ROUTE_STRIDE_BYTES` | 288.0 | 1 |
| `THREAT_SEGMENTS_OFFSET` | 6144.0 | 2 |
| `TILE_SIZE` / `SUBTILE_SIZE` | 300.0 / 100.0 | 1 / 1 |
| `FAN_MAX_OFFSET_TICKS` | 36.0 | 1 |

Conclusion : le noyau correspond bien a cette version du jeu. Les fonctions
d'origine (celles que Anode remplace) sont donc dans `libg.so` 70.648.

## 3. Ce qui a ete prepare (hors APK)

```
anode-autododge/
  original/anode_autododge_kernel.c   noyau fourni, inchange
  include/anode_kernel_api.h          types + prototypes pour appeler le noyau
  include/anode_engine.h              API simple pour le mod (JS)
  src/anode_engine.c                  moteur : alloue ctx/tampons, appelle kfn_044 puis kfn_042
  tests/test_engine.c                 test sur monde synthetique
  js/anode_bridge.draft.js            brouillon du pont JavaScript (non charge)
  build.sh                            compilation (NDK ou zig) + test PC
```

L'API du moteur (toutes les fonctions sont exportees, appelables via `NativeFunction`) :

- `anode_engine_create()` / `anode_engine_destroy(e)`
- `anode_engine_set_map(e, tiles_x, tiles_y, origin_x, origin_y, stride_x, stride_y, tile_flags, subtile_masks, check_tiles, check_subtiles)`
- `anode_engine_set_own(e, x, y, speed, radius)`
- `anode_engine_set_bounds(e, enabled, min_x, min_y, max_x, max_y)`
- `anode_engine_set_threats(e, inputs, count, areas, area_count, horizon_ticks)`
- `anode_engine_plan(e, routes_blob, candidate_count, has_manual)`
- `anode_engine_has_result(e)`, `_result_x`, `_result_y`, `_result_hit_tick`, `_result_mode`, `_result_route`

Points que le moteur regle :

- Tampons internes (scratch, vivier de 384 routes, tables de zones, contexte
  d'evaluation) : le noyau ne les alloue pas lui-meme.
- Les routes candidates sont placees aux emplacements 128+, car le noyau ecrit
  ses nouvelles routes aux emplacements 0 a 95.
- `kfn_044` n'ecrit pas le sinus d'angle de virage (`hdr[7]`) : le moteur le
  deduit du cosinus (`hdr[6]`) quand un virage est demande.
- Arrondi de `kfn_042` : `no_hit_val = 1e9`, horizon max 40 ticks.

## 4. Plan d'integration dans l'APK (a faire apres ta validation)

1. Compiler `libanode_autododge.so` pour `arm64-v8a` (Android, API 24+).
2. Ajouter `lib/arm64-v8a/libanode_autododge.so` dans l'APK (`extractNativeLibs=true`,
   le fichier est extrait dans `nativeLibraryDir`). Le mod sait deja faire `dlopen` + `dlsym`.
3. Dans le script du mod (`libflint.js.so`) :
   - ajouter une cle de config, par ex. `dodgeEngine` : `"velocity"` (defaut) ou `"anode"` ;
   - dans l'ecran de config d'Auto Dodge (et Assist Dodge), ajouter le choix
     « Moteur d'esquive » : Velocity Brawl / Anode ;
   - dans `vr_446` (module autododge actuel) : si `dodgeEngine === "anode"`, remplacer
     le calcul de direction par un appel au moteur Anode ; sinon garder le code actuel.
4. Mapper les donnees deja lues par le mod vers les entrees du moteur :
   - position / vitesse / rayon du joueur ;
   - carte : `tile_flags` (octets) et `subtile_masks` (masque 3x3 bits par tuile) ;
   - projectiles : 14 doubles par menace (x, y, vx, vy, rayon, vitesse rayon, rayon
     limite, degats, ttl, extra_len, ticks de virage, portee restante, reserve, cos virage) ;
   - zones (optionnel) : 9 doubles par zone.
5. Test sur telephone : activer Auto Dodge → moteur Anode, verifier que le joueur
   esquive, puis revenir a Velocity Brawl et verifier que rien n'a change.

## 5. Ce qui reste a determiner avant l'etape 4

- **Source de la carte** : le mod lit deja les murs (l'autododge actuel teste les
  angles bloques). Il faut confirmer le format exact des sous-tuiles du jeu
  (bit = ouvert ou bloque ? ordre des 9 bits ? origine de la grille ?).
- **Source des projectiles** : le mod lit deja `projectiles_logic.csv` et les
  projectiles en jeu. Il faut confirmer la conversion des unites (position, vitesse
  par tick, duree d'un tick).
- **Routes candidates** : `kfn_042` attend des routes de base (joystick, routes du
  bot). Il faut decider d'ou elles viennent : joystick du joueur, ou une seule
  route « tout droit » comme dans le test.
- **Application du resultat** : le noyau donne un point cible et une route
  (288 octets). Il faut reutiliser la partie du mod qui applique le deplacement
  (celle qui pilote deja l'autododge actuel).
- **Hooks natifs** : si l'on veut brancher le noyau a la place des fonctions du
  jeu (comme Anode le fait), il faut retrouver les offsets des fonctions de
  `libg.so` 70.648 qui appellent ces calculs. C'est une etape de reverse en plus.

## 6. Test deja fait (PC)

Le moteur et le noyau compilent ensemble (zig cc, cible PC) et le test passe :

```
resultat: x=1250.00 y=4450.00 hit_tick=1000000000.0 mode=1 route=1
sans menace: has_result=1 x=1250.00 y=4450.00 hit=1000000000.0
OK
```

Le test PC passe. La compilation Android (`libanode_autododge.so`, arm64) n'a pas
ete faite ici : elle demande le NDK Android (zig seul n'a pas les en-tetes
Android). C'est prevu a l'etape 1 du plan ; le script `build.sh android` est pret.

Scenario : un projectile coupait la route « tout droit » vers le tick 13 ; le
planificateur choisit une route perpendiculaire sure (aucune touche, `hit_tick` =
1e9 = pas de touche). Test PC uniquement : pas de test Android ni telephone.

## 7. Ce que je n'ai pas fait

- Aucune modification de l'APK (`talecrackea-velocity-brawl-signed.apk` inchange).
- Aucun test sur telephone.
- Le brouillon JS n'est pas executable tel quel : il manque le helper
  `__loadNativeLibrary` et le mapping des donnees du mod.
