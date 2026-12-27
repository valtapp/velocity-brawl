#!/usr/bin/env bash
# Velocity Brawl v29 : v28 (moteur inchange) + interface du menu refaite (grille, page Auto Dodge, cartes BRF, etat relu en direct).
# Base v28, config et moteur non modifies.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
exec > build/build_v29.log 2>&1
IN="C:/Users/Valentin/Downloads/velocity-brawl-signed.apk"
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v29-signed.apk"
echo "start $(date)"
python make_v29.py
node --check js/engine_v29.js
python patch_autododge_v29.py build/libflint_v28.js build/libflint_v29.js js/engine_v29.js
node --check build/libflint_v29.js
echo "node check=$?"
node test_v29.js build/libflint_v29.js
echo "test v29=$?"
node test_v25.js build/libflint_v29.js
echo "test v25=$?"
node test_v26.js build/libflint_v29.js
echo "test v26=$?"
node test_v27.js build/libflint_v29.js
echo "test v27=$?"
export JAVA_HOME="$T/jre"
export PATH="$T/jre/bin:$PATH"
rm -f build/v29-unsigned.apk build/v29-aligned.apk "$OUT" "$OUT.idsig"
SLIM=1 python repack_apk.py "$IN" build/libflint_v29.js build/libanode_autododge.so build/v29-unsigned.apk
echo "repack=$? size=$(stat -c %s build/v29-unsigned.apk)"
"$T/bt/zipalign.exe" -P 16 -f 4 build/v29-unsigned.apk build/v29-aligned.apk > build/align_v29.log 2>&1
echo "align=$?"
rm -f build/v29-unsigned.apk
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v29-aligned.apk
echo "sign=$?"
rm -f build/v29-aligned.apk
"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v29.log 2>&1
echo "verify=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v29.log 2>&1
echo "zipalign=$?"
echo "final size=$(stat -c %s "$OUT")"
echo "BUILD V29 DONE $(date)"
