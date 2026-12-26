#!/usr/bin/env bash
# Construit l'APK Velocity Brawl + Anode (sans changement de menu).
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
LOG="$ROOT/build/chain.log"
: > "$LOG"
say() { echo "$*" >> "$LOG"; }

python patch_anode_safe.py build/libflint_rebranded.js build/libflint_anode.js >> "$LOG" 2>&1
say "patch exit=$?"
node --check build/libflint_anode.js >> "$LOG" 2>&1
say "node check exit=$?"

mkdir -p "$T"
cd "$T"
if [ ! -x jre/bin/java.exe ]; then
  curl -sL -o jre.zip "https://api.adoptium.net/v3/binary/latest/21/ga/windows/x64/jre/hotspot/normal/eclipse" >> "$LOG" 2>&1
  unzip -q jre.zip >> "$LOG" 2>&1
  mv jdk-* jre
  rm -f jre.zip
fi
if [ ! -f bt/zipalign.exe ]; then
  curl -sL -o bt.zip "https://dl.google.com/android/repository/build-tools_r36_windows.zip" >> "$LOG" 2>&1
  unzip -q bt.zip >> "$LOG" 2>&1
  mv android-* bt
  rm -f bt.zip
fi
say "tools ready"
cd "$ROOT"

python repack_apk.py "C:/Users/Valentin/Downloads/velocity-brawl-signed.apk" build/libflint_anode.js build/libanode_autododge.so build/anode-unsigned.apk >> "$LOG" 2>&1
say "repack exit=$?"

"$T/bt/zipalign.exe" -P 16 -f 4 build/anode-unsigned.apk build/anode-aligned.apk > build/align.log 2>&1
say "align exit=$?"
rm -f build/anode-unsigned.apk

export JAVA_HOME="$T/jre"
"$T/bt/apksigner.bat" sign --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "C:/Users/Valentin/Downloads/velocity-brawl-anode-signed.apk" build/anode-aligned.apk > build/sign.log 2>&1
say "sign exit=$?"
rm -f build/anode-aligned.apk

"$T/bt/apksigner.bat" verify -v --print-certs "C:/Users/Valentin/Downloads/velocity-brawl-anode-signed.apk" > build/verify.log 2>&1
say "verify exit=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "C:/Users/Valentin/Downloads/velocity-brawl-anode-signed.apk" > build/zipalign_check.log 2>&1
say "zipalign exit=$?"
say "CHAIN DONE"
