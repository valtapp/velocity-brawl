#!/usr/bin/env bash
# Construit, signe et verifie les 2 APK Velocity Brawl v9 :
#   - dodge maison (defaut dodgeEngine = velocity)
#   - dodge Anode  (defaut dodgeEngine = anode)
# Les deux contiennent le bouton "Dodge: Anode" / "Dodge: Velocity" et libanode_autododge.so corrige.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
exec > build/build_v9.log 2>&1
IN="C:/Users/Valentin/Downloads/velocity-brawl-signed.apk"
echo "start $(date)"
python patch_autododge_v9.py build/libflint_v8.js build/libflint_v9_velocity.js velocity
python patch_autododge_v9.py build/libflint_v8.js build/libflint_v9_anode.js anode
node --check build/libflint_v9_velocity.js
node --check build/libflint_v9_anode.js
echo "node check=$?"
export JAVA_HOME="$T/jre"
export PATH="$T/jre/bin:$PATH"
for V in velocity anode; do
  OUT="C:/Users/Valentin/Downloads/velocity-brawl-v9-dodge-${V}-signed.apk"
  JS="build/libflint_v9_${V}.js"
  rm -f "build/v9-${V}-unsigned.apk" "build/v9-${V}-aligned.apk" "$OUT" "$OUT.idsig"
  SLIM=1 python repack_apk.py "$IN" "$JS" build/libanode_autododge.so "build/v9-${V}-unsigned.apk"
  echo "repack $V=$? size=$(stat -c %s "build/v9-${V}-unsigned.apk")"
  "$T/bt/zipalign.exe" -P 16 -f 4 "build/v9-${V}-unsigned.apk" "build/v9-${V}-aligned.apk" > "build/align_v9_${V}.log" 2>&1
  echo "align $V=$?"
  rm -f "build/v9-${V}-unsigned.apk"
  "$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" "build/v9-${V}-aligned.apk"
  echo "sign $V=$?"
  rm -f "build/v9-${V}-aligned.apk"
  "$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > "build/verify_v9_${V}.log" 2>&1
  echo "verify $V=$?"
  "$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > "build/zipalign_check_v9_${V}.log" 2>&1
  echo "zipalign $V=$?"
  echo "final $V size=$(stat -c %s "$OUT")"
done
echo "BUILD V9 DONE $(date)"
