#!/usr/bin/env bash
# Version Anode (prioritaire) : dodge maison par defaut, bouton Dodge: Anode / Dodge: Velocity,
# reglages de l'auto-dodge retires du menu, .so Anode corrige inclus.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
exec > build/build_v10_anode.log 2>&1
IN="C:/Users/Valentin/Downloads/velocity-brawl-signed.apk"
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v10-signed.apk"
echo "start $(date)"
python patch_autododge_v10.py build/libflint_v8.js build/libflint_v10_anode.js minimal
node --check build/libflint_v10_anode.js
echo "node check=$?"
export JAVA_HOME="$T/jre"
export PATH="$T/jre/bin:$PATH"
rm -f build/v10-unsigned.apk build/v10-aligned.apk "$OUT" "$OUT.idsig"
SLIM=1 python repack_apk.py "$IN" build/libflint_v10_anode.js build/libanode_autododge.so build/v10-unsigned.apk
echo "repack=$? size=$(stat -c %s build/v10-unsigned.apk)"
"$T/bt/zipalign.exe" -P 16 -f 4 build/v10-unsigned.apk build/v10-aligned.apk > build/align_v10_anode.log 2>&1
echo "align=$?"
rm -f build/v10-unsigned.apk
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v10-aligned.apk
echo "sign=$?"
rm -f build/v10-aligned.apk
"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v10_anode.log 2>&1
echo "verify=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v10_anode.log 2>&1
echo "zipalign=$?"
echo "final size=$(stat -c %s "$OUT")"
echo "BUILD V10 DONE $(date)"
