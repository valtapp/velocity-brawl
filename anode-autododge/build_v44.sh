#!/usr/bin/env bash
# Velocity Brawl v44 : base v42 + les PNG de Valt a la place des IMAGES DE BASE (allmodsbutton, ..., searchicon,
# backbutton) PAR LE CHEMIN DES IMAGES QUI S'AFFICHENT DEJA (settings) :
#   - l'extracteur de la base (__taleBoot) re-ecrit tous les assets au premier lancement (skip retire,
#     sentinelle .tale_extract_done_v44) -> save/taleFiles recoit les 14 PNG depuis assets/taleFiles/ ;
#   - l'extraction est declenchee au chargement (__taleRead) ;
#   - le menu lit TaleAssets._c1391(cle) comme les onglets d'origine (pas de controle Java bloquant) ;
#   - repli cartes v40 si un fichier manque ou si un bouton image echoue ; diagnostic + Toast "VB43 images x/14".
# Build rapide : base v30 deja alignee et signee, seul libflint.js.so est remplace (+ images PNG qui remplacent
# les entrees existantes de assets/taleFiles/), puis re-signature.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
exec > build/build_v44.log 2>&1
IN="C:/Users/Valentin/Downloads/velocity-brawl-v30-signed.apk"
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v44-signed.apk"
echo "start $(date)"
python make_engine_v44.py
node --check js/engine_v44.js
python make_patch_v44.py
python patch_autododge_v44.py build/libflint_v30.js build/libflint_v44.js js/engine_v44.js
node --check build/libflint_v44.js
echo "node check=$?"
node test_v44.js build/libflint_v44.js
echo "test v44=$?"
node test_v42.js build/libflint_v42.js
echo "test v42=$?"
node test_v41.js build/libflint_v41.js
echo "test v41=$?"
node test_v40.js build/libflint_v40.js
echo "test v40=$?"
node test_v39.js build/libflint_v44.js
echo "test v39=$?"
node test_aimbot_v38.js build/libflint_v44.js
echo "test aimbot=$?"
node test_v28.js build/libflint_v44.js
echo "test v28=$?"
node test_autododge_v37.js build/libflint_v44.js
echo "test autododge=$?"
node test_automove.js build/libflint_v44.js
echo "test automove=$?"
node bench_v34.js build/libflint_v44.js
echo "bench=$?"
export JAVA_HOME="$T/jre"
export PATH="$T/jre/bin:$PATH"
rm -f build/v44-unsigned.apk build/v44-aligned.apk "$OUT" "$OUT.idsig"
T0=$(date +%s%3N)
EXTRA_ASSETS="$ROOT/v42_assets" EXTRA_PREFIX="assets/taleFiles" python fast_build.py "$IN" build/libflint_v44.js build/v44-unsigned.apk
T1=$(date +%s%3N)
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v44-unsigned.apk
echo "sign=$?"
T2=$(date +%s%3N)
rm -f build/v44-unsigned.apk
echo "temps: assemblage=$((T1 - T0)) ms ; signature=$((T2 - T1)) ms ; total=$((T2 - T0)) ms"
"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v44.log 2>&1
echo "verify=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v44.log 2>&1
echo "zipalign=$?"
echo "final size=$(stat -c %s "$OUT")"
sha256sum "$OUT"
echo "BUILD V43 DONE $(date)"
