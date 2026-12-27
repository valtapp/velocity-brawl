#!/usr/bin/env bash
# Velocity Brawl v48 : base v47 (images PNG FsUtil, recherche, pave, en-tete, aimbot v26, Auto Dodge, perf)
# + cerveau Auto Move v3 (work_automove_v3/brain_v3_adapt.js) + retouche menu (libelles retires, onglets 54x20
# espaces de 112, loupe/Recherche et fleche/Retour a y -202, en-tete a y -180).
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
exec > build/build_v48.log 2>&1
IN="C:/Users/Valentin/Downloads/velocity-brawl-v30-signed.apk"
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v48-signed.apk"
echo "start $(date)"
python make_engine_v48.py
node --check js/engine_v48.js
python make_patch_v48.py
python patch_autododge_v48.py build/libflint_v30.js build/libflint_v48.js js/engine_v48.js
node --check build/libflint_v48.js
echo "node check=$?"
node test_v48.js build/libflint_v48.js
echo "test v48=$?"
node test_v46.js build/libflint_v46.js
echo "test v46=$?"
node test_v39.js build/libflint_v48.js
echo "test v39=$?"
node test_aimbot_v38.js build/libflint_v48.js
echo "test aimbot=$?"
node test_autododge_v37.js build/libflint_v48.js
echo "test autododge=$?"
node test_v28.js build/libflint_v48.js
echo "test v28=$?"
node test_automove.js build/libflint_v48.js
echo "test automove=$?"
node test_automove_v3.js js/engine_v48.js
echo "test automove v3=$?"
node test_automove_v2.js js/engine_v48.js
echo "test automove v2=$?"
node test_automove_v29compat.js js/engine_v48.js
echo "test automove v29compat=$?"
node bench_v34.js build/libflint_v48.js
echo "bench=$?"
export JAVA_HOME="$T/jre"
export PATH="$T/jre/bin:$PATH"
rm -f build/v48-unsigned.apk build/v48-aligned.apk "$OUT" "$OUT.idsig"
T0=$(date +%s%3N)
EXTRA_ASSETS="$ROOT/v42_assets" EXTRA_PREFIX="assets/taleFiles" python fast_build.py "$IN" build/libflint_v48.js build/v48-unsigned.apk
T1=$(date +%s%3N)
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v48-unsigned.apk
echo "sign=$?"
T2=$(date +%s%3N)
rm -f build/v48-unsigned.apk
echo "temps: assemblage=$((T1 - T0)) ms ; signature=$((T2 - T1)) ms ; total=$((T2 - T0)) ms"
"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v48.log 2>&1
echo "verify=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v48.log 2>&1
echo "zipalign=$?"
echo "final size=$(stat -c %s "$OUT")"
sha256sum "$OUT"
echo "BUILD V48 DONE $(date)"
