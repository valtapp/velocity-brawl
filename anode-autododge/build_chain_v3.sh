#!/usr/bin/env bash
# Construit l'APK Velocity Brawl v3 : auto-dodge v2 + reglages Auto Farm + APK allege.
# Allege : libs et dex compresses dans l'APK, signature v1 retiree (v2+v3 gardees).
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
LOG="$ROOT/build/chain_v3.log"
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v3-slim-signed.apk"
IN="C:/Users/Valentin/Downloads/velocity-brawl-signed.apk"
: > "$LOG"
say() { echo "$*" >> "$LOG"; }

python patch_autododge_v2.py build/libflint_rebranded.js build/libflint_autododge2.js >> "$LOG" 2>&1
say "patch v2 exit=$?"
python patch_v3.py build/libflint_autododge2.js build/libflint_v3.js >> "$LOG" 2>&1
say "patch v3 exit=$?"
node --check build/libflint_v3.js >> "$LOG" 2>&1
say "node check exit=$?"

mkdir -p "$T"
cd "$T"
if [ ! -x jre/bin/java.exe ]; then
  curl -sL --retry 3 -o jre.zip "https://api.adoptium.net/v3/binary/latest/21/ga/windows/x64/jre/hotspot/normal/eclipse" >> "$LOG" 2>&1
  unzip -q jre.zip >> "$LOG" 2>&1
  mv jdk-* jre
  rm -f jre.zip
fi
if [ ! -f bt/zipalign.exe ]; then
  curl -sL --retry 3 -o bt.zip "https://dl.google.com/android/repository/build-tools_r36_windows.zip" >> "$LOG" 2>&1
  unzip -q bt.zip >> "$LOG" 2>&1
  mv android-* bt
  rm -f bt.zip
fi
say "tools ready"
cd "$ROOT"

rm -f build/v3-unsigned.apk build/v3-aligned.apk "$OUT" "$OUT.idsig"

SLIM=1 python repack_apk.py "$IN" build/libflint_v3.js "-" build/v3-unsigned.apk >> "$LOG" 2>&1
say "repack exit=$?"
say "unsigned size=$(stat -c %s build/v3-unsigned.apk)"
say "base size=$(stat -c %s "$IN")"

"$T/bt/zipalign.exe" -P 16 -f 4 build/v3-unsigned.apk build/v3-aligned.apk > build/align_v3.log 2>&1
say "align exit=$?"
rm -f build/v3-unsigned.apk

export JAVA_HOME="$T/jre"
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v3-aligned.apk > build/sign_v3.log 2>&1
say "sign exit=$?"
rm -f build/v3-aligned.apk

"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v3.log 2>&1
say "verify exit=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v3.log 2>&1
say "zipalign exit=$?"
say "final size=$(stat -c %s "$OUT")"
say "CHAIN V3 DONE"
