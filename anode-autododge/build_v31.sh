#!/usr/bin/env bash
# Velocity Brawl v31 : v28 (moteur inchange) + interface refaite (icones, categories, Auto Move et Auto Farm separes).
# Base v30, config et moteur non modifies.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
exec > build/build_v31.log 2>&1
IN="C:/Users/Valentin/Downloads/velocity-brawl-v30-signed.apk"
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v31-signed.apk"
echo "start $(date)"
python make_v31.py
node --check js/engine_v31.js
python patch_autododge_v31.py build/libflint_v30.js build/libflint_v31.js js/engine_v31.js
node --check build/libflint_v31.js
echo "node check=$?"
node test_v31.js build/libflint_v31.js
echo "test v31=$?"
node test_v29.js build/libflint_v31.js
echo "test v29=$?"
node test_v28.js build/libflint_v31.js
echo "test v28=$?"
node test_v25.js build/libflint_v31.js
echo "test v25=$?"
node test_v26.js build/libflint_v31.js
echo "test v26=$?"
node test_v27.js build/libflint_v31.js
echo "test v27=$?"
export JAVA_HOME="$T/jre"
export PATH="$T/jre/bin:$PATH"
rm -f build/v31-unsigned.apk build/v31-aligned.apk "$OUT" "$OUT.idsig"
EXTRA_ASSETS="$ROOT/v31_assets" SLIM=1 python repack_apk.py "$IN" build/libflint_v31.js build/libanode_autododge.so build/v31-unsigned.apk
echo "repack=$? size=$(stat -c %s build/v31-unsigned.apk)"
"$T/bt/zipalign.exe" -P 16 -f 4 build/v31-unsigned.apk build/v31-aligned.apk > build/align_v31.log 2>&1
echo "align=$?"
rm -f build/v31-unsigned.apk
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v31-aligned.apk
echo "sign=$?"
rm -f build/v31-aligned.apk
"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v31.log 2>&1
echo "verify=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v31.log 2>&1
echo "zipalign=$?"
echo "final size=$(stat -c %s "$OUT")"
echo "BUILD V31 DONE $(date)"
