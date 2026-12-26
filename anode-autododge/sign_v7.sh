#!/usr/bin/env bash
ROOT="$(cd "$(dirname "$0")" && pwd)"; cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v7-signed.apk"
export JAVA_HOME="$T/jre"; export PATH="$T/jre:$T/jre/bin:$PATH"
exec > build/signstep_v7.log 2>&1
rm -f "$OUT" "$OUT.idsig"
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v7-aligned.apk
echo "sign=$?"
"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v7.log 2>&1
echo "verify=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v7.log 2>&1
echo "zipalign=$?"
echo "final size=$(stat -c %s "$OUT")"
echo "SIGN V7 DONE"
