#!/usr/bin/env bash
# Velocity Brawl v19 : trois moteurs (Anode / Velocity / Anode + Velocity).
# Base JS v8, config non modifiee, menu Auto Dodge = case + 3 boutons.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
exec > build/build_v19.log 2>&1
IN="C:/Users/Valentin/Downloads/velocity-brawl-signed.apk"
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v19-signed.apk"
echo "start $(date)"
python patch_autododge_v19.py build/libflint_v18.js build/libflint_v19.js js/engine_v19.js
node --check build/libflint_v19.js
echo "node check=$?"
export JAVA_HOME="$T/jre"
export PATH="$T/jre/bin:$PATH"
rm -f build/v19-unsigned.apk build/v19-aligned.apk "$OUT" "$OUT.idsig"
SLIM=1 python repack_apk.py "$IN" build/libflint_v19.js build/libanode_autododge.so build/v19-unsigned.apk
echo "repack=$? size=$(stat -c %s build/v19-unsigned.apk)"
"$T/bt/zipalign.exe" -P 16 -f 4 build/v19-unsigned.apk build/v19-aligned.apk > build/align_v19.log 2>&1
echo "align=$?"
rm -f build/v19-unsigned.apk
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v19-aligned.apk
echo "sign=$?"
rm -f build/v19-aligned.apk
"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v19.log 2>&1
echo "verify=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v19.log 2>&1
echo "zipalign=$?"
echo "final size=$(stat -c %s "$OUT")"
echo "BUILD V19 DONE $(date)"
