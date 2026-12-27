#!/usr/bin/env bash
# Velocity Brawl v41 : base v40 (recherche visible, pave, en-tete, moteur aimbot v26, Auto Dodge, Auto Move, perf) +
# les VRAIES images PNG de Valt dans le menu : 6 onglets, loupe Recherche, fleche Retour (assets/taleFiles/<hash>.png
# + table TaleAssets de la base, comme les images d origine) ; repli cartes v40.
# Build rapide : base v30 deja alignee et signee, seul libflint.js.so est remplace (+ images PNG v41), puis re-signature.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
exec > build/build_v41.log 2>&1
IN="C:/Users/Valentin/Downloads/velocity-brawl-v30-signed.apk"
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v41-signed.apk"
echo "start $(date)"
python gen_v41_assets.py
python make_engine_v41.py
node --check js/engine_v41.js
python patch_autododge_v41.py build/libflint_v30.js build/libflint_v41.js js/engine_v41.js
node --check build/libflint_v41.js
echo "node check=$?"
node test_v41.js build/libflint_v41.js
echo "test v41=$?"
node test_v39.js build/libflint_v41.js
echo "test v39=$?"
node test_aimbot_v38.js build/libflint_v41.js
echo "test aimbot=$?"
node test_v25.js build/libflint_v41.js
echo "test v25=$?"
node test_v28.js build/libflint_v41.js
echo "test v28=$?"
node test_v27.js build/libflint_v41.js
echo "test v27=$?"
node test_v26.js build/libflint_v41.js
echo "test v26=$?"
node test_autododge_v37.js build/libflint_v41.js
echo "test autododge=$?"
node test_automove.js build/libflint_v41.js
echo "test automove=$?"
node bench_v34.js build/libflint_v41.js
echo "bench=$?"
export JAVA_HOME="$T/jre"
export PATH="$T/jre/bin:$PATH"
rm -f build/v41-unsigned.apk build/v41-aligned.apk "$OUT" "$OUT.idsig"
T0=$(date +%s%3N)
EXTRA_ASSETS="$ROOT/v41_assets" EXTRA_PREFIX="assets/taleFiles" python fast_build.py "$IN" build/libflint_v41.js build/v41-unsigned.apk
T1=$(date +%s%3N)
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v41-unsigned.apk
echo "sign=$?"
T2=$(date +%s%3N)
rm -f build/v41-unsigned.apk
echo "temps: assemblage=$((T1 - T0)) ms ; signature=$((T2 - T1)) ms ; total=$((T2 - T0)) ms"
"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v41.log 2>&1
echo "verify=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v41.log 2>&1
echo "zipalign=$?"
echo "final size=$(stat -c %s "$OUT")"
sha256sum "$OUT"
echo "BUILD V41 DONE $(date)"
