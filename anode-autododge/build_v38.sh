#!/usr/bin/env bash
# Velocity Brawl v38 : onglets categories colores en cartes (_c1564) rattaches au panneau (titre colore + icone),
# car les images PNG des onglets (_c1390 via _c1561) ne s affichaient pas. Moteur d'esquive v37, cerveau Auto Move
# v29, cartes, perf : inchanges par rapport a la v37.
# Build rapide : base v30 deja alignee et signee, seul libflint.js.so est remplace (+ images vb35), puis re-signature.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
exec > build/build_v38.log 2>&1
IN="C:/Users/Valentin/Downloads/velocity-brawl-v30-signed.apk"
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v38-signed.apk"
echo "start $(date)"
python gen_v35_assets.py
node --check js/engine_v37.js
python patch_autododge_v38.py build/libflint_v30.js build/libflint_v38.js js/engine_v37.js
node --check build/libflint_v38.js
echo "node check=$?"
node test_v38.js build/libflint_v38.js
echo "test v38=$?"
node test_v28.js build/libflint_v38.js
echo "test v28=$?"
node test_v27.js build/libflint_v38.js
echo "test v27=$?"
node test_v26.js build/libflint_v38.js
echo "test v26=$?"
node test_v25.js build/libflint_v38.js
echo "test v25=$?"
node test_autododge_v37.js build/libflint_v38.js
echo "test autododge=$?"
node test_automove.js build/libflint_v38.js
echo "test automove=$?"
node bench_v34.js build/libflint_v38.js
echo "bench=$?"
export JAVA_HOME="$T/jre"
export PATH="$T/jre/bin:$PATH"
rm -f build/v38-unsigned.apk build/v38-aligned.apk "$OUT" "$OUT.idsig"
T0=$(date +%s%3N)
EXTRA_ASSETS="$ROOT/v35_assets" EXTRA_PREFIX="assets/taleFiles/vb35" python fast_build.py "$IN" build/libflint_v38.js build/v38-unsigned.apk
T1=$(date +%s%3N)
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v38-unsigned.apk
echo "sign=$?"
T2=$(date +%s%3N)
rm -f build/v38-unsigned.apk
echo "temps: assemblage=$((T1 - T0)) ms ; signature=$((T2 - T1)) ms ; total=$((T2 - T0)) ms"
"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v38.log 2>&1
echo "verify=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v38.log 2>&1
echo "zipalign=$?"
echo "final size=$(stat -c %s "$OUT")"
sha256sum "$OUT"
echo "BUILD V38 DONE $(date)"
