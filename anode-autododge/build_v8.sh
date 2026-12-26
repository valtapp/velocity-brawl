#!/usr/bin/env bash
# Construit, signe et verifie l'APK Velocity Brawl v8 (auto-dodge v8 : homing, zone, profils).
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
exec > build/chain_v8.log 2>&1
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v8-signed.apk"
IN="C:/Users/Valentin/Downloads/velocity-brawl-signed.apk"
echo "start $(date)"
python patch_autododge_v8.py build/libflint_v7.js build/libflint_v8.js
node --check build/libflint_v8.js
echo "node check=$?"
rm -f build/v8-unsigned.apk build/v8-aligned.apk "$OUT" "$OUT.idsig"
SLIM=1 python repack_apk.py "$IN" build/libflint_v8.js "-" build/v8-unsigned.apk
echo "repack=$? size=$(stat -c %s build/v8-unsigned.apk)"
"$T/bt/zipalign.exe" -P 16 -f 4 build/v8-unsigned.apk build/v8-aligned.apk > build/align_v8.log 2>&1
echo "align=$?"
rm -f build/v8-unsigned.apk
export JAVA_HOME="$T/jre"
export PATH="$T/jre/bin:$PATH"
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v8-aligned.apk
echo "sign=$?"
rm -f build/v8-aligned.apk
"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v8.log 2>&1
echo "verify=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v8.log 2>&1
echo "zipalign=$?"
echo "final size=$(stat -c %s "$OUT")"
echo "CHAIN V8 DONE $(date)"
