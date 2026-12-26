# Velocity Brawl (Brawl Stars 70.648)

Mod Brawl Stars renomme en **Velocity Brawl** (filigrane `t.me/velocitybrawl`).

## Etat actuel

- `velocity-brawl-signed.apk` : APK qui marche, avec le renommage Velocity Brawl, sans Anode.
- Le choix Anode dans l'ecran Auto Dodge est en preparation. L'APK `anode2` n'affichait pas le menu du mod. Retour a l'APK qui marche.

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
