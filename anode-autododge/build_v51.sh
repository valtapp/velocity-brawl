#!/usr/bin/env bash
# Velocity Brawl v51 : base v50 (menu inchange, PNG FsUtil, recherche, pave, en-tete, aimbot v26, repli v29,
# corrections audit v49) + Auto Dodge v51 (work_autododge_v51/engine_v51.js : Nani fin de rafale, Pam eventail
# serre et continu, ennemis en mouvement, contrainte de non-rapprochement) + Auto Move v4
# (work_automove_v4/brain_v4_dist.js : garde des distances contre les brawlers a distance).
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
T="C:/Users/Valentin/AppData/Local/Temp/anode-tools"
exec > build/build_v51.log 2>&1
IN="C:/Users/Valentin/Downloads/velocity-brawl-v30-signed.apk"
OUT="C:/Users/Valentin/Downloads/velocity-brawl-v51-signed.apk"
echo "start $(date)"
python make_engine_v51.py
node --check js/engine_v51.js
python make_patch_v51.py
python make_test_v51.py
python patch_autododge_v51.py build/libflint_v30.js build/libflint_v51.js js/engine_v51.js
node --check build/libflint_v51.js
echo "node check=$?"
node test_v51.js build/libflint_v51.js
echo "test v51=$?"
node test_autododge_v51.js js/engine_v51.js
echo "test autododge v51=$?"
node test_v50.js build/libflint_v50.js
echo "test v50=$?"
node test_v49.js build/libflint_v49.js
echo "test v49=$?"
node test_v39.js build/libflint_v51.js
echo "test v39=$?"
node test_aimbot_v38.js build/libflint_v51.js
echo "test aimbot=$?"
node test_autododge_v37.js build/libflint_v51.js
echo "test autododge v37=$?"
node test_v28.js build/libflint_v51.js
echo "test v28=$?"
node test_automove.js build/libflint_v51.js
echo "test automove=$?"
node test_automove_v4.js js/engine_v51.js
echo "test automove v4=$?"
node test_automove_v3.js js/engine_v51.js
echo "test automove v3=$?"
node test_automove_v2.js js/engine_v51.js
echo "test automove v2=$?"
node test_automove_v29compat.js js/engine_v51.js
echo "test automove v29compat=$?"
node bench_v34.js build/libflint_v51.js
echo "bench=$?"
node bench_automove.js build/libflint_v51.js
echo "bench automove=$?"
export JAVA_HOME="$T/jre"
export PATH="$T/jre/bin:$PATH"
rm -f build/v51-unsigned.apk build/v51-aligned.apk "$OUT" "$OUT.idsig"
T0=$(date +%s%3N)
EXTRA_ASSETS="$ROOT/v42_assets" EXTRA_PREFIX="assets/taleFiles" python fast_build.py "$IN" build/libflint_v51.js build/v51-unsigned.apk
T1=$(date +%s%3N)
"$T/bt/apksigner.bat" sign --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --ks "C:/Users/Valentin/Downloads/talecrackea-signing.p12" --ks-pass pass:talecrackea --ks-key-alias talecrackea --key-pass pass:talecrackea --out "$OUT" build/v51-unsigned.apk
echo "sign=$?"
T2=$(date +%s%3N)
rm -f build/v51-unsigned.apk
echo "temps: assemblage=$((T1 - T0)) ms ; signature=$((T2 - T1)) ms ; total=$((T2 - T0)) ms"
"$T/bt/apksigner.bat" verify -v --print-certs --min-sdk-version 24 "$OUT" > build/verify_v51.log 2>&1
echo "verify=$?"
"$T/bt/zipalign.exe" -c -P 16 4 "$OUT" > build/zipalign_check_v51.log 2>&1
echo "zipalign=$?"
echo "final size=$(stat -c %s "$OUT")"
sha256sum "$OUT"
python build/verify_apk_v51.py
echo "verify_apk=$?"
echo "BUILD V51 DONE $(date)"
