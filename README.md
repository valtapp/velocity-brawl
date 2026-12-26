# Velocity Brawl (Brawl Stars 70.648)

Mod Brawl Stars renomme en **Velocity Brawl** (filigrane `t.me/velocitybrawl`).

## Etat actuel

- `velocity-brawl-signed.apk` : APK qui marche, avec le renommage Velocity Brawl, sans Anode.
- Le choix Anode dans l'ecran Auto Dodge est en preparation. L'APK `anode2` n'affichait pas le menu du mod. Retour a l'APK qui marche.


## Mise a jour auto-dodge v2 (26/12/2026)

- `anode-autododge/patch_autododge_v2.py` ameliore le choix de direction (36 directions toujours testees, angles autour des projectiles, murs et bords verifies sur tout le trajet). Voir `anode-autododge/AUTODODGE_V2.md`.
- APK construit : `velocity-brawl-dodge2-signed.apk` (meme signature, s'installe par-dessus).

## Contenu du depot

- `anode-autododge/rebrand_safe.py` : renomme le script du mod (Tale Crackea -> Velocity Brawl).
- `anode-autododge/repack_apk.py` : remplace `lib/arm64-v8a/libflint.js.so` dans l'APK, ajoute une lib, retire l'ancienne signature.
- `anode-autododge/build_chain.sh` : patch, verification, alignement, signature, verifications.
- `anode-autododge/patch_anode_safe.py` : ajout du choix Anode (config `dodgeEngine`, boutons, pont JS vers `libanode_autododge.so`). Non valide sur telephone.
- `anode-autododge/INTEGRATION.md` : notes sur le noyau Anode.
- `anode-autododge/src`, `include`, `original`, `tests`, `js` : moteur Anode.

## Constat sur le menu absent

Le script tourne sous QuickJS (Frida Gadget : `liba.config.so` -> `runtime: qjs`).
Le script patche pour Anode passe l'analyse de syntaxe (Node et QuickJS-ng).
La cause exacte du menu absent n'est pas encore trouvee.
Piste : comportement du runtime Frida/QuickJS de l'APK ou validation de la config.

## Outils necessaires

Python 3, Node, git, unzip, curl, un JRE et les build-tools Android (voir `build_chain.sh`).
