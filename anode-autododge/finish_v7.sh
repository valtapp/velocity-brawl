#!/usr/bin/env bash
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
exec > build/finish_v7.log 2>&1
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v7-signed.apk"
rm -f build/v7-aligned.apk "$OUT" "$OUT.idsig"
"$T/bt/zipalign.exe" -P 16 -f 4 build/v7-unsigned.apk build/v7-aligned.apk
echo "align=$?"
export JAVA_HOME="$T/jre"
export PATH="$T/jre:$T/jre/bin:$PATH"
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v7-aligned.apk
echo "sign=$?"
"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v7.log 2>&1
echo "verify=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v7.log 2>&1
echo "zipalign=$?"
echo "final size=$(stat -c %s "$OUT")"
echo "FINISH V7 DONE"
