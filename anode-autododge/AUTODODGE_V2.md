# Auto-dodge ameliore (v2)

Patch : `patch_autododge_v2.py` sur `build/libflint_rebranded.js` (script qui marche).
Il ne touche pas au menu ni a la config. Il modifie deux fonctions du calcul d'esquive.

## 1. Choix de la direction (`_c3046`)

Avant :
- avec un projectile "PreciseDodge", seules les directions de base + 2 angles par projectile etaient testes ;
- sinon, directions de base + 36 angles (pas de 10 deg).

Apres :
- les 36 directions (pas de 10 deg) sont toujours testees ;
- les angles d'evitement perpendiculaires des projectiles "PreciseDodge" sont toujours ajoutes ;
- si 6 menaces ou moins, leurs voisins +/-10 deg sont aussi testes (marge de securite) ;
- les doublons sont retires (cle a 1 deg).

## 2. Murs et bords (`__isAngleWallBlocked`)

Avant : 2 points verifies (170 et 290 unites).

Apres : un point tous les 60 unites de 100 a 520, plus les bords de la carte (30 unites de marge).
Une direction qui fonce dans un mur ou sort de la carte coute 200 degats equivalents
(`WALL_COST`) dans le score : elle n'est choisie que si elle evite vraiment plus de degats.

## 3. Test

- `node --check` OK.
- Chargement dans le vrai runtime QuickJS de Frida (PC, processus vide) : memes messages que le script d'origine.
- Pas encore teste sur telephone. A tester : Auto Dodge en partie, comparer les esquives.

## 4. Build

`build_chain_v2.sh` -> `C:/Users/Valentin/Downloads/velocity-brawl-dodge2-signed.apk`
