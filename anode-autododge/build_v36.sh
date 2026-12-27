#!/usr/bin/env bash
# Velocity Brawl v36 : ouverture du menu corrigee (images onglets en chemin direct + repli anciens onglets v30) ; carte Auto Dodge et onglets colores conserves.
# Build rapide : base v30 deja alignee et signee, seul libflint.js.so est remplace (+ images vb35), puis re-signature.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
exec > build/build_v36.log 2>&1
IN="C:/Users/Valentin/Downloads/velocity-brawl-v30-signed.apk"
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v36-signed.apk"
echo "start $(date)"
python gen_v35_assets.py
node --check js/engine_v36.js
python patch_autododge_v36.py build/libflint_v30.js build/libflint_v36.js js/engine_v36.js
node --check build/libflint_v36.js
echo "node check=$?"
node test_v36.js build/libflint_v36.js
echo "test v36=$?"
node test_v34.js build/libflint_v34.js
echo "test v34=$?"
node test_v33.js build/libflint_v34.js
echo "test v33=$?"
node test_v32.js build/libflint_v32.js
echo "test v32=$?"
node test_v28.js build/libflint_v36.js
echo "test v28=$?"
node test_v27.js build/libflint_v36.js
echo "test v27=$?"
node test_v26.js build/libflint_v36.js
echo "test v26=$?"
node test_v25.js build/libflint_v36.js
echo "test v25=$?"
export JAVA_HOME="$T/jre"
export PATH="$T/jre/bin:$PATH"
rm -f build/v36-unsigned.apk build/v36-aligned.apk "$OUT" "$OUT.idsig"
T0=$(date +%s%3N)
EXTRA_ASSETS="$ROOT/v35_assets" EXTRA_PREFIX="assets/taleFiles/vb35" python fast_build.py "$IN" build/libflint_v36.js build/v36-unsigned.apk
T1=$(date +%s%3N)
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v36-unsigned.apk
echo "sign=$?"
T2=$(date +%s%3N)
rm -f build/v36-unsigned.apk
echo "temps: assemblage=$((T1 - T0)) ms ; signature=$((T2 - T1)) ms ; total=$((T2 - T0)) ms"
"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v36.log 2>&1
echo "verify=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v36.log 2>&1
echo "zipalign=$?"
echo "final size=$(stat -c %s "$OUT")"
sha256sum "$OUT"
echo "BUILD V36 DONE $(date)"
