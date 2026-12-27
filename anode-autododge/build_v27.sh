#!/usr/bin/env bash
# Velocity Brawl v27 : v26 + Auto Move BRF corrige (patrouille, HUNT, ennemis lus sur l'etat global du mod).
# Base v26, menu et config non modifies.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
exec > build/build_v27.log 2>&1
IN="C:/Users/Valentin/Downloads/velocity-brawl-signed.apk"
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v27-signed.apk"
echo "start $(date)"
python make_v27.py
node --check js/engine_v27.js
python patch_autododge_v27.py build/libflint_v26.js build/libflint_v27.js js/engine_v27.js
node --check build/libflint_v27.js
echo "node check=$?"
node test_v27.js build/libflint_v27.js
echo "test v27=$?"
node test_v25.js build/libflint_v27.js
echo "test v25=$?"
node test_v26.js build/libflint_v27.js
echo "test v26=$?"
export JAVA_HOME="$T/jre"
export PATH="$T/jre/bin:$PATH"
rm -f build/v27-unsigned.apk build/v27-aligned.apk "$OUT" "$OUT.idsig"
SLIM=1 python repack_apk.py "$IN" build/libflint_v27.js build/libanode_autododge.so build/v27-unsigned.apk
echo "repack=$? size=$(stat -c %s build/v27-unsigned.apk)"
"$T/bt/zipalign.exe" -P 16 -f 4 build/v27-unsigned.apk build/v27-aligned.apk > build/align_v27.log 2>&1
echo "align=$?"
rm -f build/v27-unsigned.apk
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v27-aligned.apk
echo "sign=$?"
rm -f build/v27-aligned.apk
"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v27.log 2>&1
echo "verify=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v27.log 2>&1
echo "zipalign=$?"
echo "final size=$(stat -c %s "$OUT")"
echo "BUILD V26 DONE $(date)"
