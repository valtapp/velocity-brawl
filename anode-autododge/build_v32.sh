#!/usr/bin/env bash
# Velocity Brawl v32 : visuel v30 (grille inchangee) + pages Auto Dodge (3 moteurs) / Auto Move BRF / Auto Farm BRF.
# Build rapide : base v30 deja alignee et signee, seul libflint.js.so est remplace, puis re-signature.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
exec > build/build_v32.log 2>&1
IN="C:/Users/Valentin/Downloads/velocity-brawl-v30-signed.apk"
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v32-signed.apk"
echo "start $(date)"
python make_v32.py
node --check js/engine_v32.js
python patch_autododge_v32.py build/libflint_v30.js build/libflint_v32.js js/engine_v32.js
node --check build/libflint_v32.js
echo "node check=$?"
node test_v32.js build/libflint_v32.js
echo "test v32=$?"
node test_v28.js build/libflint_v32.js
echo "test v28=$?"
node test_v27.js build/libflint_v32.js
echo "test v27=$?"
node test_v26.js build/libflint_v32.js
echo "test v26=$?"
node test_v25.js build/libflint_v32.js
echo "test v25=$?"
export JAVA_HOME="$T/jre"
export PATH="$T/jre/bin:$PATH"
rm -f build/v32-unsigned.apk build/v32-aligned.apk "$OUT" "$OUT.idsig"
T0=$(date +%s%3N)
python fast_build.py "$IN" build/libflint_v32.js build/v32-unsigned.apk
T1=$(date +%s%3N)
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v32-unsigned.apk
echo "sign=$?"
T2=$(date +%s%3N)
rm -f build/v32-unsigned.apk
echo "temps: assemblage=$((T1 - T0)) ms ; signature=$((T2 - T1)) ms ; total=$((T2 - T0)) ms"
"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v32.log 2>&1
echo "verify=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v32.log 2>&1
echo "zipalign=$?"
echo "final size=$(stat -c %s "$OUT")"
sha256sum "$OUT"
echo "BUILD V32 DONE $(date)"
