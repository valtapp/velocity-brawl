#!/usr/bin/env bash
# Velocity Brawl v28 : v27 + Auto Move BRF avec comportement de jeu (cible verrouillee, portee par brawler, strafe, recul, direction lissee).
# Base v27, menu et config non modifies.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
exec > build/build_v28.log 2>&1
IN="C:/Users/Valentin/Downloads/velocity-brawl-signed.apk"
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v28-signed.apk"
echo "start $(date)"
python make_v28.py
node --check js/engine_v28.js
python patch_autododge_v28.py build/libflint_v27.js build/libflint_v28.js js/engine_v28.js
node --check build/libflint_v28.js
echo "node check=$?"
node test_v28.js build/libflint_v28.js
echo "test v28=$?"
node test_v25.js build/libflint_v28.js
echo "test v25=$?"
node test_v26.js build/libflint_v28.js
echo "test v26=$?"
node test_v27.js build/libflint_v28.js
echo "test v27=$?"
export JAVA_HOME="$T/jre"
export PATH="$T/jre/bin:$PATH"
rm -f build/v28-unsigned.apk build/v28-aligned.apk "$OUT" "$OUT.idsig"
SLIM=1 python repack_apk.py "$IN" build/libflint_v28.js build/libanode_autododge.so build/v28-unsigned.apk
echo "repack=$? size=$(stat -c %s build/v28-unsigned.apk)"
"$T/bt/zipalign.exe" -P 16 -f 4 build/v28-unsigned.apk build/v28-aligned.apk > build/align_v28.log 2>&1
echo "align=$?"
rm -f build/v28-unsigned.apk
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v28-aligned.apk
echo "sign=$?"
rm -f build/v28-aligned.apk
"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v28.log 2>&1
echo "verify=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v28.log 2>&1
echo "zipalign=$?"
echo "final size=$(stat -c %s "$OUT")"
echo "BUILD V26 DONE $(date)"
